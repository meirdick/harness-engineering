# Module 3 Flight-Simulator Lab: Cross-Boundary Tracing, MCP SEP-414 & Token Math

**Files to fix:** `modules/03-tracing-token-math/token-dedup.ts` & `modules/03-tracing-token-math/mcp-trace-context.ts`  
**AI Coach:** Run `npm run coach` (or `npm run coach -- stuck` / `npm run coach -- recap`)  
**Reference files:** `src/claude-client/traced-runner.ts`, `src/mcp/runbook-server.ts`

---

## 1. Observe the Live Telemetry Bugs (Working-but-Flawed Baseline)
Run the live checkout incident and Module 3 check:

```bash
npm run demo -- checkout-504
npm run check -- 3
```

**What is broken in the naive baseline:**
1. **Orphaned MCP Spans (`mcp-trace-context.ts`):** `extractMcpTraceCarrier()` looks for HTTP-style `"http_traceparent"` instead of MCP `SEP-414`'s unprefixed `params._meta.traceparent`—so `mcp.tools/call lookup_runbook` reports `ORPHANED`! Meanwhile `resolveSdkTracingPolicy()` defaults to `"full_content"` (PII risk), leaves propagation active under `undici`, and allows `8 MB` spans (`413` errors).
2. **`4.7×` Token Overcounting (`token-dedup.ts`):** `summarizeTraceTokens()` sums every span (`CLIENT` + `SERVER` wrapper + leaf `model_request` + OTLP retry duplicate + `cache_read` subset), turning `1,345` real tokens into `6,375`!

---

## 2. Engineering Target (Behavioral Invariants to Pass `check -- 3`)
- **4-Rule Token Deduplication (`token-dedup.ts`):**
  1. Deduplicate at-least-once retries by `${traceId}:${spanId}` (`duplicatesRemoved`).
  2. Ignore SDK `CLIENT` spans (`anthropic.*`) when `claude-platform` `SERVER` spans exist (`clientSpansIgnored`).
  3. Sum leaf `anthropic.model_request` (tracking compaction sub-calls) + `anthropic.session.outcome_evaluation` spans only—never parent wrappers (fall back to `CLIENT` spans only if no `claude-platform` spans exist).
  4. Never add `cache_read` or `cache_write` on top of `input_tokens`; compute `cacheHitRate = cacheRead / inputTokens`.
- **MCP `SEP-414` & SDK Policy (`mcp-trace-context.ts`):**
  - Extract non-empty `traceparent`, `tracestate`, and `baggage` strings from `_meta`.
  - Default `contentMode` to `"metadata_only"`, set `propagation: false` when `disablePropagationForUndici` is true, and clamp `maxContentBytes` to `[1_024, 750_000]`.

<details>
<summary><strong>Sidebar · Guided Implementation Walkthrough (Step-by-Step for Novices)</strong></summary>

1. In `token-dedup.ts`, build a `Map<string, OtelSpanRecord>` keyed by `${s.traceId}:${s.spanId}` while summing `naiveSum` across all `rawSpans`.
2. Check if any unique span has `s.serviceName === "claude-platform"` or `s.attributes["service.name"] === "claude-platform"`. If true, count ignored `CLIENT` `anthropic.*` spans and accumulate `input_tokens` / `output_tokens` / `cache_read` ONLY on `anthropic.model_request` and `anthropic.session.outcome_evaluation`.
3. In `mcp-trace-context.ts`, check `meta?.traceparent`, `meta?.tracestate`, and `meta?.baggage` (`typeof v === "string" && v.trim()`) and clamp `maxContentBytes` with `Math.min(750_000, Math.max(1_024, opts.maxContentBytes ?? 750_000))`.

</details>

---

## 3. Verify & Watch True Token Spend Lock In
```bash
npm run check -- 3
npm run demo -- checkout-504
npm run eval:bench
npm run coach -- recap
```
