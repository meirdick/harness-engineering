# Module 4: Production Traces to Automated CI Regression Tests

**Skills:** Converting live trace failures into deterministic offline fixtures, gating PRs with evals, and keeping OTLP export backend-agnostic.  
**Tools used:** Braintrust or self-hosted Langfuse, GitHub Actions *(Alternatives: LangSmith, W&B Weave, Confident AI, GitLab CI, Buildkite)*.  
**Lab brief & file to edit:** `modules/04-traces-to-ci/LAB.md`, `modules/04-traces-to-ci/eval-metrics.ts`.  
**Reference answer (for hints only):** `git show solution-module-4:modules/04-traces-to-ci/eval-metrics.ts`.

## Teaching Steps
1. **Preview:** State the goal (implement multi-trial eval metrics and replay 3 captured failure traces in CI) and point to `modules/04-traces-to-ci/LAB.md`.
2. **See it fail first:** Run `npm test -- tests/evals-cli.test.ts` and `npm run eval:replay` to see the starter stubs fail.
3. **Prediction question:** Ask *"For a regression fixture to be useful in CI, what should happen when we run it against Variant A versus Variant B?"* Wait for their answer.
4. **Build & tinker:** Let the learner implement `computePassAtK`, `computePassHatK`, and `gradeTranscript` in `modules/04-traces-to-ci/eval-metrics.ts`, and inspect `evals/fixtures/*.json` + `.github/workflows/eval-gate.yml`.
5. **Verify & recap:** Run `npm run eval:replay` and `node bin/agent-course.mjs check 4`, score against Module 4 in `docs/RUBRIC.md`, recap, and ask if they are ready for the Capstone.
