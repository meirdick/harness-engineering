# Module 2: Stateful Execution, Exact Search, and Edge Tracing

**Skills:** Hibernation-safe state, exact lexical retrieval (BM25/FTS5), prefix-preserving compaction, and OTLP trace collection.  
**Tools used:** Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` binding *(Alternatives: Temporal, Restate, Postgres `tsvector`, Honeycomb, Grafana Tempo)*.  
**Lab brief & file to edit:** `modules/02-state-search-tracing/LAB.md`, `modules/02-state-search-tracing/lexical-retrieval.ts`.  
**Reference answer (for hints only):** `git show solution-module-2:modules/02-state-search-tracing/lexical-retrieval.ts`.

## Teaching Steps
1. **Preview:** State the goal (fast exact-match search beside Durable Object state + edge OTLP tracing) and point to `modules/02-state-search-tracing/LAB.md`.
2. **See it fail first:** Run `node bin/agent-course.mjs check 2` so the learner sees FTS5 fail on hyphenated IDs and noisy 25 KB stacks.
3. **Prediction question:** Ask *"Before we run `npm run eval:bench`, what do you expect to happen to `pass^3` and tokens per success when we switch from raw dumps (Variant A) to FTS5 + hygiene (Variant B)?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `sanitizeFtsQuery` and `extractBestMatchingExcerpt` in `modules/02-state-search-tracing/lexical-retrieval.ts`, and inspect top-level `"otlp": { "binding": "OTLP" }` in `wrangler.jsonc`.
5. **Verify & recap:** Run `npm run eval:bench` and `node bin/agent-course.mjs check 2`, score against Module 2 in `docs/RUBRIC.md`, recap with their real delta, and ask if they are ready for Module 3.
