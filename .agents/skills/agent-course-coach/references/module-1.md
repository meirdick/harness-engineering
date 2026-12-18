# Module 1: Safe Harness Architecture and Eval-First Design

**Skills:** Separating safe reads from unsafe writes, enforcing human approvals in code, fencing untrusted tool output, and measuring `pass@3` vs. `pass^3`.  
**Tools used:** Pi (`@earendil-works/pi-durable`), Promptfoo *(Alternatives: LangGraph, OpenAI/Anthropic Agent SDKs, Inspect AI, DeepEval)*.  
**Lab brief & file to edit:** `modules/01-safe-harness/LAB.md`, `modules/01-safe-harness/harness-guardrails.ts`.  
**Reference answer (for hints only):** `git show solution-module-1:modules/01-safe-harness/harness-guardrails.ts`.

## Teaching Steps
1. **Preview:** State the goal (enforce safety in harness code, not prompts) and point to `modules/01-safe-harness/LAB.md`.
2. **See it fail first:** Run `npm run eval:baseline` and `node bin/agent-course.mjs check 1` so the learner sees Variant A's low `pass^3` and the failing starter stub.
3. **Prediction question:** Ask *"If an agent succeeds on 2 out of 3 trials for a task, what is `pass@3` versus `pass^3`?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `stripAnsi`, `wrapUntrustedData`, `normalizeToolOutput`, and `formatActionableToolError` in `modules/01-safe-harness/harness-guardrails.ts`. Use `node bin/agent-course.mjs stuck 1` or `git show solution:...` for 3-level hints if stuck.
5. **Verify & recap:** Run `node bin/agent-course.mjs check 1`, score against Module 1 in `docs/RUBRIC.md`, recap 3 takeaways, and ask if they are ready for Module 2.
