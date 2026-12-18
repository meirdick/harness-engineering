import { readProgress } from "../state.js";
import { table, type Ui } from "../ui.js";

export interface StuckEntry {
  id: string;
  module: 1 | 2 | 3 | 4;
  symptom: string;
  level1Nudge: string;
  level2Pointer: string;
  level3Reveal: string;
}

export const STUCK_CATALOG: StuckEntry[] = [
  {
    id: "double-tokens",
    module: 3,
    symptom: "Reported Claude token totals are 2x actual API billing or exceed prompt length.",
    level1Nudge:
      "You are summing both SDK CLIENT spans and Claude API SERVER spans, or adding cache_read/cache_write on top of input_tokens.",
    level2Pointer:
      "Inspect src/core/token-accounting.ts -> summarizeTraceTokens(). Check service.name === 'claude-platform' and deduplication by `${traceId}:${spanId}`.",
    level3Reveal:
      "Dedupe by (traceId, spanId) first; when claude-platform spans exist, sum ONLY leaf `anthropic.model_request` spans (never parent `anthropic.messages.create` and never add `cache_read` onto `input_tokens`).",
  },
  {
    id: "undici",
    module: 3,
    symptom: "Claude API spans fail to stitch under your app trace when Node auto-instrumentation is enabled.",
    level1Nudge:
      "@opentelemetry/instrumentation-undici injects its own `traceparent` header alongside the Anthropic SDK's propagator.",
    level2Pointer:
      "Inspect src/claude-client/traced-runner.ts -> createTracedClaudeClient({ disablePropagationForUndici: true }).",
    level3Reveal:
      "Pass `openTelemetry: { propagation: false }` in `new Anthropic(...)` when `@opentelemetry/instrumentation-undici` already injects headers.",
  },
  {
    id: "cf-sql",
    module: 2,
    symptom: "`cf sql query` rejects table name `agent_traces` or fails with missing time bound.",
    level1Nudge:
      "Cloudflare's Analytics SQL API requires schema-qualified dataset names (`events.*` or `logs.*`) discovered dynamically per account plus an explicit lower `timestamp` bound.",
    level2Pointer:
      "Run `cf sql datasets` first and inspect src/telemetry/cloudflare-queries.ts.",
    level3Reveal:
      "Query `FROM logs.workersTraces WHERE timestamp >= NOW() - INTERVAL '24' HOUR` (or use Local Explorer `/cdn-cgi/local/explorer/api/local/observability/query` during `wrangler dev`).",
  },
  {
    id: "pi-migration",
    module: 2,
    symptom: "Cloudflare Agents dashboard shows no traces or Durable Object fails after upgrading Pi/Agents SDK.",
    level1Nudge:
      "Dec 17, 2026 Agent Tracing replaced `observability.agents` in Wrangler with an explicit `otlp` binding, and Pi 1.8+ upgrades `pi_*` SQLite session tables in-place.",
    level2Pointer:
      "Check wrangler.jsonc (`otlp: { binding: 'OTLP' }`) and src/harness/incident-agent-do.ts (`tracing: { exporter: this.env.OTLP }`).",
    level3Reveal:
      "Remove `observability.agents` from wrangler.jsonc, keep `otlp: { binding: 'OTLP' }`, and always roll forward on Agents SDK >= 0.35 (never downgrade Pi minor versions against migrated DO storage).",
  },
  {
    id: "fts5",
    module: 2,
    symptom: "SQLite FTS5 throws `fts5: syntax error near \"-\"` or `no such column` on IDs like `req-9f81c2a`.",
    level1Nudge:
      "Unquoted `-`, `:`, `.`, and `/` are FTS5 operators, and node:sqlite enforces SQLITE_DQS=0 (rejecting double-quoted string literals).",
    level2Pointer:
      "Inspect sanitizeFtsQuery() in src/core/fts-index.ts and SQL literal quotes in src/core/node-sqlite.ts.",
    level3Reveal:
      "Quote every search token inside double quotes (`\"req-9f81c2a\"`) via sanitizeFtsQuery(), and always use single quotes `'...'` or `?` placeholders in SQLite queries.",
  },
  {
    id: "tool-park",
    module: 1,
    symptom: "A parked approval tool throws `invalid_park` or runs twice after Durable Object restart.",
    level1Nudge:
      "Check that wrappers return parks unchanged, non-idempotent mutations stay `replay: 'unsafe'`, and readSignal/park/harness.signal share the exact same key string.",
    level2Pointer:
      "Inspect proposeRollback in src/extensions/incident-tools.ext.ts and wrapTool in src/extensions/aci-hygiene.ext.ts.",
    level3Reveal:
      "In wrapTool: `if ('kind' in result) return result;`. In proposeRollback: check `api.readSignal(RollbackApproval, 'decision', context)` at the top of `execute()`, then return `{ kind: 'sleep', signals: [RollbackApproval.key('decision')] }`.",
  },
  {
    id: "mcp-traceparent",
    module: 3,
    symptom: "MCP server tool spans start a brand new root trace instead of nesting under `anthropic.mcp_tool_use`.",
    level1Nudge:
      "MCP carries W3C `traceparent` inside JSON-RPC `params._meta`, not HTTP headers, and needs a W3C propagator registered.",
    level2Pointer:
      "Check handleMcpToolCall() in src/mcp/runbook-server.ts (SEP-414 `_meta` extraction).",
    level3Reveal:
      "Extract `{ traceparent: req._meta?.traceparent, tracestate: req._meta?.tracestate }` via `propagation.extract` (with `W3CTraceContextPropagator` fallback) and pass `parentCtx` as the 3rd arg to `tracer.startActiveSpan(...)`.",
  },
];

export function runStuck(
  ui: Ui,
  opts: { topic?: string; reveal?: boolean } = {},
  cwd = process.cwd(),
): { matches: StuckEntry[]; reveal: boolean; autoSuggestedFromProgress: boolean } {
  const progress = readProgress(cwd);
  const query = (opts.topic ?? "").trim().toLowerCase();
  const reveal = Boolean(opts.reveal);

  let matches: StuckEntry[] = [];
  let autoSuggestedFromProgress = false;

  if (!query) {
    const failedModules = Object.values(progress.modules)
      .filter((m) => m && !m.passed)
      .map((m) => m!.moduleId);
    if (failedModules.length > 0) {
      autoSuggestedFromProgress = true;
      matches = STUCK_CATALOG.filter((e) => failedModules.includes(e.module));
    } else {
      matches = STUCK_CATALOG;
    }
  } else if (/^[1-4]$/.test(query)) {
    const modNum = Number(query) as 1 | 2 | 3 | 4;
    matches = STUCK_CATALOG.filter((e) => e.module === modNum);
  } else {
    matches = STUCK_CATALOG.filter(
      (e) =>
        e.id.includes(query) ||
        e.symptom.toLowerCase().includes(query) ||
        e.level1Nudge.toLowerCase().includes(query) ||
        e.level2Pointer.toLowerCase().includes(query),
    );
    if (matches.length === 0) matches = STUCK_CATALOG;
  }

  if (ui.json) {
    ui.result({
      reveal,
      autoSuggestedFromProgress,
      matches: matches.map((m) => ({
        id: m.id,
        module: m.module,
        symptom: m.symptom,
        level1Nudge: m.level1Nudge,
        level2Pointer: m.level2Pointer,
        level3Reveal: reveal ? m.level3Reveal : "(pass --reveal to show concrete fix snippet)",
      })),
    });
  } else {
    ui.out("\nDiagnostic Unblocker (Progressive Hints)");
    if (autoSuggestedFromProgress) {
      ui.out("Detected failing module checks in .course/progress.json — showing relevant hints:");
    }
    ui.out(
      table(
        ["Topic", "Mod", "Symptom", "Hint"],
        matches.map((m) => [
          m.id,
          String(m.module),
          m.symptom,
          reveal
            ? `[L1] ${m.level1Nudge} | [L2] ${m.level2Pointer} | [L3] ${m.level3Reveal}`
            : `[L1] ${m.level1Nudge} | [L2] ${m.level2Pointer} (add --reveal for L3 fix)`,
        ]),
      ),
    );
  }

  return { matches, reveal, autoSuggestedFromProgress };
}
