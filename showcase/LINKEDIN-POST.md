Most AI agent engineering interviews focus on systems reliability, not prompt phrasing. Over the past module sequence I built and benchmarked `incident-triage-agent-harness` on Cloudflare Durable Objects, Pi Durable extensions, OpenTelemetry (Cloudflare Agent Tracing + Claude Traces), Promptfoo, and Braintrust.

Three concrete engineering lessons backed by numbers (20 tasks × 3 trials = 60 runs/variant):

1) Context hygiene beats brute-force windows: Moving from raw log dumps to co-located SQLite FTS5 + BM25 lexical retrieval and a wrapTool() ACI normalizer improved 3-trial consistency (pass^3) from 1.8% to 100.0% while cutting tokens per success from 82,207 to 787 and keeping prompt cache hit rate at 75.2%.

2) Observability across boundaries requires W3C traceparent discipline: Propagating trace context via HTTP headers into Claude's API and via JSON-RPC params._meta (MCP SEP-414) into our runbook server kept one unbroken waterfall — and enforcing (trace_id, span_id) + leaf-span deduplication prevented multi-x token double-counting.

3) Every production trace failure belongs in CI: Catching why Claude token dashboards doubled when both SDK CLIENT spans and claude-platform SERVER spans were active, then fixing FTS5 snippet() mid-line truncation on 25KB ANSI logs.

I assumed truncation plus a prompt rule would keep noisy stack logs from breaking tool calls; inspecting the trace showed middle-sliced stack dumps caused silent retry loops and let unescaped log text trigger unauthorized actions.

Full architecture, A/B scorecard, and deterministic trace replay fixtures are documented in the repo.
