1/5 I built and benchmarked an incident-triage agent harness on Cloudflare Durable Objects and Pi across 60 trials per variant (20 tasks × 3 runs). Here is what showed up in the OpenTelemetry traces:

2/5 Variant A (raw log dumps, no FTS5, no untrusted fences) scored 1.9% on pass^3 and burned 82,207 tokens per successful run.

25 KB ANSI stack traces hid error codes, triggered silent retry loops, and let log text hijack tool calls.

3/5 Variant B added SQLite FTS5/BM25 beside Durable Object state, a Pi wrapTool() sanitizer with escaped <untrusted_log_data> fences, and prefix-preserving compaction:
- pass^3: 1.9% -> 100.0%
- tokens/success: 82,207 -> 787
- p95 latency: 3,234 ms -> 190 ms
- prompt cache hit rate: 75.2%

4/5 End-to-end trace stitching caught the remaining bugs:
- Cloudflare top-level `otlp` binding + `cf sql` exposed retry loops across DO hibernations.
- W3C `traceparent` via HTTP headers and MCP `params._meta` (SEP-414) linked Worker -> Claude API -> MCP runbook lookups.
- Deduplicating `(traceId, spanId)` and ignoring SDK `CLIENT` spans when `claude-platform` `SERVER` spans exist fixed 4x token overcounting (6,375 -> 1,345).

5/5 All three failure traces now replay offline in under 2 seconds in GitHub Actions CI.

Repo and benchmark: https://github.com/meirdick/production-agent-engineering
