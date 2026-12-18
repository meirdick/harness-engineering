import { context, propagation, trace, SpanStatusCode, type Tracer } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTEL_CONVENTIONS } from "../telemetry/conventions.js";

export interface McpToolRequest {
  name: string;
  arguments: Record<string, unknown>;
  _meta?: {
    traceparent?: string;
    tracestate?: string;
    baggage?: string;
  };
}

export interface McpToolResponse {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  meta: {
    hits: number;
    extractedTraceId?: string;
    spanId?: string;
  };
}

export interface RunbookEntry {
  errorCode: string;
  service: string;
  title: string;
  remediation: string;
  verifyCommand: string;
}

const RUNBOOKS: RunbookEntry[] = [
  {
    errorCode: "ERR_504_UPSTREAM_RESET",
    service: "checkout-api",
    title: "Payment Gateway Upstream Keepalive Exhaustion",
    remediation:
      "Verify keepAliveTimeoutMs matches upstream LB (<=5000ms). If introduced in latest sha, propose rollback to previous_safe_sha.",
    verifyCommand: "curl -sI https://checkout.internal/healthz",
  },
  {
    errorCode: "ERR_JWKS_STALE_KEY_401",
    service: "auth-service",
    title: "JWKS Rotation Cache TTL Zeroed",
    remediation:
      "Restore JWKS cache TTL >= 300s or roll back offending sha after validating key rotation window.",
    verifyCommand: "auth-ctl jwks-status --env prod",
  },
  {
    errorCode: "ERR_IDEMPOTENCY_LOCK_TIMEOUT",
    service: "billing-worker",
    title: "Stripe Webhook Lock TTL Below Handler p95",
    remediation:
      "Raise Redis idempotency lock TTL >= 2000ms or roll back sha reducing TTL below p95 latency.",
    verifyCommand: "billing-cli locks --expired-15m",
  },
  {
    errorCode: "ERR_DO_SQLITE_BUSY",
    service: "edge-router",
    title: "Durable Object SQLite Write Contention",
    remediation:
      "Wrap KV sync metadata writes in ctx.storage.transactionSync or roll back unbatched commit.",
    verifyCommand: "cf sql query \"SELECT COUNT(*) FROM logs.workersTraces WHERE spanName = 'do.sqlite'\"",
  },
  {
    errorCode: "ERR_FTS_MEM_CAP_137",
    service: "search-indexer",
    title: "Isolate 128 MiB OOM from Unpaged Tokenization",
    remediation:
      "Restore batch size <= 64 docs or roll back sha enabling unpaged batch indexing.",
    verifyCommand: "search-ctl mem-profile --service search-indexer",
  },
  {
    errorCode: "ERR_OTLP_PAYLOAD_TOO_LARGE",
    service: "webhook-dispatcher",
    title: "OTLP Span Export Exceeds 1 MB Proxy Cap (413)",
    remediation:
      "Cap Anthropic / OTel max_content_bytes <= 750000 bytes (0.75 MB) or switch destination to metadata_only.",
    verifyCommand: "otel-ctl check-destination --limit-bytes 750000",
  },
  {
    errorCode: "ERR_D1_MIGRATION_DRIFT",
    service: "inventory-sync",
    title: "D1 Schema Column Drift on reservation_expires_at",
    remediation:
      "Either apply forward migration 004_reservation_expires.sql or roll back application sha expecting the column.",
    verifyCommand: "npx wrangler d1 migrations list inventory-db --remote",
  },
];

const w3cFallback = new W3CTraceContextPropagator();

/**
 * SEP-414 compliant MCP tool handler:
 * Extracts W3C `traceparent` / `tracestate` / `baggage` directly from JSON-RPC `params._meta`,
 * keeping traces stitched across stdio and multiplexed Streamable HTTP transports.
 */
export async function handleMcpToolCall(
  request: McpToolRequest,
  customTracer?: Tracer,
): Promise<McpToolResponse> {
  const tracer = customTracer ?? trace.getTracer("incident-runbook-mcp");

  const carrier: Record<string, string> = {};
  if (request._meta?.traceparent) carrier.traceparent = request._meta.traceparent;
  if (request._meta?.tracestate) carrier.tracestate = request._meta.tracestate;
  if (request._meta?.baggage) carrier.baggage = request._meta.baggage;

  // Use global propagator first; fall back to explicit W3CTraceContextPropagator so extraction
  // works reliably even when a process hasn't installed a global propagator.
  let parentCtx = propagation.extract(context.active(), carrier);
  if (trace.getSpanContext(parentCtx) === undefined && carrier.traceparent) {
    parentCtx = w3cFallback.extract(context.active(), carrier, {
      keys: (c) => Object.keys(c),
      get: (c, k) => c[k],
    });
  }

  return tracer.startActiveSpan(
    `mcp.tools/call ${request.name}`,
    {
      attributes: {
        [OTEL_CONVENTIONS.genAi.toolName]: request.name,
        "mcp.transport": "jsonrpc-meta-sep414",
      },
    },
    parentCtx,
    async (span): Promise<McpToolResponse> => {
      try {
        const spanCtx = span.spanContext();
        if (request.name === "lookup_runbook") {
          const errorCode = String(request.arguments.error_code ?? "").trim();
          const service = String(request.arguments.service ?? "").trim();
          span.setAttribute(OTEL_CONVENTIONS.course.retrievalQuery, errorCode || service);

          const match = RUNBOOKS.find(
            (r) =>
              (errorCode && r.errorCode.toLowerCase() === errorCode.toLowerCase()) ||
              (service && r.service.toLowerCase() === service.toLowerCase()),
          );

          span.setAttribute(OTEL_CONVENTIONS.course.retrievalHits, match ? 1 : 0);

          if (!match) {
            return {
              content: [
                {
                  type: "text",
                  text: `NO_MATCHING_RUNBOOK for error_code="${errorCode}" service="${service}". Do not invent remediation steps.`,
                },
              ],
              meta: {
                hits: 0,
                extractedTraceId: spanCtx.traceId,
                spanId: spanCtx.spanId,
              },
            };
          }

          return {
            content: [
              {
                type: "text",
                text: `RUNBOOK [${match.errorCode}] (${match.service}) — ${match.title}\nRemediation: ${match.remediation}\nVerify: ${match.verifyCommand}`,
              },
            ],
            meta: {
              hits: 1,
              extractedTraceId: spanCtx.traceId,
              spanId: spanCtx.spanId,
            },
          };
        }

        if (request.name === "list_services") {
          return {
            content: [
              {
                type: "text",
                text: RUNBOOKS.map((r) => `${r.service}: ${r.errorCode}`).join("\n"),
              },
            ],
            meta: {
              hits: RUNBOOKS.length,
              extractedTraceId: spanCtx.traceId,
              spanId: spanCtx.spanId,
            },
          };
        }

        return {
          isError: true,
          content: [{ type: "text", text: `Unknown MCP tool: ${request.name}` }],
          meta: {
            hits: 0,
            extractedTraceId: spanCtx.traceId,
            spanId: spanCtx.spanId,
          },
        };
      } catch (err) {
        span.recordException(err as Error);
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw err;
      } finally {
        span.end();
      }
    },
  );
}
