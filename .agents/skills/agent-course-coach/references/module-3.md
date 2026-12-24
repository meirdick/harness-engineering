# Module 3: Cross-Boundary Tracing, Token Math, and Tool Context

**Skills:** Tracing across Worker → Model API → MCP server, distinguishing SDK `CLIENT` vs. model-platform `SERVER` spans, propagating W3C `traceparent` via HTTP and MCP `SEP-414` (`params._meta`), PII/content-mode hygiene + `undici` duplicate-header guards, and exact token/cache deduplication.  
**Tools used:** Claude Traces (Anthropic SDK + API OTel), MCP `SEP-414` *(Alternatives: OpenInference / OpenLLMetry, Langfuse, Arize Phoenix, Grafana Tempo, Helicone, Datadog LLM Observability, Sentry)*.  
**Lab brief & files to edit:** `modules/03-tracing-token-math/LAB.md`, `modules/03-tracing-token-math/token-dedup.ts`, `modules/03-tracing-token-math/mcp-trace-context.ts`.  
**Field Guide reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (Section 8).  
**Reference answer (for hints only):** `git show solution-module-3:modules/03-tracing-token-math/token-dedup.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Walk through the 3-boundary span tree (`cloudflare-worker-do` → SDK `CLIENT` → `claude-platform` `SERVER` → MCP server), explain why `stdio` MCP needs `SEP-414` (`params._meta.traceparent`), and explain why naive span summing inflates token counts by `2×`–`4.7×`. Point to `modules/03-tracing-token-math/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 3` so the learner sees MCP `SEP-414` nesting, SDK privacy policy, and token deduplication fail.
3. **Prediction question:** Ask *"If a stitched trace has an SDK `CLIENT` span, a `claude-platform` `SERVER` wrapper, a retried leaf `model_request`, and `cache_read` tokens, what four mistakes inflate a naive sum?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement Part A (`summarizeTraceTokens` in `token-dedup.ts`) and Part B/C (`extractMcpTraceCarrier` + `resolveSdkTracingPolicy` in `mcp-trace-context.ts`), inspect `src/mcp/runbook-server.ts`, and toggle **Deduplicated** vs. **Naive Sum (Bug)** on the Module 3 waterfall in `npm run ui`.
5. **Verify & recap:** Run `node bin/agent-course.mjs check 3`, score both conceptual and code criteria against Module 3 in `docs/RUBRIC.md`, recap, and ask if they are ready for Module 4.
