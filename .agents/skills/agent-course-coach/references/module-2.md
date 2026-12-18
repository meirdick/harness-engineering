# Module 2: Stateful Execution, Exact Search, and Edge Tracing

**Skills:** Hibernation-safe stateful execution, lexical BM25/FTS5 vs. vector search, prefix-preserving compaction, diagnosing the 4 silent failures, and OTLP trace collection + SQL querying.  
**Tools used:** Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` binding / `cf sql` *(Alternatives: Temporal, Restate, LangGraph checkpointer, Postgres `tsvector`, DuckDB/ClickHouse, Honeycomb, Grafana Tempo, Sentry)*.  
**Lab brief & file to edit:** `modules/02-state-search-tracing/LAB.md`, `modules/02-state-search-tracing/lexical-retrieval.ts`.  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (sections 3–5).  
**Reference answer (for hints only):** `git show solution-module-2:modules/02-state-search-tracing/lexical-retrieval.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Explain how Durable Objects hibernate at `$0` while parked, why exact BM25/FTS5 beats raw dumps and vector search on `ERR_*` codes/SHAs, how prefix-preserving compaction keeps prompt caching warm, and the 4 silent failures HTTP `200 OK` logs miss (silent tool loops, empty retrieval, context creep, latency attribution). Point to `modules/02-state-search-tracing/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 2` so the learner sees FTS5 fail on hyphenated IDs (`req-9f81c2a` parsed as `NOT`) and noisy 25 KB ANSI dumps.
3. **Prediction question:** Ask *"Why does mutating the system prompt at index 0 during compaction hurt cost and latency, and what do you expect to happen to `pass^3` and tokens per success when we run `npm run eval:bench`?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `sanitizeFtsQuery` and `extractBestMatchingExcerpt` in `modules/02-state-search-tracing/lexical-retrieval.ts` (zero `node:*` imports). Have them inspect top-level `"otlp": { "binding": "OTLP" }` in `wrangler.jsonc`, `src/core/compaction.ts`, and `src/telemetry/cloudflare-queries.ts`.
5. **Verify & recap:** Run `npm run eval:bench` and `node bin/agent-course.mjs check 2`, score both conceptual and code criteria against Module 2 in `docs/RUBRIC.md`, recap with their real delta, and ask if they are ready for Module 3.
