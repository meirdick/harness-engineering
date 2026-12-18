# Evaluation Rubric

Score each criterion **Met**, **Partial**, or **Missing** with one line of evidence (file path, command output, diff, or trace ID).

Run `npm run check -- <1-4>` for automated verification and `npm run progress` to inspect saved stage status. This rubric tracks the full learning journey—observing the failure, writing the fix, tinkering with edge cases, verifying metrics, and explaining the design.

---

## Stage 0: Setup
- **Met:** Dependencies installed (`npm install`), local profile saved (`npm run init`), and `npm run doctor` exits with `0 FAIL` (`node-runtime`, `node-sqlite-fts5`, `course-packages`, `wrangler-otlp`).
- **Evidence:** `npm run doctor` summary line + `.course/profile.json`.

## Module 1: Safe Harness Architecture and Eval-First Design
- **Journey:**
  1. Recorded the unoptimized baseline (`npm run eval:baseline`) and saw `npm run check -- 1` fail before editing code.
  2. Implemented `stripAnsi`, `wrapUntrustedData`, `normalizeToolOutput`, and `formatActionableToolError` in `modules/01-safe-harness/harness-guardrails.ts`.
  3. Verified `ToolPark` sleep/wake round-trip, escaped `</untrusted_log_data>` fences, and `replay: "unsafe"` on mutations.
  4. Explained the difference between `pass@3` and `pass^3` on a flaky agent.
- **Met:** `npm run check -- 1` passes; closing delimiter tags are neutralized before fencing; approval is enforced via a signal rather than prompt text.
- **Not met if:** Tool code is stuffed into one giant prompt, evals are skipped until after fixing, or untrusted log text is left unfenced.

## Module 2: Stateful Execution, Exact Search, and Edge Tracing
- **Journey:**
  1. Observed FTS5 fail on hyphenated IDs or truncate root-cause lines in 25 KB ANSI dumps (`npm run check -- 2`).
  2. Implemented `sanitizeFtsQuery` and `extractBestMatchingExcerpt` in `modules/02-state-search-tracing/lexical-retrieval.ts`.
  3. Verified top-level `"otlp": { "binding": "OTLP" }` in `wrangler.jsonc` (no deprecated `observability.agents`).
  4. Ran `npm run eval:bench` and compared Variant A vs. Variant B across 60 trials.
- **Met:** `npm run check -- 2` passes; FTS5 returns intact root-cause lines; learner can trace a retry loop or zero-hit failure to a specific span or query.
- **Not met if:** Tracing is enabled but never queried, raw snippets cut error codes mid-line, or user text is passed to FTS5 unsanitized.

## Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context
- **Journey:**
  1. Observed the naive token-counting bug (`6,375` vs. `1,345`) via `npm run check -- 3` and the Module 3 waterfall in `npm run ui`.
  2. Implemented all four deduplication rules in `modules/03-tracing-token-math/token-dedup.ts`.
  3. Inspected `src/mcp/runbook-server.ts` to trace how `params._meta.traceparent` (`SEP-414`) nests MCP spans under `anthropic.mcp_tool_use`.
- **Met:** `npm run check -- 3` passes; token totals deduplicate `(traceId, spanId)`, ignore SDK `CLIENT` spans when `claude-platform` `SERVER` spans exist, and never add cache tokens on top of `input_tokens`.
- **Not met if:** Every span is summed naively, or prompt content is logged in production without a privacy decision.

## Module 4: Production Traces to Automated CI Regression Tests
- **Journey:**
  1. Observed `tests/evals-cli.test.ts` fail before implementing `eval-metrics.ts`.
  2. Implemented `computePassAtK`, `computePassHatK`, and `gradeTranscript` in `modules/04-traces-to-ci/eval-metrics.ts`.
  3. Replayed all three captured failure fixtures (`npm run eval:replay`) and confirmed Variant A fails each while Variant B passes all three.
  4. Reviewed `.github/workflows/eval-gate.yml` and OTLP configuration for Braintrust or self-hosted Langfuse.
- **Met:** `npm run eval:replay` and `npm run check -- 4` pass; metrics report both `pass^k` and tokens per success.
- **Not met if:** Only `pass@k` is reported, fixtures pass on both variants, or headline numbers have no reproduction command.

## Capstone: Verification, Case Study, and Technical Walkthrough
- **Journey:**
  1. Passed the full verification gate (`npm run typecheck && npm test && npm run eval:replay && npm run check`).
  2. Compared `modules/` against the reference branch (`git diff solution -- modules/`).
  3. Generated personal artifacts in `showcase/` via `npm run broadcast` from real metrics.
  4. Explained one failure end to end (**symptom → span → fix → regression test**) without notes.
- **Met:** All Module 1–4 criteria are Met, `npm run progress` shows 100%, and `showcase/` reflects the learner's own run.
