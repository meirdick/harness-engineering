# Stage 0: Setup

**Scope:** Node 22+, `npm run init`, `npm run doctor`. Do not bring up Pi, OTel, MCP, or Braintrust yet.

1. **What you will do:** Tell the learner you are checking that their machine can run all offline labs. No API keys are needed yet.
2. **Steps:**
   - If `.course/profile.json` is missing, ask for their GitHub handle and preferred observability track (`braintrust`, `langfuse`, or `local`), then run `npm run init -- --handle <handle> --track <track> --yes` (never run bare `npm run init` in a non-TTY shell).
   - Fix any `FAIL` from `node bin/agent-course.mjs doctor --json`. Explain the error before fixing it.
3. **Next:** Once `doctor` passes with `0 FAIL`, ask: *"Setup is green. Ready to start Module 1 (Safe Harness Architecture and Eval-First Design)?"*
