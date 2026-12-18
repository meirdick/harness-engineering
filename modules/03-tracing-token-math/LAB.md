# Module 3 Lab: Cross-Boundary Tracing, Token Accounting, and Tool Context

**Your workspace file:** `modules/03-tracing-token-math/token-dedup.ts`  
**Supporting files to read:** `src/claude-client/traced-runner.ts`, `src/mcp/runbook-server.ts`  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md`

---

## 0. How This Piece Fits In (High-Level & Low-Level)
- **3-part model layer (`Harness → Model` & `Harness / Model → External Environment` seams):** Module 3 stitches traces across every boundary between the three parts and fixes 2×–4× token double-counting on the Model seam.
- **End-to-end trace flow:** One W3C `traceparent` (`00-<traceId>-<spanId>-01`) connects `cloudflare-worker-do` → SDK `CLIENT` span (`anthropic.messages.create`) → `claude-platform` `SERVER` spans (`model_request`, `mcp_tool_use`, `compaction`) → MCP server (`mcp.tools/call lookup_runbook`).
- **Why MCP uses `SEP-414`:** `stdio` MCP servers have no HTTP headers, and Streamable HTTP multiplexes calls. `SEP-414` puts unprefixed `traceparent`, `tracestate`, and `baggage` inside JSON-RPC `params._meta` so downstream tool spans nest cleanly under `anthropic.mcp_tool_use`.
- **Why naive token dashboards lie (2×–4× inflation):** A single stitched trace contains an SDK `CLIENT` span, a `claude-platform` `SERVER` wrapper, leaf `anthropic.model_request` spans, at-least-once OTLP retry duplicates, and `cache_read` counts that are *already included* in `input_tokens`. Summing every span turns `1,345` real tokens into `6,375`.
- **Privacy & payload caps:** SDK tracing defaults to `metadata_only`; set `propagation: false` if `@opentelemetry/instrumentation-undici` is active to avoid duplicate headers; keep OTLP content ≤ 0.75 MB/span.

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
1. **Deduplicate deliveries:** Collapse at-least-once span deliveries by `${traceId}:${spanId}` and track `duplicatesRemoved`.
2. **Resolve `CLIENT` vs. `SERVER` overlap:** When any `claude-platform` server span exists, ignore SDK `CLIENT` spans (`anthropic.*`) and track `clientSpansIgnored`.
3. **Sum leaf spans only:** Count `anthropic.model_request` (including compaction sub-calls) plus `anthropic.session.outcome_evaluation`—never parent `anthropic.messages.create` wrappers. Fall back to `CLIENT` spans only when no `claude-platform` spans exist.
4. **Never add cache tokens on top of `input_tokens`:** `gen_ai.usage.cache_read.input_tokens` and `cache_creation.input_tokens` are subsets of `gen_ai.usage.input_tokens`. Track `cacheReadInputTokens` separately to compute `cacheHitRate`.

---

## 3. Try and Tinker
- Open `npm run ui`, go to **Module 3**, and toggle **Deduplicated** vs. **Naive Sum (Bug)** on the trace waterfall to see each of the 9 spans side by side.
- Read `src/mcp/runbook-server.ts`: trace how `propagation.extract()` reads `params._meta.traceparent` so `mcp.tools/call lookup_runbook` nests under `anthropic.mcp_tool_use` and records `retrieval.hits`.
- Read `src/claude-client/traced-runner.ts`: note how switching `target` between `"braintrust"`, `"langfuse"`, and `"memory"` swaps only the OTLP exporter config.

---

## 4. Verify and Compare
```bash
npm run check -- 3
```

**Expected after your fix:** `PASS` for MCP `params._meta.traceparent` nesting and exact deduplicated token totals (`1,345` tokens, `duplicatesRemoved = 1`, `clientSpansIgnored = 1`, `cacheHitRate = 0.5565`).

Stuck? Run `npm run stuck -- 3` or compare against the reference branch:
```bash
git diff solution-module-3 -- modules/03-tracing-token-math/token-dedup.ts
```
