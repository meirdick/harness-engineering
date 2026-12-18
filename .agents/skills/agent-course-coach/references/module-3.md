# Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context

**Skills:** Tracing across Worker → Model API → MCP server, distinguishing SDK `CLIENT` vs. model-platform `SERVER` spans, propagating W3C `traceparent` via HTTP and MCP `SEP-414` (`params._meta`), PII/content-mode hygiene, and exact token/cache deduplication.  
**Tools used:** Claude Traces (Anthropic SDK + API OTel), MCP `SEP-414` *(Alternatives: OpenInference / OpenLLMetry, Langfuse, Arize Phoenix, Grafana Tempo, Helicone, Datadog LLM Observability, Sentry)*.  
**Lab brief & file to edit:** `modules/03-tracing-token-math/LAB.md`, `modules/03-tracing-token-math/token-dedup.ts`.  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (section 5).  
**Reference answer (for hints only):** `git show solution-module-3:modules/03-tracing-token-math/token-dedup.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Walk through the 3-boundary span tree (`cloudflare-worker-do` → SDK `CLIENT` → `claude-platform` `SERVER` → MCP server), explain why `stdio` MCP needs `SEP-414` (`params._meta.traceparent`), and explain why naive span summing inflates token counts by 2×–4×. Point to `modules/03-tracing-token-math/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 3` so the learner sees the starter stub overcount tokens (`6,375` vs. `1,345`).
3. **Prediction question:** Ask *"If a stitched trace has an SDK `CLIENT` span, a `claude-platform` `SERVER` wrapper, a retried leaf `model_request`, and `cache_read` tokens, what four mistakes inflate a naive sum?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `summarizeTraceTokens` in `modules/03-tracing-token-math/token-dedup.ts` following all 4 rules, inspect `src/mcp/runbook-server.ts` and `src/claude-client/traced-runner.ts` (`metadata_only`, `undici` guard), and toggle **Deduplicated** vs. **Naive Sum (Bug)** on the Module 3 waterfall in `npm run ui`.
5. **Verify & recap:** Run `node bin/agent-course.mjs check 3`, score both conceptual and code criteria against Module 3 in `docs/RUBRIC.md`, recap, and ask if they are ready for Module 4.
