# Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context

**Skills:** Distinguishing client vs. server model spans, propagating W3C `traceparent` across HTTP and JSON-RPC tool servers, and deduplicating token/cache counts.  
**Tools used:** Claude Traces (Anthropic SDK + API OTel), MCP `SEP-414` *(Alternatives: OpenInference / OpenLLMetry, Arize Phoenix, Helicone, Datadog LLM Observability)*.  
**Lab brief & file to edit:** `modules/03-tracing-token-math/LAB.md`, `modules/03-tracing-token-math/token-dedup.ts`.  
**Reference answer (for hints only):** `git show solution-module-3:modules/03-tracing-token-math/token-dedup.ts`.

## Teaching Steps
1. **Preview:** State the goal (one trace across Worker → Claude API → MCP server, plus exact deduplicated token accounting) and point to `modules/03-tracing-token-math/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 3` so the learner sees the starter stub overcount tokens (`6,375` vs. `1,345`).
3. **Prediction question:** Ask *"If a trace has an SDK `CLIENT` span, a `claude-platform` `SERVER` span, and a retried leaf span, what happens if a dashboard sums `input_tokens` across every span?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `summarizeTraceTokens` in `modules/03-tracing-token-math/token-dedup.ts` following all 4 rules, and inspect `src/mcp/runbook-server.ts` + the Module 3 waterfall in `npm run ui`.
5. **Verify & recap:** Run `node bin/agent-course.mjs check 3`, score against Module 3 in `docs/RUBRIC.md`, recap, and ask if they are ready for Module 4.
