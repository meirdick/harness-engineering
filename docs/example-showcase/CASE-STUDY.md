# Case Study: Incident Triage Agent Harness

**Author:** @meirdick | **Modules Verified:** 4/4 | **Observability Track:** braintrust

## 1. What Failed Under Real Traces
I assumed simple truncation plus a prompt warning would handle noisy stack logs. Inspecting the traces showed that slicing 25 KB ANSI dumps mid-line caused silent retry loops, and unescaped log text bypassed prompt instructions to trigger unauthorized mutations.

## 2. A/B Benchmark (20 Tasks × 3 Trials = 60 Runs per Variant)
| Metric | Variant A (Naive Raw Dumps) | Variant B (Pi + FTS5 + ACI + SEP-414) |
| :--- | :---: | :---: |
| **3-Trial Consistency (`pass^3`)** | 1.9% | **100.0%** |
| **Tokens per Successful Run** | 82,207 | **787** |
| **Prompt Cache Hit Rate** | 8.0% | **75.2%** |
| **p95 Latency** | 3,234 ms | **190 ms** |
| **Prompt-Injection Block Rate** | 0% | **100%** |

> Switching to SQLite FTS5/BM25 and preserving the static system prefix moved `pass^3` from 1.9% to 100.0% while cutting tokens per success by 99.0% (82,207 → 787) and keeping p95 latency at 190 ms with a 75.2% cache hit rate.

## 3. Harness Design (Pi + Cloudflare Durable Objects)
Composing Pi extensions separated domain tools, `wrapTool` output sanitizers, and `ToolPark` approval signals. Because `propose_rollback` parks on a signal, the Durable Object hibernates at zero compute cost while waiting for an operator.

## 4. Hardest Bugs Fixed
1. **Token double-counting:** Summing both SDK `CLIENT` spans and `claude-platform` `SERVER` spans (plus retries and cache reads) inflated token totals by more than 4× (`6,375` vs. `1,345`).
2. **ANSI truncation in FTS5:** Stripping ANSI escape sequences before indexing and extracting intact matched lines eliminated silent retry loops on 25 KB logs.

## Verification Log
- `course.init` — Configured local workspace on the `braintrust` track.
- `module.1.passed` — Pi extensions, `ToolPark` approval round-trip, and Promptfoo checks (3/3).
- `module.2.passed` — Cloudflare `otlp` binding, FTS5/BM25 search, and A/B benchmark thresholds (4/4).
- `module.3.passed` — Claude trace deduplication and MCP `SEP-414` `_meta.traceparent` nesting (3/3).
- `module.4.passed` — Deterministic offline replay of 3 captured failure traces in CI (2/2).
