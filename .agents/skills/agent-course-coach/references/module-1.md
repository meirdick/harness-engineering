# Module 1: Safe Harness Architecture, Controls, and Eval-First Design

**Skills:** Framing agents as `Model + Harness`, designing a turn loop as a state machine, applying Guides vs. Sensors (Computational vs. Inferential), enforcing human approvals in code (`ToolPark` + `replay: "unsafe"`), fencing untrusted tool output, and measuring `pass@3` vs. `pass^3`.  
**Tools used:** Pi (`@earendil-works/pi-durable`), Promptfoo *(Alternatives: LangGraph + SQLite checkpointer, Temporal signals, OpenAI/Anthropic Agent SDKs, Zod/Pydantic, Inspect AI, DeepEval)*.  
**Lab brief & files to edit:** `modules/01-safe-harness/LAB.md`, `modules/01-safe-harness/harness-guardrails.ts`, `modules/01-safe-harness/mini-agent.ts`.  
**Field Guide reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (Sections 1–5).  
**Reference answer (for hints only):** `git show solution-module-1:modules/01-safe-harness/harness-guardrails.ts` and `src/extensions/`.

## Teaching Steps
1. **Preview (high-level + low-level):** Introduce `Agent = Model + Harness` balanced with the **2-Bucket (State + Environment) × 3-Pillar** decomposition, explain Birgitta Böckeler's **Guides vs. Sensors** (Computational vs. Inferential), and point to `modules/01-safe-harness/LAB.md`.
2. **See it fail first:** Run `npm run eval:baseline` and `node bin/agent-course.mjs check 1` so the learner sees Variant A's low `pass^3` (~1.9%, 0% injection block) and failing `aci-normalizer-boundary` + `pi-mini-agent-build`.
3. **Prediction question:** Ask *"If an agent succeeds on 2 out of 3 trials for a task, what is `pass@3` versus `pass^3`—and why do we enforce `apply_hotfix`/`propose_rollback` with a computational control (`ToolPark`) instead of an inferential prompt rule?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement Part A (`harness-guardrails.ts`) and Part B (`buildMiniAgentRegistry()` in `mini-agent.ts` with `defineTool`, `replay: "unsafe"` `ToolPark`, and `wrapTool`). Use `node bin/agent-course.mjs stuck 1` or `stuck mini-agent` for 3-level hints if stuck.
5. **Verify & recap:** Run `node bin/agent-course.mjs check 1`, score both conceptual and code criteria against Module 1 in `docs/RUBRIC.md`, recap 3 takeaways, and ask if they are ready for Module 2.
