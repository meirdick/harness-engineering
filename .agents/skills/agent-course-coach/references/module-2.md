# Module 2: Stateful Execution, Context Engineering, Exact Search, and Edge Tracing

**Skills:** Hibernation-safe stateful execution, lexical BM25/FTS5 vs. vector search, prefix-preserving compaction (and when long-running agents use clean context resets + structured handoff files), diagnosing the 4 silent failures, and OTLP trace collection + SQL querying.  
**Tools used:** Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` binding / `cf sql` *(Alternatives: Temporal, Restate, LangGraph checkpointer, Postgres `tsvector`, DuckDB/ClickHouse, Honeycomb, Grafana Tempo, Sentry)*.  
**Lab brief & files to edit:** `modules/02-state-search-tracing/LAB.md`, `modules/02-state-search-tracing/lexical-retrieval.ts`, `modules/02-state-search-tracing/context-compactor.ts`.  
**Field Guide reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (Sections 2–3, 6–8).  
**Reference answer (for hints only):** `git show solution-module-2:modules/02-state-search-tracing/lexical-retrieval.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Explain the **State Bucket** (Context Injection, Control & Compaction, Persistence & Identity), why Durable Objects hibernate at `$0`, why BM25/FTS5 beats raw dumps and vector search on exact IDs, prefix-preserving compaction (vs. Anthropic's clean context resets for multi-hour runs), and the 4 silent failures HTTP `200 OK` hides. Point to `modules/02-state-search-tracing/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 2` so the learner sees FTS5, compaction, and silent-failure checks fail.
3. **Prediction question:** Ask *"Why does mutating the system prompt at index 0 during compaction hurt cost and latency, and what do you expect to happen to `pass^3` and tokens per success when we run `npm run eval:bench`?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement Part A (`lexical-retrieval.ts`) and Part B/C (`extractPinnedIdentifiers`, `compactWorkingContext`, `detectSilentFailures` in `context-compactor.ts`, zero `node:*` imports), and inspect `wrangler.jsonc` (`"otlp"`) and `src/telemetry/cloudflare-queries.ts`.
5. **Verify & recap:** Run `npm run eval:bench` and `node bin/agent-course.mjs check 2`, score both conceptual and code criteria against Module 2 in `docs/RUBRIC.md`, recap with their real delta, and ask if they are ready for Module 3.
