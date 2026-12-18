I built and benchmarked an incident-triage agent harness on Cloudflare Durable Objects, Pi extensions, OpenTelemetry (Cloudflare + Claude Traces + MCP SEP-414), Promptfoo, and Braintrust.

Three lessons from running 60 isolated trials per variant (20 tasks × 3 runs):

1. Exact search and clean tool output beat huge context windows. Replacing raw 25 KB ANSI log dumps with co-located SQLite FTS5/BM25 search and a `wrapTool()` sanitizer moved 3-trial consistency (`pass^3`) from 1.9% to 100.0%, cut tokens per successful run from 82,207 to 787, and kept prompt cache hit rate at 75.2%.

2. End-to-end traces need strict propagation and deduplication. Carrying W3C `traceparent` across HTTP into the Claude API and via JSON-RPC `params._meta` (MCP SEP-414) into the runbook server kept everything in one trace. Deduplicating `(traceId, spanId)` and summing only leaf `anthropic.model_request` spans prevented a 4x token overcount bug.

3. Every production trace failure should become a fast CI test. All three captured failures (silent retry loop, zero-hit hallucination, and indirect prompt injection) now replay offline in under 2 seconds on every pull request.

Full code, benchmark, and trace fixtures: https://github.com/meirdick/production-agent-engineering
