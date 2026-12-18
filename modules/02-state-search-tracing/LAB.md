# Module 2 Lab: Stateful Execution, Exact Search, and Edge Tracing

**Your workspace file:** `modules/02-state-search-tracing/lexical-retrieval.ts`  
**Supporting files to read:** `src/core/fts-index.ts`, `src/core/compaction.ts`, `wrangler.jsonc`, `src/harness/incident-agent-do.ts`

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
- Run the 60-trial A/B benchmark (`npm run eval:bench`) and compare Variant A vs. Variant B on `pass^3`, tokens per success, cache hit rate, and p95 latency.

---

## 4. Verify and Compare
```bash
npm run eval:bench
npm run check -- 2
```

**Expected after your fix:** `PASS` across FTS5 BM25 isolation, prefix-safe compaction, Wrangler `OTLP` config, and A/B thresholds (`pass^3` = 100%, tokens/success = 787).

Stuck? Run `npm run stuck -- 2` or compare against the reference branch:
```bash
git diff solution-module-2 -- modules/02-state-search-tracing/lexical-retrieval.ts
```
