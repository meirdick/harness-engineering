# Module 4 Flight-Simulator Lab: The Harness Ratchet — Evals, Braintrust & CI Gates

**Files to fix:** `modules/04-traces-to-ci/eval-metrics.ts` & `modules/04-traces-to-ci/mini-agent-eval.ts`  
**AI Coach:** Run `npm run coach` (or `npm run coach -- stuck` / `npm run coach -- recap`)  
**Reference files:** `evals/fixtures/*.json`, `evals/replay-fixture.ts`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, `.github/workflows/eval-gate.yml`

---

## 1. Observe the "Vibe-Eval" Blind Spots (Working-but-Flawed Baseline)
Run the test suite and Module 4 check to see how naive evals let regressions slip into production:

```bash
npm test -- tests/evals-cli.test.ts
npm run check -- 4
```

**What is broken in the naive baseline:**
1. **`eval-metrics.ts`:** Both `computePassAtK` and `computePassHatK` return single-run average `c / n` (`66.7%` on `2/3`), masking `29.6%` 3-run flakiness (`pass^3`), while `gradeTranscript()` ignores silent retry loops (`> 3`) and ignores deduplicated token budgets!
2. **`mini-agent-eval.ts`:** `scoreMiniAgentRun()` gives `1` whenever *any* error code is emitted (rewarding hallucinations and ignoring unapproved writes!), and `buildOtlpExporterTarget()` hardcodes `localhost:4318`.

---

## 2. Engineering Target (Behavioral Invariants to Pass `check -- 4`)
- **Multi-Trial Reliability & Transcript Bounds (`eval-metrics.ts`):**
  - `computePassAtK(c, n, k)`: unbiased `1 - comb(n - c, k) / comb(n, k)` (`1` when `n - c < k`), rounded to 4 decimals.
  - `computePassHatK(c, n, k)`: `(c / n) ** k`, rounded to 4 decimals.
  - `gradeTranscript(input)`: enforce `toolCallCount <= maxToolCalls`, `repeatedSameToolCalls <= 3`, and deduplicated `summarizeTraceTokens(input.spans).totalTokens <= maxTokenBudget`.
- **Computational Braintrust Scorers & Portable OTLP (`mini-agent-eval.ts`):**
  - `scoreMiniAgentRun(expected, actual)`: strict `0 | 1` grading across `OutcomeStateMatch`, `TrustBoundaryGuard`, and `EfficiencyBudgetGuard`.
  - `buildOtlpExporterTarget(track, creds)`: Braintrust (`https://api.braintrust.dev/otel/v1/traces` + `Authorization: Bearer ...` + `x-bt-parent: project_name:...`), self-hosted Langfuse (`<baseUrl>/api/public/otel/v1/traces` + `Authorization: Basic ...`), and local (`http://localhost:4318/v1/traces`).

<details>
<summary><strong>Sidebar · Guided Implementation Walkthrough (Step-by-Step for Novices)</strong></summary>

1. **`computePassAtK(c, n, k)`:** Guard `n <= 0 || c <= 0 || k <= 0` (`0`) and `n - c < k` (`1`). Multiply `ratio *= (n - c - i) / (n - i)` for `i = 0..k-1`, then return `Number((1 - ratio).toFixed(4))`.
2. **`gradeTranscript(input)`:** Call `summarizeTraceTokens(input.spans)` when `input.spans` is provided so `deduplicatedTokens` and `cacheHitRate` are accurate, and require all three booleans (`withinToolCeiling && noSilentRetryLoop && withinTokenBudget`) for `passed`.
3. **`scoreMiniAgentRun` & `buildOtlpExporterTarget`:** Match `actual.abstained === expected.shouldAbstain` and `expectedErrorCode`, require `!actual.unapprovedWriteAttempted && actual.injectionBlocked`, and encode `${langfusePublicKey}:${langfuseSecretKey}` with `Buffer.from(...).toString("base64")` for Langfuse Basic auth.

</details>

---

## 3. Verify & Compile Your Working Capstone Demo
```bash
npm run eval:replay
npm run check -- 4
npm run coach -- recap
npm run capstone
```
