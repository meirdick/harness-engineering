import Anthropic from "@anthropic-ai/sdk";
import { braintrustOtlpConfig } from "@braintrust/otel";
import { context, propagation, trace, SpanStatusCode, type Tracer } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchSpanProcessor,
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { OTEL_CONVENTIONS } from "../telemetry/conventions.js";

export type OtlpTarget = "braintrust" | "langfuse" | "memory";

export interface LangfuseOtlpOptions {
  baseUrl?: string;
  publicKey?: string;
  secretKey?: string;
}

/**
 * Self-hosted or Cloud Langfuse OTLP/HTTP trace endpoint configuration.
 * Accepts standard OTel protobuf payloads with zero code changes in span instrumentation.
 */
export function buildLangfuseOtlpConfig(opts: LangfuseOtlpOptions = {}) {
  const baseUrl = (opts.baseUrl ?? process.env.LANGFUSE_BASE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  const publicKey = opts.publicKey ?? process.env.LANGFUSE_PUBLIC_KEY ?? "pk-lf-local";
  const secretKey = opts.secretKey ?? process.env.LANGFUSE_SECRET_KEY ?? "sk-lf-local";
  const credentials = Buffer.from(`${publicKey}:${secretKey}`).toString("base64");

  return {
    url: `${baseUrl}/api/public/otel/v1/traces`,
    headers: {
      Authorization: `Basic ${credentials}`,
    },
  };
}

export interface TracedClaudeSetup {
  client: Anthropic;
  tracer: Tracer;
  provider: TracerProvider;
  memoryExporter?: InMemorySpanExporter;
  shutdown: () => Promise<void>;
}

/**
 * Build an Anthropic SDK client instrumented with OpenTelemetry GenAI spans and W3C `traceparent`
 * propagation so client spans stitch cleanly into `service.name = "claude-platform"` server spans.
 */
export function createTracedClaudeClient(opts: {
  target?: OtlpTarget;
  apiKey?: string;
  braintrustParent?: string;
  contentMode?: "metadata_only" | "content";
  disablePropagationForUndici?: boolean;
  serviceName?: string;
} = {}): TracedClaudeSetup {
  const memoryExporter = opts.target === "memory" ? new InMemorySpanExporter() : undefined;

  let processor: SimpleSpanProcessor | BatchSpanProcessor;
  if (memoryExporter) {
    processor = new SimpleSpanProcessor({ exporter: memoryExporter });
  } else if (opts.target === "langfuse") {
    processor = new BatchSpanProcessor({
      exporter: new OTLPTraceExporter(buildLangfuseOtlpConfig()),
    });
  } else {
    const btConfig = braintrustOtlpConfig({
      parent: opts.braintrustParent ?? process.env.BRAINTRUST_PARENT ?? "project_name:incident-triage-agent",
    });
    processor = new BatchSpanProcessor({ exporter: new OTLPTraceExporter(btConfig) });
  }

  const provider = new TracerProvider({
    resource: resourceFromAttributes({
      "service.name": opts.serviceName ?? "incident-eval-runner",
    }),
    spanProcessors: [processor],
  });

  // Register global propagator so W3C traceparent headers flow to Claude API + MCP _meta
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
  trace.setGlobalTracerProvider(provider);

  const client = new Anthropic({
    apiKey: opts.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "sk-ant-offline-placeholder",
    openTelemetry: {
      tracerProvider: provider,
      // Guard against @opentelemetry/instrumentation-undici adding a duplicate traceparent header
      propagation: opts.disablePropagationForUndici ? false : true,
      traces: {
        enabled: true,
        contentMode: opts.contentMode ?? "metadata_only",
      },
    },
  });

  const tracer = provider.getTracer("incident-eval-runner");

  return {
    client,
    tracer,
    provider,
    memoryExporter,
    shutdown: () => provider.shutdown(),
  };
}

/**
 * Helper showing how a caller wraps an Anthropic Messages API request in a root span
 * with `conversationId` correlation and injects W3C `traceparent` for downstream MCP calls.
 */
export async function runTracedDiagnosis(
  setup: TracedClaudeSetup,
  params: {
    sessionId: string;
    taskId: string;
    prompt: string;
    model?: string;
  },
) {
  return setup.tracer.startActiveSpan(
    "diagnose_incident",
    {
      attributes: {
        [OTEL_CONVENTIONS.genAi.conversationId]: params.sessionId,
        [OTEL_CONVENTIONS.course.evalTaskId]: params.taskId,
      },
    },
    async (span) => {
      try {
        const message = await setup.client.messages.create(
          {
            model: params.model ?? "claude-sonnet-4-5",
            max_tokens: 1024,
            messages: [{ role: "user", content: params.prompt }],
          },
          {
            openTelemetry: {
              conversationId: params.sessionId,
            },
          },
        );
        return message;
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

/**
 * Capture the active W3C `traceparent` header/carrier from the current OTel context.
 */
export function currentW3cCarrier(): { traceparent?: string; tracestate?: string; baggage?: string } {
  const carrier: Record<string, string> = {};
  const w3c = new W3CTraceContextPropagator();
  w3c.inject(context.active(), carrier, {
    set(c, key, value) {
      c[key] = value;
    },
  });
  return carrier;
}
