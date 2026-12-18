# Coding Agent Instructions (`AGENTS.md`)

- **Cloudflare CLI:** Use `wrangler` (configured via `wrangler.jsonc`) for Worker dev and deploy, and `cf sql datasets` / `cf sql query` for Analytics SQL trace queries. Never re-add deprecated `observability.agents` to `wrangler.jsonc`; keep top-level `"otlp": { "binding": "OTLP" }`.
- **Runtime Boundary:** Never import `"node:*"` modules inside `modules/01-safe-harness/`, `modules/02-state-search-tracing/`, `src/harness/`, `src/extensions/`, `src/core/aci-normalizer.ts`, `src/core/fts-index.ts`, or `src/core/compaction.ts`. Keep Node-only `node:sqlite` code strictly inside `src/core/node-sqlite.ts`.
- **SQLite DQS=0:** Node 22 `node:sqlite` rejects double-quoted string literals. Always use single quotes `'...'` for SQL strings and `?` positional placeholders.
- **Pi Extensions:** Create `Registry` instances per Durable Object or session (`buildIncidentRegistry()`), never at module global scope. Tool wrappers (`wrapTool`) must return `ToolPark` objects (`"kind" in result`) unchanged.
- **Verification Gate:** Before finishing any PR or harness edit on `solution`, run:
  1. `npm run typecheck`
  2. `npm test`
  3. `npm run eval:replay`
  4. `npm run check`

## Teaching a Learner Through the Course
- Canonical skills live in `.agents/skills/` (symlinked at `.claude/skills/` for Claude Code).
- When a learner is working through the course, load `.agents/skills/agent-course-coach/SKILL.md`, detect their current stage via `node bin/agent-course.mjs progress --json`, and read **only** that stage's file in `.agents/skills/agent-course-coach/references/`.
- The `main` branch is the hands-on starter workspace (`modules/01..04/` contain starter TODO stubs). The `solution` branch holds the completed reference implementation. You may inspect `git show solution:<path>` to verify expected behavior and give 3-level progressive hints, but never paste the full solution unless the learner asks for Level 3.
- Grade work against `docs/RUBRIC.md`. Run `node bin/agent-course.mjs check <1-4>` to verify, and never claim results you did not observe.
- Once Modules 1–4 pass, hand off to `.agents/skills/build-in-public-journey/SKILL.md` for the Capstone.
- If the learner wants to report a bug, confusing step, or course feedback, load `.agents/skills/course-feedback/SKILL.md`.
