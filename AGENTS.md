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

## Teaching a Learner Through the Course (AI-First Flight Simulator)
- Canonical skills live in `.agents/skills/` (symlinked at `.claude/skills/` for Claude Code; compatible out of the box with `claude`, `opencode`, `pi`, `codex`, `gemini`, Cursor, and Antigravity, or launched via `npm run coach`).
- When a learner says *"Start the course"*, *"What's next"*, *"I'm stuck"*, or runs `npm run coach`, load `.agents/skills/agent-course-coach/SKILL.md`, detect their current stage via `node bin/agent-course.mjs progress --json`, and read **only** that stage's file in `.agents/skills/agent-course-coach/references/`.
- The `main` branch ships a **working-but-flawed naive harness** (`modules/01..04/` run out of the box with realistic anti-patterns—unfenced logs, unparked mutations, unquoted FTS5, sliding-window cache-breaking compaction, orphaned MCP `SEP-414` traces, `4.7×` token overcounts, and shallow vibe-evals). Guide the learner through: **what to read → watch the naive harness fail live (`npm run demo` + `check`) → engineer the fix toward target SLAs → progressive 3-level hints if stuck → verify & recap what they just learned**.
- Cumulative reference branches (`solution-module-1..4` and `solution`) hold completed reference implementations. Inspect `git show solution:<path>` privately to verify behavior and give Level 1/2/3 hints, never pasting the full solution unless the learner asks for Level 3.
- Grade behavioral invariants and benchmark SLAs against `docs/RUBRIC.md` (`node bin/agent-course.mjs check <1-4>`), and never claim results you did not observe.
- Once Modules 1–4 pass, hand off to `.agents/skills/build-in-public-journey/SKILL.md` (`npm run capstone`) to compile the standalone interactive **`showcase/index.html`** working demo + case study.
- If the learner wants to report a bug, confusing step, or course feedback, load `.agents/skills/course-feedback/SKILL.md`.
