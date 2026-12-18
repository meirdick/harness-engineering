# Module 3 Lab: Cross-Boundary Tracing, Token Accounting, and Tool Context

**Your workspace file:** `modules/03-tracing-token-math/token-dedup.ts`  
**Supporting files to read:** `src/claude-client/traced-runner.ts`, `src/mcp/runbook-server.ts`

---

## 1. Before You Write Code: See What Fails
Run the Module 3 check first:

```bash
npm run check -- 3
```

**Expected before your fix:** The token-accounting assertion fails because the starter stub sums every span naively (`6,375` instead of `1,345`), double-counting `CLIENT` + `SERVER` spans, retry duplicates, and cache reads.

---

## 2. What You Build
Open `modules/03-tracing-token-math/token-dedup.ts` and implement `summarizeTraceTokens(rawSpans)` using the four rules:
1. Deduplicate at-least-once span deliveries by `(traceId, spanId)`.
2. When `claude-platform` server spans exist, ignore SDK `CLIENT` spans (`anthropic.*`).
3. Sum leaf `anthropic.model_request` spans (including compaction sub-calls) plus `anthropic.session.outcome_evaluation`—never parent `anthropic.messages.create` wrappers. Fall back to `CLIENT` spans when no `claude-platform` spans exist.
4. Never add `cache_read` or `cache_write` tokens on top of `gen_ai.usage.input_tokens` (they are already included in `input_tokens`).

---

## 3. Try and Tinker
- Open `npm run ui`, go to **Module 3**, and toggle **Deduplicated** vs. **Naive Sum (Bug)** on the trace waterfall.
- Read `src/mcp/runbook-server.ts`: trace how `params._meta.traceparent` is extracted so `mcp.tools/call lookup_runbook` nests under `anthropic.mcp_tool_use`.

---

## 4. Verify and Compare
```bash
npm run check -- 3
```

**Expected after your fix:** `PASS` for MCP `params._meta.traceparent` nesting and exact deduplicated token totals (`1,345` tokens, `duplicatesRemoved = 1`, `clientSpansIgnored = 1`).

Stuck? Run `npm run stuck -- 3` or compare against the reference branch:
```bash
git diff solution-module-3 -- modules/03-tracing-token-math/token-dedup.ts
```
