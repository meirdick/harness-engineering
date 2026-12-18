# Module 4: Production Traces to Automated CI Regression Tests

**Skills:** Running the traces-to-evals flywheel, converting live trace failures into deterministic `< 2s` fixtures, choosing deterministic graders vs. LLM-as-a-judge, gating PRs in CI, and keeping OTLP export backend-agnostic.  
**Tools used:** Braintrust or self-hosted Langfuse, GitHub Actions, Vitest *(Alternatives: Promptfoo, LangSmith, W&B Weave, Confident AI, GitLab CI, Buildkite)*.  
**Lab brief & file to edit:** `modules/04-traces-to-ci/LAB.md`, `modules/04-traces-to-ci/eval-metrics.ts`.  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md` (section 6–7).  
**Reference answer (for hints only):** `git show solution-module-4:modules/04-traces-to-ci/eval-metrics.ts`.

## Teaching Steps
1. **Preview (high-level + low-level):** Explain the Traces-to-Evals Flywheel, why CI splits into fast `< 2s` `$0` PR replays vs. scheduled live-model benchmarks, when to use deterministic graders vs. LLM-as-a-judge, and why OTLP keeps backends swappable. Point to `modules/04-traces-to-ci/LAB.md`.
2. **See it fail first:** Run `npm test -- tests/evals-cli.test.ts` and `npm run eval:replay` to see the starter stubs fail.
3. **Prediction question:** Ask *"For a regression fixture to be useful in CI, what should happen when we run it against Variant A versus Variant B—and why do we run offline fixtures on PRs instead of 60 live LLM calls?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `computePassAtK`, `computePassHatK`, and `gradeTranscript` in `modules/04-traces-to-ci/eval-metrics.ts`, and inspect all 3 fixtures in `evals/fixtures/*.json`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, and `.github/workflows/eval-gate.yml`.
5. **Verify & recap:** Run `npm run eval:replay` and `node bin/agent-course.mjs check 4`, score both conceptual and code criteria against Module 4 in `docs/RUBRIC.md`, recap, and ask if they are ready for the Capstone.
