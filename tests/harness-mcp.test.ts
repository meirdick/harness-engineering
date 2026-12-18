import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import {
  createModels,
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { Harness, MemoryStorage, type TaskId } from "@earendil-works/pi-durable";
import { context, trace } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { memoryExporter, piTracing } from "agents/observability/pi";
import { describe, expect, it } from "vitest";
import { seedIncidentCorpus } from "../src/core/fts-index.js";
import { createNodeSqliteAdapter } from "../src/core/node-sqlite.js";
import { RollbackApproval } from "../src/extensions/incident-tools.ext.js";
import { buildIncidentRegistry } from "../src/extensions/registry.js";
import { handleMcpToolCall } from "../src/mcp/runbook-server.js";

describe("Pi Composable Extension Registry, ToolPark Sleep/Wake & Tracing", () => {
  it("composes incident-core + aci-hygiene wrapTool + tool_search and emits GenAI spans", async () => {
    const db = createNodeSqliteAdapter(":memory:");
    seedIncidentCorpus(db);

    const registry = buildIncidentRegistry({ getSql: () => db });
    const snapshot = registry.snapshot();
    const installedNames = snapshot.installed().map((e) => e.name);
    expect(installedNames).toContain("incident-core");
    expect(installedNames).toContain("aci-hygiene");
    expect(installedNames.some((n) => n.includes("tool"))).toBe(true);

    // Verify inspect_pod_metrics is deferred so it stays out of default schema bloat
    const metricsReg = snapshot.tools().find((t) => t.tool.name === "inspect_pod_metrics");
    expect(metricsReg?.tool.deferred).toBe(true);

    const faux = fauxProvider();
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();

    let capturedTurn2Context: TranscriptContext | undefined;
    faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall("search_incident_logs", {
            query: "ERR_504_UPSTREAM_RESET",
            limit: 3,
          }),
        ],
        { stopReason: "toolUse" },
      ),
      (ctx) => {
        capturedTurn2Context = ctx;
        return fauxAssistantMessage("Root cause is ERR_504_UPSTREAM_RESET in checkout-api.");
      },
    ]);

    const exporter = memoryExporter();
    const tracing = piTracing({ exporter, agentName: "incident-triage-agent" });
    const harness = await Harness.open(
      new MemoryStorage(),
      tracing.instrument({ models, registry }),
      BACKGROUND_CONTEXT,
    );
    tracing.observe(harness);

    try {
      const root = await harness.root(BACKGROUND_CONTEXT, {
        agent: { model: { provider: model.provider, modelId: model.id } },
      });
      const sub = await root.submit(
        { type: "input", content: "Investigate checkout-api 504 outage" },
        BACKGROUND_CONTEXT,
      );
      const settled = await sub.wait(BACKGROUND_CONTEXT);
      expect(settled.status).toBe("done");

      // Check aci-hygiene wrapTool output injected into turn 2 toolResult message
      const toolResultMsg = capturedTurn2Context?.messages.find((m) => m.role === "toolResult");
      const toolText =
        toolResultMsg && Array.isArray(toolResultMsg.content)
          ? toolResultMsg.content
              .filter((p): p is { type: "text"; text: string } => p.type === "text")
              .map((p) => p.text)
              .join("\n")
          : "";
      expect(toolText).toContain("<untrusted_log_data>");
      expect(toolText).toContain("ERR_504_UPSTREAM_RESET");
      expect(toolText).not.toContain("\x1b[31m");

      await tracing.flush();
      const spanNames = exporter.spans().map((s) => s.name);
      expect(spanNames.some((n) => n.startsWith("chat "))).toBe(true);
      expect(spanNames).toContain("execute_tool search_incident_logs");
    } finally {
      await harness.close(BACKGROUND_CONTEXT);
      db.close();
    }
  });

  it("parks propose_rollback via ToolPark and resumes atomically via harness.signal()", async () => {
    const db = createNodeSqliteAdapter(":memory:");
    seedIncidentCorpus(db);

    let parkedTaskId: number | undefined;
    let executedRollback: { service: string; sha: string; reviewer: string } | undefined;

    const registry = buildIncidentRegistry({
      getSql: () => db,
      notifyOncall: ({ taskId }) => {
        parkedTaskId = taskId;
      },
      executeRollback: (service, sha, reviewer) => {
        executedRollback = { service, sha, reviewer };
      },
    });

    const faux = fauxProvider();
    const models = createModels();
    models.setProvider(faux.provider);
    const model = faux.getModel();

    faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall("propose_rollback", {
            service: "checkout-api",
            targetSha: "4a10f82",
            reason: "ERR_504_UPSTREAM_RESET verified against sha 7c4e91b",
          }),
        ],
        { stopReason: "toolUse" },
      ),
      fauxAssistantMessage("Rollback executed and confirmed."),
    ]);

    const harness = await Harness.open(
      new MemoryStorage(),
      { models, registry },
      BACKGROUND_CONTEXT,
    );

    try {
      const root = await harness.root(BACKGROUND_CONTEXT, {
        agent: { model: { provider: model.provider, modelId: model.id } },
      });
      const sub = await root.submit(
        { type: "input", content: "Approve and execute checkout-api rollback to 4a10f82" },
        BACKGROUND_CONTEXT,
      );

      const deadline = Date.now() + 4_000;
      while (parkedTaskId === undefined && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 15));
      }
      expect(parkedTaskId).toBeDefined();

      const delivery = await harness.signal(
        parkedTaskId as unknown as TaskId,
        RollbackApproval,
        "decision",
        { approved: "yes", reviewer: "oncall-alice" },
        BACKGROUND_CONTEXT,
      );
      expect(delivery).toBe("delivered");

      const settled = await sub.wait(BACKGROUND_CONTEXT);
      expect(settled.status).toBe("done");
      expect(executedRollback).toEqual({
        service: "checkout-api",
        sha: "4a10f82",
        reviewer: "oncall-alice",
      });
    } finally {
      await harness.close(BACKGROUND_CONTEXT);
      db.close();
    }
  });
});

describe("MCP SEP-414 `_meta.traceparent` Distributed Span Stitching", () => {
  it("extracts W3C traceparent from params._meta so downstream MCP spans share traceId and parentSpanId", async () => {
    const exporter = new InMemorySpanExporter();
    const provider = new TracerProvider({
      spanProcessors: [new SimpleSpanProcessor({ exporter })],
    });
    const tracer = provider.getTracer("mcp-sep414-test");
    const propagator = new W3CTraceContextPropagator();

    let parentTraceId = "";
    let parentSpanId = "";

    await tracer.startActiveSpan("anthropic.mcp_tool_use lookup_runbook", async (parentSpan) => {
      parentTraceId = parentSpan.spanContext().traceId;
      parentSpanId = parentSpan.spanContext().spanId;

      const carrier: Record<string, string> = {};
      propagator.inject(trace.setSpan(context.active(), parentSpan), carrier, {
        set(c, key, value) {
          c[key] = value;
        },
      });

      const res = await handleMcpToolCall(
        {
          name: "lookup_runbook",
          arguments: { error_code: "ERR_504_UPSTREAM_RESET" },
          _meta: { traceparent: carrier.traceparent },
        },
        tracer,
      );

      expect(res.meta.hits).toBe(1);
      expect(res.meta.extractedTraceId).toBe(parentTraceId);
      expect(res.content[0]?.text).toContain("keepAliveTimeoutMs");
      parentSpan.end();
    });

    await provider.forceFlush();
    const spans = exporter.getFinishedSpans();
    await provider.shutdown();

    const child = spans.find((s) => s.name === "mcp.tools/call lookup_runbook");
    expect(child).toBeDefined();
    expect(child?.spanContext().traceId).toBe(parentTraceId);
    expect(child?.parentSpanContext?.spanId).toBe(parentSpanId);
  });
});
