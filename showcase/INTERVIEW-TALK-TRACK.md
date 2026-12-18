# Interview Notes: Incident Triage Agent Harness

## Short Architecture Summary
I built a stateful incident-triage agent on Cloudflare Durable Objects using Pi extensions. Domain tools, `wrapTool` output sanitizers, and `ToolPark` human-approval gates attach to a per-session registry backed by co-located SQLite FTS5.

## Key Talking Points
- **Reliability across repeated runs:** Moving from raw log dumps to SQLite FTS5/BM25 and prefix-preserving compaction raised `pass^3` from 1.9% to 100.0% and cut tokens per success from 82,207 to 787 (with 75.2% cache hit rate and 190 ms p95 latency). We grade final SQLite/environment state independently of tool call order and report both `pass@3` and `pass^3`.
- **Tracing and token accuracy:** Propagating W3C `traceparent` across Worker → Claude API → MCP (`params._meta`, SEP-414) kept one trace across all boundaries. Deduplicating `(traceId, spanId)` and ignoring SDK `CLIENT` spans when `claude-platform` `SERVER` spans exist fixed a 4× token overcount (`6,375` vs. `1,345`).
- **Safety in code, not prompts:** Escaping closing `</untrusted_log_data>` tags inside `wrapTool` and gating mutations behind `replay: "unsafe"` + `ToolPark` signals blocked 100% of indirect prompt injections while letting the Durable Object hibernate at zero compute cost during approval waits.
