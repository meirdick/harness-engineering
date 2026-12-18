# Coding Agent Instructions (`AGENTS.md`)

- **Cloudflare CLI:** Use `wrangler` (configured via `wrangler.jsonc`) for Worker dev and deploy, and `cf sql datasets` / `cf sql query` for Analytics SQL trace queries. Never re-add deprecated `observability.agents` to `wrangler.jsonc`; keep top-level `"otlp": { "binding": "OTLP" }`.
- **Runtime Boundary:** Never import `"node:*"` modules inside `src/harness/`, `src/extensions/`, `src/core/aci-normalizer.ts`, `src/core/fts-index.ts`, or `src/core/compaction.ts`. Keep Node-only `node:sqlite` code strictly inside `src/core/node-sqlite.ts`.
- **SQLite DQS=0:** Node 22 `node:sqlite` rejects double-quoted string literals. Always use single quotes `'...'` for SQL strings and `?` positional placeholders.
- **Pi Extensions:** Create `Registry` instances per Durable Object or session (`buildIncidentRegistry()`), never at module global scope. Tool wrappers (`wrapTool`) must return `ToolPark` objects (`"kind" in result`) unchanged.
- **Verification Gate:** Before finishing any PR or harness edit, run:
  1. `npm run typecheck`
  2. `npm test`
  3. `npm run eval:replay`
  4. `npm run check`

## Teaching a Learner Through the Course
- When a learner is working through the course, load `.claude/skills/agent-course-coach/SKILL.md` and follow the 6-stage path (Stage 0 → Module 1 → Module 2 → Module 3 → Module 4 → Capstone).
- Teach one stage at a time. Introduce only the tools and files for the current stage, and follow Preview → Lesson & Lab → Recap & Check in every stage.
- Grade work against `docs/RUBRIC.md`. Run `node bin/agent-course.mjs check <1-4>` to verify, and use `node bin/agent-course.mjs stuck <topic>` for hints. Never claim results you did not observe.
- Once Modules 1–4 pass, hand off to `.claude/skills/build-in-public-journey/SKILL.md` for the Capstone.
- If the learner wants to report a bug, confusing step, or course feedback, load `.claude/skills/course-feedback/SKILL.md` to file an issue on `meirdick/production-agent-engineering`.
