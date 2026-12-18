# Staff/Senior Agent Engineer Interview Talk Track

## 60-Second Architecture Pitch
"I built a stateful incident-triage agent on Cloudflare Durable Objects using Pi's composable extension architecture. Instead of hardcoding brittle step pipelines, domain tools, wrapTool ACI sanitizers, and ToolPark human-approval gates plug into a per-instance registry backed by co-located SQLite FTS5."

## Deep-Dive Question Hooks
- **When asked about reliability under non-determinism:** "By switching to SQLite FTS5/BM25 and preserving the static system prefix, pass^3 jumped from 1.8% to 100.0% while tokens/success dropped 99% (82207 -> 787), keeping p95 latency at 190ms with 75.2% prompt cache hit rate. We grade environment SQLite end-states separately from transcript constraints and report both pass@k and pass^3."
- **When asked about observability & cost control:** "Catching why Claude token dashboards doubled when both SDK CLIENT spans and claude-platform SERVER spans were active, then fixing FTS5 snippet() mid-line truncation on 25KB ANSI logs."
- **When asked about safety & unhobbling frontier models:** "I assumed truncation plus a prompt rule would keep noisy stack logs from breaking tool calls; inspecting the trace showed middle-sliced stack dumps caused silent retry loops and let unescaped log text trigger unauthorized actions. Instead of hardcoding brittle step workflows, composing Pi extensions separated domain tools, wrapTool ACI hygiene, and ToolPark human approval signals so the Durable Object hibernates at zero cost while waiting for operators."
