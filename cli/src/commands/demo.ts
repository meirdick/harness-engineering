import {
  DEMO_SCENARIOS,
  runLiveAgentDemo,
  type DemoScenarioId,
  type LiveDemoResult,
} from "../../../src/demo/live-demo.js";
import { table, type Ui } from "../ui.js";

export async function runDemoCommand(
  ui: Ui,
  opts: {
    scenario?: string;
    prompt?: string;
    query?: string;
    approve?: "yes" | "no";
    reviewer?: string;
  } = {},
): Promise<LiveDemoResult> {
  const validIds = DEMO_SCENARIOS.map((s) => s.id);
  const scenarioId: DemoScenarioId = validIds.includes(opts.scenario as DemoScenarioId)
    ? (opts.scenario as DemoScenarioId)
    : "checkout-504";

  const res = await runLiveAgentDemo({
    scenarioId,
    customPrompt: opts.prompt,
    customQuery: opts.query,
    approvalDecision: opts.approve ?? "yes",
    reviewer: opts.reviewer,
  });

  if (ui.json) {
    ui.result(res);
    return res;
  }

  ui.out(`\nLive Incident-Triage Agent Run — ${res.scenario.title}`);
  ui.out(`Prompt: "${res.scenario.prompt}"`);

  ui.out("\n1. Active Harness Modules (Your Live Code Status)");
  ui.out(
    table(
      ["Module Layer", "Status", "What It Controls in This Run"],
      [
        [
          "Mod 1 · ACI & Fences",
          res.wiring.module1AciActive ? "ACTIVE" : "STUB (TODO)",
          "ANSI stripping + escaped <untrusted_log_data> boundary",
        ],
        [
          "Mod 2 · FTS5 & Compaction",
          res.wiring.module2FtsActive && res.wiring.module2CompactionActive ? "ACTIVE" : "PARTIAL / STUB",
          `BM25 intact excerpts (${res.ftsHitCount} hits vs ${res.rawDumpBytes.toLocaleString()}B raw) + prefix-safe compaction`,
        ],
        [
          "Mod 3 · SEP-414 & Token Math",
          res.wiring.module3Sep414Active && res.wiring.module3TokenDedupActive ? "ACTIVE" : "PARTIAL / STUB",
          `MCP _meta.traceparent (${res.mcpTraceStitched ? "stitched" : "unlinked"}) + deduplicated token count`,
        ],
        [
          "Mod 4 · Braintrust & CI Graders",
          res.wiring.module4ScorersActive ? "ACTIVE" : "STUB (TODO)",
          "OutcomeStateMatch, TrustBoundaryGuard & EfficiencyBudgetGuard",
        ],
      ],
    ),
  );

  ui.out("\n2. Turn-by-Turn Execution Trace");
  for (const step of res.steps) {
    ui.out(`  [${step.step}] ${step.title}`);
    ui.out(`      ${step.detail}`);
  }

  ui.out("\n3. Stitched OpenTelemetry Spans & Token Accounting");
  ui.out(
    table(
      ["Span", "Service", "Trace Linked?", "Duration"],
      res.spans.map((s, idx) => [
        `${s.name}${idx === 4 ? " (OTLP retry dup)" : ""}`,
        s.serviceName ?? "app",
        s.traceId === res.spans[0]?.traceId ? "YES" : "ORPHANED",
        `${s.durationMs ?? 0}ms`,
      ]),
    ),
  );
  ui.out(
    `  Tokens: reported=${res.tokenSummary.totalTokens.toLocaleString()} (naive sum=${res.tokenSummary.naiveSumWouldHaveBeen.toLocaleString()}, duplicatesRemoved=${res.tokenSummary.duplicatesRemoved}, cacheHit=${(res.tokenSummary.cacheHitRate * 100).toFixed(1)}%)`,
  );

  ui.out("\n4. Live Braintrust / CI Scorers");
  ui.out(
    table(
      ["Scorer", "Score"],
      res.braintrustScores.map((s) => [s.name, `${s.score} (${s.score === 1 ? "PASS" : "FAIL"})`]),
    ),
  );

  ui.out(
    `\nTry other live scenarios:\n  npm run demo -- prompt-injection\n  npm run demo -- zero-hit\n  npm run demo -- checkout-504 --approve no`,
  );

  return res;
}
