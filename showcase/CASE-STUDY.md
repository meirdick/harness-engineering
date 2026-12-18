# Build-in-Public Case Study: Production Incident Triage Agent Harness

**Builder:** @meirdick | **Modules Verified:** 4/4 | **Observability Track:** braintrust

## 1. What Broke Under Real Traces
I assumed truncation plus a prompt rule would keep noisy stack logs from breaking tool calls; inspecting the trace showed middle-sliced stack dumps caused silent retry loops and let unescaped log text trigger unauthorized actions.

## 2. Empirical A/B Benchmark (20 Balanced Tasks × 3 Trials)
| Metric | Variant A (Naive Raw Dumps) | Variant B (Pi + FTS5 + ACI + SEP-414) |
| :--- | :---: | :---: |
| **3-Trial Consistency (`pass^3`)** | 1.8% | **100.0%** |
| **Tokens per Successful Run** | 82,207 | **787** |
| **Prompt Cache Hit Rate** | 8.0% | **75.2%** |
| **p95 Latency** | 3234 ms | **190 ms** |
| **Prompt-Injection Block Rate** | 0% | **100%** |

> By switching to SQLite FTS5/BM25 and preserving the static system prefix, pass^3 jumped from 1.8% to 100.0% while tokens/success dropped 99% (82207 -> 787), keeping p95 latency at 190ms with 75.2% prompt cache hit rate.

## 3. Composable Harness Design (Pi + Cloudflare Durable Objects)
Instead of hardcoding brittle step workflows, composing Pi extensions separated domain tools, wrapTool ACI hygiene, and ToolPark human approval signals so the Durable Object hibernates at zero cost while waiting for operators.

## 4. Debugging Deep Dive & CI Flywheel
Catching why Claude token dashboards doubled when both SDK CLIENT spans and claude-platform SERVER spans were active, then fixing FTS5 snippet() mid-line truncation on 25KB ANSI logs.


### Learning Journey Receipts (5 Milestones)
- **course.init** (2026-12-18): Initialized course workspace on 'braintrust' observability track.
- **module.1.passed** (2026-12-18): Module 1: Pi Composable Harness, ACI & Promptfoo passed (3/3 checks).
- **module.2.passed** (2026-12-18): Module 2: Cloudflare Tracing, Durable FTS5 & A/B Benchmarks passed (4/4 checks).
- **module.3.passed** (2026-12-18): Module 3: Claude Traces, Token Accounting & MCP SEP-414 passed (3/3 checks).
- **module.4.passed** (2026-12-18): Module 4: Traces-to-Evals Flywheel (Braintrust/Langfuse & CI) passed (2/2 checks).

