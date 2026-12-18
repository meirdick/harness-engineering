# Stage 0: Setup Prerequisite

**Scope:** Node 22+, `npm install`, `npm run init` (which saves `.course/profile.json`, runs `doctor`, and offers to launch the UI). Do not bring up Pi, OTel, MCP, or Braintrust yet.

1. **What you will do:** Tell the learner you are finishing the quick setup prerequisite so their machine can run all offline labs before Module 1. No API keys are needed yet.
2. **Steps:**
   - If `.course/profile.json` is missing or `doctor` has not passed, ask for their GitHub handle and preferred observability track (`braintrust`, `langfuse`, or `local`), then run `npm run init -- --handle <handle> --track <track> --yes --no-ui` (never run bare `npm run init` in a non-TTY shell).
   - If any `FAIL` remains from `doctor`, explain the error clearly before fixing it and re-verify with `node bin/agent-course.mjs doctor --json`.
3. **Next:** Once setup is green (`0 FAIL`), ask: *"Setup is green. Ready to start Module 1 (Safe Harness Architecture and Eval-First Design)?"*
