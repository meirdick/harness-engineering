1/5 Most AI agent demos look great until you run 3 independent trials on noisy production logs.

I built & benchmarked a Cloudflare Durable Object + Pi harness for incident triage across 60 trials (20 balanced tasks × 3 runs). Here is what real OpenTelemetry traces exposed:

2/5 Variant A (raw log dumps, no FTS5, no untrusted fences) hit 1.8% on pass^3 and burned 82,207 tokens/success.

Why? 25KB ANSI stack traces hid root causes, triggered silent retry loops, and let log strings hijack tool calls.

3/5 Switching to Variant B — SQLite FTS5/BM25 + Pi wrapTool() ACI normalizer + <untrusted_log_data> isolation + prefix-safe compaction — pushed:
• pass^3: 1.8% -> 100.0%
• tokens/success: 82,207 -> 787
• p95 latency: 3234ms -> 190ms
• cache hit rate: 75.2%

4/5 Full-stack trace stitching mattered most:
• Cloudflare Agent Tracing (Dec 2026 `otlp` binding + `cf sql`) caught retry loops across DO hibernations
• Claude OTel spans + SEP-414 `params._meta.traceparent` linked SDK -> claude-platform -> MCP DB calls
• Deduplicating (trace_id, span_id) prevented a multi-x token double-count bug

5/5 Every failing trace now converts into an offline deterministic replay fixture gated in GitHub Actions + Braintrust/Promptfoo.

Repo + full case study: github.com/meirdick/production-agent-engineering
