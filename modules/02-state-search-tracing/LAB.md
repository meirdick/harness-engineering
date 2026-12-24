# Module 2 Flight-Simulator Lab: State Substrate — Search, Compaction & Edge Tracing

**Files to fix:** `modules/02-state-search-tracing/lexical-retrieval.ts` & `modules/02-state-search-tracing/context-compactor.ts`  
**AI Coach:** Run `npm run coach` (or `npm run coach -- stuck` / `npm run coach -- recap`)  
**Reference files:** `src/core/fts-index.ts`, `wrangler.jsonc`, `src/harness/incident-agent-do.ts`, `src/telemetry/cloudflare-queries.ts`

---

## 1. Observe the Live Symptoms (Working-but-Flawed Baseline)
Run the live crash-dump scenario and Module 2 diagnostics:

```bash
npm run demo -- noisy-thrash
npm run check -- 2
```

**What is broken in the naive baseline:**
1. **`lexical-retrieval.ts`:** Passes unquoted punctuation/hyphens (`req-9f81c2a`, `checkout-api:504`) directly into SQLite FTS5 `MATCH ?` (triggering syntax errors or `NOT` clauses) and slices only line `0` of 25 KB stack dumps—missing the real `ERR_*` root-cause line in the middle!
2. **`context-compactor.ts`:** Uses naive sliding-window `.slice(-preserveRecent)`, **dropping `messages[0]` (`role === "system"`)** (destroying prompt-cache hit rate!) and dropping `ERR_*` / commit SHAs from middle turns. Meanwhile `detectSilentFailures()` misses all 4 HTTP-200 silent failures.

---

## 2. Engineering Target (Behavioral Invariants & Benchmark SLAs)
Keep **zero `node:*` imports** in this folder (`tsconfig.worker.json` enforces Cloudflare Workers compatibility):
- **FTS5 Sanitizer & Line Scorer (`lexical-retrieval.ts`):** Hyphenated/punctuated queries never throw FTS5 syntax errors; multi-line 25 KB dumps return the intact line matching query terms + high-signal markers (`ERR_*`, `ROOT_CAUSE`, `FATAL`, `OOMKilled`).
- **Prefix-Preserving Compactor & Silent-Failure Detector (`context-compactor.ts`):** Leading `role === "system"` messages remain intact at `0..prefixEnd`; middle turns collapse into `<compacted_working_memory>` with pinned `ERR_*`, `req_*`, and 7–40 hex SHAs once tokens reach `triggerRatio * maxTokensBudget`; `detectSilentFailures()` flags `> 3` tool retries, `retrieval.hits === 0`, `input_tokens > 15_000`, and tool-vs-model latency dominance.
- **Benchmark SLA (`npm run eval:bench`):** Variant B reaches **`pass^3 >= 90%`** and **`>= 50%` fewer tokens/success** than Variant A.

<details>
<summary><strong>Sidebar · Guided Implementation Walkthrough (Step-by-Step for Novices)</strong></summary>

1. **`sanitizeFtsQuery(rawQuery, operator)`:** Split on whitespace, trim surrounding quotes, keep tokens containing `/[a-zA-Z0-9_]/`, escape internal `"` as `""`, wrap each token in `"..."`, and join with `" OR "` or `" "`.
2. **`extractBestMatchingExcerpt(message, rawQuery, fallbackSnippet)`:** Score each trimmed non-empty line (`+2` per matched query token case-insensitively, `+1` for `/ERR_[A-Z0-9_]+|ROOT_CAUSE|FATAL|OOMKilled/`) and return the best line (or `fallbackSnippet` if best score is `0`).
3. **`extractPinnedIdentifiers` & `compactWorkingContext`:** Match `/\b(?:ERR_[A-Z0-9_]+|req_[a-zA-Z0-9]+|sha_[a-f0-9]{6,40}|[a-f0-9]{7,40}|inc_[a-zA-Z0-9_-]+|v\d+\.\d+\.\d+)\b/g`; keep `prefix = messages.slice(0, prefixEnd)` and `tail = messages.slice(tailStart)`, collapsing `middle` into an `assistant` `<compacted_working_memory>` block.
4. **`detectSilentFailures(spans)`:** Count `execute_tool*` spans per `(traceId, spanName)` (`> 3`), count `retrieval.hits === 0`, check `chat*` spans for `gen_ai.usage.input_tokens > 15_000`, and compare total tool ms vs. total chat ms.

</details>

---

## 3. Verify & Watch Your Live Scoreboard Climb
```bash
npm run eval:bench
npm run check -- 2
npm run demo -- noisy-thrash
npm run coach -- recap
```
