# Coding Agent Harness Instructions (`AGENTS.md`)

- **Cloudflare CLI:** When running Cloudflare platform commands on this repository, use `wrangler` (since `wrangler.jsonc` is configured) for Worker dev/deploy, and `cf sql datasets` / `cf sql query` for Analytics SQL trace queries. Never re-add deprecated `observability.agents` to `wrangler.jsonc`; always keep top-level `"otlp": { "binding": "OTLP" }`.
- **Runtime Boundary:** Never import `"node:*"` modules inside `src/harness/`, `src/extensions/`, `src/core/aci-normalizer.ts`, `src/core/fts-index.ts`, or `src/core/compaction.ts`. Node-only `node:sqlite` belongs strictly in `src/core/node-sqlite.ts`.
- **SQLite DQS=0:** Node 22 `node:sqlite` rejects double-quoted string literals. Always use single quotes `'...'` for SQL strings and `?` positional placeholders.
- **Pi Extensions:** Create `Registry` instances per Durable Object / session (`buildIncidentRegistry()`), never at module global scope. Wrappers (`wrapTool`) must return `ToolPark` objects (`"kind" in result`) unmodified.
- **Verification Gate:** Before finalizing any PR or harness edit, run:
  1. `npm run typecheck`
  2. `npm test`
  3. `npm run eval:replay`
  4. `npm run check`

## Learner Coaching
- When a learner is working through the course, load `.claude/skills/agent-course-coach/SKILL.md` (coach + evaluator) and grade against `docs/RUBRIC.md`. After all modules pass, use `.claude/skills/build-in-public-journey/SKILL.md`.
- Coach with hints (`node bin/agent-course.mjs stuck <topic>`), verify with `node bin/agent-course.mjs check <1-4>`; never state results you did not observe.
