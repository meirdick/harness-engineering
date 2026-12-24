# Stage 0: AI-First Setup Prerequisite

**Scope:** Node 22+, `npm install`, `npm run init` (saves `.course/profile.json` including `preferredAgent`, runs `doctor`, and offers the Web UI / AI Coach). Do not lecture on OTel, MCP, or Braintrust yet.

1. **What you will do:** Tell the learner you are completing the 2-minute setup so their machine can run the working-but-flawed agent harness offline and configure their default AI coach CLI (`claude`, `opencode`, `pi`, `codex`, `gemini`, or `ide`). No paid API keys are needed.
2. **Steps:**
   - If `.course/profile.json` is missing or `doctor` has not passed, ask for their GitHub handle, preferred coding agent (`claude`, `opencode`, `pi`, `codex`, `gemini`, or `ide`), and observability track (`braintrust`, `langfuse`, or `local`), then run `npm run init -- --handle <handle> --agent <agent> --track <track> --yes --no-ui` (never run bare `npm run init` in a non-TTY shell).
   - Run `npm run demo` once so they see the naive starter agent execute live right away!
3. **Next:** Once `doctor` reports `0 FAIL`, ask: *"Setup is green and the naive starter agent is live. Ready to start Module 1 (Action Surface, Trust Boundaries & Traced Pi Mini-Agent)?"*
