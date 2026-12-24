import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { runAbBenchmark } from "../../evals/ab-benchmark.js";
import { runFixtureReplays } from "../../evals/replay-fixture.js";
import { summarizeTraceTokens, type OtelSpanRecord } from "../../src/core/token-accounting.js";
import {
  DEMO_SCENARIOS,
  runLiveAgentDemo,
  type DemoScenarioId,
} from "../../src/demo/live-demo.js";
import { runBroadcast, type ReflectionAnswers } from "./commands/broadcast.js";
import { runCheck } from "./commands/check.js";
import {
  buildStageCoachBrief,
  detectInstalledAgentClis,
  resolvePreferredAgent,
} from "./commands/coach.js";
import { runDoctor } from "./commands/doctor.js";
import { runStuck } from "./commands/stuck.js";
import {
  appendJourneyMilestone,
  hasProfile,
  readJourney,
  readProfile,
  readProgress,
  saveProfile,
  setStepCompleted,
  type AgentCliName,
  type ObservabilityTrack,
} from "./state.js";
import { makeUi } from "./ui.js";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const SAMPLE_STITCHED_TRACE: OtelSpanRecord[] = [
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_01_root",
    name: "invoke_agent incident-triage-agent",
    kind: "INTERNAL",
    serviceName: "cloudflare-worker-do",
    durationMs: 412,
    attributes: {
      "service.name": "cloudflare-worker-do",
      "gen_ai.operation.name": "invoke_agent",
      "gen_ai.agent.name": "incident-triage-agent",
      "gen_ai.conversation.id": "conv_checkout_504",
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_02_sdk_client",
    parentSpanId: "sp_01_root",
    name: "anthropic.messages.create",
    kind: "CLIENT",
    serviceName: "incident-eval-runner",
    durationMs: 365,
    attributes: {
      "service.name": "incident-eval-runner",
      "gen_ai.usage.input_tokens": 1150,
      "gen_ai.usage.output_tokens": 195,
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_03_api_server",
    parentSpanId: "sp_02_sdk_client",
    name: "anthropic.messages.create",
    kind: "SERVER",
    serviceName: "claude-platform",
    durationMs: 350,
    attributes: {
      "service.name": "claude-platform",
      "gen_ai.usage.input_tokens": 1150,
      "gen_ai.usage.output_tokens": 195,
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_04_model_1",
    parentSpanId: "sp_03_api_server",
    name: "anthropic.model_request",
    kind: "INTERNAL",
    serviceName: "claude-platform",
    durationMs: 210,
    attributes: {
      "service.name": "claude-platform",
      "gen_ai.usage.input_tokens": 920,
      "gen_ai.usage.output_tokens": 140,
      "gen_ai.usage.cache_read.input_tokens": 640,
    },
  },
  // Simulated at-least-once retry delivery of sp_04_model_1
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_04_model_1",
    parentSpanId: "sp_03_api_server",
    name: "anthropic.model_request",
    kind: "INTERNAL",
    serviceName: "claude-platform",
    durationMs: 210,
    attributes: {
      "service.name": "claude-platform",
      "gen_ai.usage.input_tokens": 920,
      "gen_ai.usage.output_tokens": 140,
      "gen_ai.usage.cache_read.input_tokens": 640,
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_05_mcp_call",
    parentSpanId: "sp_03_api_server",
    name: "anthropic.mcp_tool_use lookup_runbook",
    kind: "INTERNAL",
    serviceName: "claude-platform",
    durationMs: 62,
    attributes: {
      "service.name": "claude-platform",
      "gen_ai.tool.name": "lookup_runbook",
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_06_mcp_server",
    parentSpanId: "sp_05_mcp_call",
    name: "mcp.tools/call lookup_runbook",
    kind: "INTERNAL",
    serviceName: "incident-runbook-mcp",
    durationMs: 18,
    attributes: {
      "service.name": "incident-runbook-mcp",
      "mcp.transport": "jsonrpc-meta-sep414",
      "retrieval.hits": 1,
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_07_compact",
    parentSpanId: "sp_03_api_server",
    name: "anthropic.compaction",
    kind: "INTERNAL",
    serviceName: "claude-platform",
    durationMs: 48,
    attributes: {
      "service.name": "claude-platform",
      "compaction.triggered": true,
    },
  },
  {
    traceId: "84d1a90e53c142f09a72b00391f20c11",
    spanId: "sp_08_compact_model",
    parentSpanId: "sp_07_compact",
    name: "anthropic.model_request",
    kind: "INTERNAL",
    serviceName: "claude-platform",
    durationMs: 44,
    attributes: {
      "service.name": "claude-platform",
      "gen_ai.usage.input_tokens": 230,
      "gen_ai.usage.output_tokens": 55,
    },
  },
];

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(payload, null, 2));
}

export async function startUiServer(
  opts: { port?: number; host?: string; cwd?: string } = {},
): Promise<{ port: number; host: string; close: () => Promise<void> }> {
  const cwd = opts.cwd ?? process.cwd();
  const port = opts.port ?? Number(process.env.PORT ?? 4310);
  const host = opts.host ?? "127.0.0.1";
  const publicDir = resolve(cwd, "cli/public");
  const silentUi = makeUi({ json: true, nonInteractive: true });
  // Keep silentUi.result quiet in HTTP mode
  silentUi.result = () => {};

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${host}:${port}`);
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/api/status") {
        const benchPath = resolve(cwd, "evals/reports/latest-benchmark.json");
        const benchmark = existsSync(benchPath)
          ? JSON.parse(readFileSync(benchPath, "utf8"))
          : null;
        const showcaseCompiled = existsSync(resolve(cwd, "showcase/index.html"));
        const { preferred, installed } = resolvePreferredAgent(cwd);
        return sendJson(res, 200, {
          profile: readProfile(cwd),
          profileInitialized: hasProfile(cwd),
          progress: readProgress(cwd),
          journey: readJourney(cwd),
          benchmark,
          showcaseCompiled,
          demoScenarios: DEMO_SCENARIOS,
          coach: {
            preferredAgent: preferred,
            installedAgents: installed,
            brief: buildStageCoachBrief(cwd),
          },
        });
      }

      if (req.method === "POST" && pathname === "/api/demo") {
        const body = await readBody(req);
        const validIds = DEMO_SCENARIOS.map((s) => s.id);
        const scenarioId: DemoScenarioId = validIds.includes(body.scenarioId as DemoScenarioId)
          ? (body.scenarioId as DemoScenarioId)
          : "checkout-504";
        const result = await runLiveAgentDemo({
          scenarioId,
          customPrompt: typeof body.customPrompt === "string" ? body.customPrompt : undefined,
          customQuery: typeof body.customQuery === "string" ? body.customQuery : undefined,
          approvalDecision: body.approvalDecision === "no" ? "no" : "yes",
          reviewer: typeof body.reviewer === "string" ? body.reviewer : readProfile(cwd).handle,
        });
        return sendJson(res, 200, result);
      }

      if (req.method === "GET" && (pathname === "/showcase" || pathname === "/showcase/")) {
        const showcaseHtmlPath = resolve(cwd, "showcase/index.html");
        if (!existsSync(showcaseHtmlPath)) {
          res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
          res.end("Capstone demo not compiled yet. Run `npm run capstone` or compile it in Stage 5 of the UI.");
          return;
        }
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        });
        res.end(readFileSync(showcaseHtmlPath));
        return;
      }

      if (req.method === "GET" && pathname === "/api/course") {
        const coursePath = resolve(cwd, "COURSE.md");
        const overviewPath = resolve(cwd, "docs/AGENT-SYSTEMS-OVERVIEW.md");
        const markdown = existsSync(coursePath) ? readFileSync(coursePath, "utf8") : "";
        const overviewMarkdown = existsSync(overviewPath) ? readFileSync(overviewPath, "utf8") : "";
        return sendJson(res, 200, {
          markdown,
          overviewMarkdown,
          sampleTrace: {
            spans: SAMPLE_STITCHED_TRACE,
            tokenSummary: summarizeTraceTokens(SAMPLE_STITCHED_TRACE),
          },
        });
      }

      if (req.method === "POST" && pathname === "/api/doctor") {
        const report = await runDoctor(silentUi, cwd);
        if (report.ok) {
          setStepCompleted("s0-doctor", true, cwd);
        }
        return sendJson(res, 200, report);
      }

      if (req.method === "POST" && pathname === "/api/progress/step") {
        const body = await readBody(req);
        const stepId = typeof body.stepId === "string" ? body.stepId.trim() : "";
        if (!stepId) {
          return sendJson(res, 400, { ok: false, error: "stepId is required" });
        }
        const completed = Boolean(body.completed);
        const progress = setStepCompleted(stepId, completed, cwd);
        return sendJson(res, 200, { ok: true, progress });
      }

      if (req.method === "POST" && pathname === "/api/check") {
        const body = await readBody(req);
        const target = String(body.module ?? "all");
        const valid =
          target === "1" || target === "2" || target === "3" || target === "4" || target === "all"
            ? target
            : "all";
        const out = await runCheck(silentUi, valid, cwd);
        return sendJson(res, 200, out);
      }

      if (req.method === "POST" && pathname === "/api/bench") {
        const report = await runAbBenchmark({ trialsPerTask: 3, writeReport: true });
        setStepCompleted("m2-bench", true, cwd);
        return sendJson(res, 200, report);
      }

      if (req.method === "POST" && pathname === "/api/replay") {
        const replay = await runFixtureReplays(resolve(cwd, "evals/fixtures"));
        if (replay.allPassed) {
          setStepCompleted("m4-replay", true, cwd);
        }
        return sendJson(res, 200, replay);
      }

      if (req.method === "POST" && pathname === "/api/stuck") {
        const body = await readBody(req);
        const out = runStuck(
          silentUi,
          {
            topic: typeof body.topic === "string" ? body.topic : undefined,
            reveal: Boolean(body.reveal),
          },
          cwd,
        );
        return sendJson(res, 200, out);
      }

      if (req.method === "POST" && pathname === "/api/profile") {
        const body = await readBody(req);
        const current = readProfile(cwd);
        const track = String(body.observabilityTrack ?? current.observabilityTrack);
        const agentRaw = String(body.preferredAgent ?? current.preferredAgent ?? "claude").toLowerCase();
        const preferredAgent: AgentCliName =
          agentRaw === "claude" ||
          agentRaw === "opencode" ||
          agentRaw === "pi" ||
          agentRaw === "codex" ||
          agentRaw === "gemini" ||
          agentRaw === "ide"
            ? agentRaw
            : (current.preferredAgent ?? "claude");
        const updated = {
          ...current,
          handle: typeof body.handle === "string" && body.handle.trim() ? body.handle.trim() : current.handle,
          preferredAgent,
          observabilityTrack: (
            track === "braintrust" || track === "langfuse" || track === "local"
              ? track
              : current.observabilityTrack
          ) as ObservabilityTrack,
          journalOptIn:
            typeof body.journalOptIn === "boolean" ? body.journalOptIn : current.journalOptIn,
          updatedAt: new Date().toISOString(),
        };
        saveProfile(updated, cwd);
        if (updated.journalOptIn) {
          appendJourneyMilestone(
            {
              timestamp: updated.updatedAt,
              event: "profile.updated",
              summary: `Updated workspace opt-ins (track=${updated.observabilityTrack})`,
            },
            cwd,
          );
        }
        return sendJson(res, 200, { ok: true, profile: updated });
      }

      if (req.method === "POST" && pathname === "/api/broadcast") {
        const body = await readBody(req);
        const answers = (body.answers as Partial<ReflectionAnswers> | undefined) ?? undefined;
        const out = await runBroadcast(silentUi, { answers }, cwd);
        setStepCompleted("m4-broadcast", true, cwd);
        return sendJson(res, 200, out);
      }

      // Static files
      const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const filePath = resolve(publicDir, rel);
      const insidePublic = filePath === publicDir || filePath.startsWith(`${publicDir}${sep}`);
      if (!insidePublic || !existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }

      const ext = extname(filePath);
      res.writeHead(200, {
        "content-type": MIME[ext] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      res.end(readFileSync(filePath));
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  await new Promise<void>((resolveReady) => {
    server.listen(port, host, () => resolveReady());
  });
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;

  return {
    port: actualPort,
    host,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((err) => (err ? rejectClose(err) : resolveClose()));
      }),
  };
}
