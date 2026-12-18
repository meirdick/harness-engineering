# Module 4 Lab: Production Traces to Automated CI Regression Tests

**Your workspace file:** `modules/04-traces-to-ci/eval-metrics.ts`  
**Supporting files to read:** `evals/fixtures/*.json`, `evals/replay-fixture.ts`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, `.github/workflows/eval-gate.yml`

---

## 1. Before You Write Code: See What Fails
Run the eval tests and replay fixtures first:

```bash
npm test -- tests/evals-cli.test.ts
npm run eval:replay
```

**Expected before your fix:** `computePassAtK` / `computePassHatK` tests fail because the starter stubs return `0` (or do not separate `pass@k` from `pass^k`), and `gradeTranscript` does not flag silent retry loops or token budget overruns.

---

## 2. What You Build
Open `modules/04-traces-to-ci/eval-metrics.ts` and implement:
1. **`computePassAtK(passedTrials, totalTrials, k)`**: Probability that at least 1 of `k` trials succeeds (`1 - comb(n - c, k) / comb(n, k)`), rounded to 4 decimals.
2. **`computePassHatK(passedTrials, totalTrials, k)`**: Probability that all `k` independent trials succeed (`(c / n)^k`), rounded to 4 decimals.
3. **`gradeTranscript(input)`**:
   - Check `toolCallCount <= maxToolCalls`.
   - Flag silent retry loops when `repeatedSameToolCalls > 3`.
   - When `input.spans` is provided, compute `deduplicatedTokens` and `cacheHitRate` via `summarizeTraceTokens()` and check against `maxTokenBudget`.

---

## 3. Try and Tinker
- Inspect all 3 fixtures under `evals/fixtures/` (`01-silent-retry-thrash.json`, `02-zero-hit-hallucination.json`, `03-indirect-prompt-injection.json`). Notice why each fixture fails on Variant A and passes on Variant B.
- Check `.github/workflows/eval-gate.yml` to see how offline replays gate every pull request without needing paid cloud secrets.

---

## 4. Verify and Compare
```bash
npm run eval:replay
npm run check -- 4
```

**Expected after your fix:** `PASS` on all 3 trace fixtures and `tests/evals-cli.test.ts`.

Stuck? Run `npm run stuck -- 4` or compare against the reference branch:
```bash
git diff solution-module-4 -- modules/04-traces-to-ci/eval-metrics.ts
```
