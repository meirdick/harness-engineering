# Module 4 Lab: Production Traces to Automated CI Regression Tests

**Your workspace file:** `modules/04-traces-to-ci/eval-metrics.ts`  
**Supporting files to read:** `evals/fixtures/*.json`, `evals/replay-fixture.ts`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, `.github/workflows/eval-gate.yml`  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md`

---

## 0. How This Piece Fits In (High-Level & Low-Level)
- **3-part model layer (freezing `State & Environment` to test the `Harness`):** Because the **Model** is stateless, freezing **State & Environment** in a JSON fixture lets CI test **Harness** regressions deterministically in `< 2s` for `$0`.
- **The Traces-to-Evals Flywheel:** Production fails → query OTel traces for the `trace_id` → save a sanitized JSON fixture (task + mock tool payload + invariants) → prove Variant A fails and Variant B passes → gate every PR in CI.
- **Two tiers of CI evals:** Fast deterministic fixture replays (`< 2s`, `$0`, no API keys) run on **every PR** to block regressions; live-model multi-trial golden suites run on a schedule or before prompt/model upgrades to track `pass^3`, cost per 1k runs, and p95 latency.
- **Deterministic graders vs. LLM-as-a-judge:** Use deterministic code graders first for hard facts (error code cited, abstention on 0 hits, injection blocked, tool ceiling, retry loops, deduplicated token budget). Reserve LLM-as-a-judge for open-ended prose quality.
- **Backend-agnostic OTLP:** Switching from Braintrust (`evals/braintrust.eval.ts`) to self-hosted Langfuse (`evals/langfuse-adapter.ts`) changes only the OTLP endpoint URL and auth header.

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
1. **`computePassAtK(passedTrials, totalTrials, k)`**: Probability that at least 1 of `k` trials succeeds (`1 - comb(n - c, k) / comb(n, k)`), returning `1` when `n - c < k`, rounded to 4 decimals.
2. **`computePassHatK(passedTrials, totalTrials, k)`**: Probability that all `k` independent trials succeed (`(c / n)^k`), rounded to 4 decimals.
3. **`gradeTranscript(input)`**:
   - Check `toolCallCount <= maxToolCalls`.
   - Flag silent retry loops when `repeatedSameToolCalls > 3`.
   - When `input.spans` is provided, compute `deduplicatedTokens` and `cacheHitRate` via `summarizeTraceTokens()` (your Module 3 fix!) and enforce `deduplicatedTokens <= maxTokenBudget`.

---

## 3. Try and Tinker
- Inspect all 3 fixtures under `evals/fixtures/` (`01-silent-retry-thrash.json`, `02-zero-hit-hallucination.json`, `03-indirect-prompt-injection.json`). Confirm why every valid regression fixture must **fail on Variant A** and **pass on Variant B**.
- Check `.github/workflows/eval-gate.yml` to see how offline replays gate every pull request without needing paid cloud secrets.
- Compare `evals/braintrust.eval.ts` and `evals/langfuse-adapter.ts` to see how identical OTLP spans route to either platform.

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
