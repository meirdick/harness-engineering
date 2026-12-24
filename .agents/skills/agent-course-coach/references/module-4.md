# Module 4: The Harness Ratchet — Production Traces to Automated CI Gates

**Skills:** Operating the Harness Ratchet (traces-to-evals flywheel), converting live trace failures into deterministic `< 2s` fixtures, choosing computational vs. inferential graders (and Anthropic's separate Evaluator pattern), gating PRs in CI, pruning obsolete scaffolding as models improve, and keeping OTLP export backend-agnostic.  
**Tools used:** Braintrust or self-hosted Langfuse, GitHub Actions, Vitest *(Alternatives: Promptfoo, LangSmith, W&B Weave, Confident AI, GitLab CI, Buildkite)*.  
**Lab brief & files to edit:** `modules/04-traces-to-ci/LAB.md`, `modules/04-traces-to-ci/eval-metrics.ts`, `modules/04-traces-to-ci/mini-agent-eval.ts`.  
**Field Guide reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (Sections 9–10).  
**Reference answer (for hints only):** `git show solution-module-4:modules/04-traces-to-ci/eval-metrics.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Explain the Harness Ratchet (Traces-to-Evals Flywheel), why CI splits into Tier 1 (`< 2s`, `$0` PR replays) vs. Tier 2 (scheduled live-model golden suites, also used to prune obsolete scaffolding), computational vs. inferential sensors (including Anthropic's separate skeptical Evaluator), and backend-agnostic OTLP. Point to `modules/04-traces-to-ci/LAB.md`.
2. **See it fail first:** Run `npm test -- tests/evals-cli.test.ts`, `npm run eval:replay`, and `node bin/agent-course.mjs check 4` to see the starter stubs fail.
3. **Prediction question:** Ask *"For a regression fixture to lock the harness ratchet in CI, what should happen when we run it against Variant A versus Variant B—and why do we run offline fixtures on PRs instead of 60 live LLM calls?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement Part A (`computePassAtK`, `computePassHatK`, `gradeTranscript` in `eval-metrics.ts`) and Part B/C (`scoreMiniAgentRun` + `buildOtlpExporterTarget` in `mini-agent-eval.ts`), and inspect `evals/fixtures/*.json`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, and `.github/workflows/eval-gate.yml`.
5. **Verify & recap:** Run `npm run eval:replay` and `node bin/agent-course.mjs check 4`, score both conceptual and code criteria against Module 4 in `docs/RUBRIC.md`, recap, and ask if they are ready for the Capstone.
