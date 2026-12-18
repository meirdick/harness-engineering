# Module 2 Lab: Stateful Execution, Exact Search, and Edge Tracing

**Your workspace file:** `modules/02-state-search-tracing/lexical-retrieval.ts`  
**Supporting files to read:** `src/core/fts-index.ts`, `src/core/compaction.ts`, `wrangler.jsonc`, `src/harness/incident-agent-do.ts`, `src/telemetry/cloudflare-queries.ts`  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md`

---

## 0. How This Piece Fits In (High-Level & Low-Level)
- **3-part model layer (`State & Environment` + `Harness` spans):** Module 2 shapes **State & Environment** (hibernating DO SQLite, exact FTS5 search, prefix-preserving compaction) and instruments where the **Harness** calls the **Model** (`chat`) vs. **Environment** (`execute_tool`).
- **Why Durable Objects + local SQLite:** Waiting 40 minutes for human rollback sign-off shouldn't burn compute. `PiHarness` stores `pi_*` checkpoints in the Durable Object's local SQLite right beside `incident_logs_fts` and hibernates at `$0` compute while parked.
- **Why lexical BM25 beats raw dumps and vector search here:** Raw 25 KB dumps cause quadratic token growth and slice error lines; vector embeddings blur exact codes (`ERR_504_UPSTREAM_RESET`, `req-9f81c2a`, `7c4e91b`). SQLite FTS5 + BM25 gives sub-millisecond exact lookups.
- **Watch out for FTS5 + SQLite edge cases:** Unquoted hyphens in FTS5 (`req-9f81c2a`) parse as `req NOT 9f81c2a`! Quote sanitized tokens (`"req-9f81c2a"`). Also keep zero `node:*` imports in this folder so it compiles for Cloudflare Workers, and use single quotes `'...'` in SQL (`DQS=0`).
- **Prefix-preserving compaction (`src/core/compaction.ts`):** When context hits 70% of budget, collapse middle turns into `<compacted_working_memory>` with pinned `ERR_*`/SHA identifiers—never mutate leading `role === "system"` messages so prompt caching stays warm.
- **Edge tracing & the 4 silent failures:** Top-level `"otlp": { "binding": "OTLP" }` emits `invoke_agent`, `chat`, and `execute_tool` spans so Local Explorer and `cf sql query` expose silent tool loops, empty retrieval, context creep, and TTFT vs. tool I/O latency.

---

## 1. Before You Write Code: See What Fails
Run the Module 2 check first:

```bash
npm run check -- 2
```

**Expected before your fix:** FTS5 search fails on hyphenated IDs (like `req-9f81c2a`) or returns truncated snippets that miss the root-cause line in 25 KB ANSI logs.

---

## 2. What You Build
Open `modules/02-state-search-tracing/lexical-retrieval.ts` and implement:
1. **`sanitizeFtsQuery(rawQuery, operator)`**:
   - Split on whitespace, strip surrounding quotes, keep tokens containing `[a-zA-Z0-9_]`.
   - Escape any internal double quotes (`""`) and wrap each token in double quotes (`"req-9f81c2a"`).
   - Join with `" OR "` when `operator === "OR"`, otherwise `" "`.
2. **`extractBestMatchingExcerpt(message, rawQuery, fallbackSnippet)`**:
   - Split `message` into non-empty trimmed lines.
   - Score each line: `+2` for each query term it contains (case-insensitive) and `+1` if it contains a high-signal marker (`ERR_*`, `ROOT_CAUSE`, `FATAL`, `OOMKilled`).
   - Return the highest-scoring intact line (or `fallbackSnippet` if no line scores above 0).

---

## 3. Try and Tinker
- Check `wrangler.jsonc`: verify `"otlp": { "binding": "OTLP" }` is top-level (never deprecated `observability.agents`).
- Inspect `src/core/compaction.ts`: see how `prefixEnd` locks `role === "system"` messages at index `0..k` and `extractPinnedIdentifiers()` pins `ERR_*`, `req_*`, and commit SHAs.
- Inspect `src/telemetry/cloudflare-queries.ts`: review the 3 SQL templates for silent tool loops, context creep, and latency attribution (remember Cloudflare Analytics SQL auto-weights `sampleInterval`).
- Run the 60-trial A/B benchmark (`npm run eval:bench`) and compare Variant A vs. Variant B on `pass^3`, tokens per success, cache hit rate, and p95 latency.

---

## 4. Verify and Compare
```bash
npm run eval:bench
npm run check -- 2
```

**Expected after your fix:** `PASS` across FTS5 BM25 isolation, prefix-safe compaction, Wrangler `OTLP` config, and A/B thresholds (`pass^3` = 100%, tokens/success = 787, cache hit = 75.2%, p95 = 190 ms).

Stuck? Run `npm run stuck -- 2` or compare against the reference branch:
```bash
git diff solution-module-2 -- modules/02-state-search-tracing/lexical-retrieval.ts
```
