# Evaluation Rubric

Score each criterion **Met**, **Partial**, or **Missing** with one line of evidence (file path, command output, diff, or trace ID).

Run `npm run check -- <1-4>` for automated verification and `npm run progress` to inspect saved stage status. This rubric evaluates both **high-level systems understanding** (how the architecture works across the industry) and **low-level execution** (seeing the failure, writing the fix, tinkering with edge cases, verifying metrics).

---

## Stage 0: Setup Prerequisite
- **Met:** Dependencies installed (`npm install`), local setup completed (`npm run init` saves `.course/profile.json` and runs `doctor` with `0 FAIL` across `node-runtime`, `node-sqlite-fts5`, `course-packages`, `wrangler-otlp`).
- **Evidence:** `npm run init` / `npm run doctor` summary line + `.course/profile.json`.

## Module 1: Safe Harness Architecture and Eval-First Design
- **High-level understanding:**
  - Can explain the 3-part agent model (**The Model** as stateless brain, **The Harness** as deterministic turn loop & safety boundary, and **State & Environment** as memory, files, tools, and context) and how one turn handshakes across all three.
  - Can explain why hard safety rules belong in code (`ToolPark`, `replay: "unsafe"`, escaped fences) rather than ALL-CAPS prompt text, and how this maps to LangGraph or Temporal.
  - Can explain `pass@3` vs. `pass^3` with concrete numbers (e.g., 2/3 passing = `100%` `pass@3` vs. `29.6%` `pass^3`) and why outcome grading beats rigid path assertions.
- **Low-level journey:**
  1. Recorded the unoptimized baseline (`npm run eval:baseline`) and saw `npm run check -- 1` fail before editing code.
  2. Implemented `stripAnsi`, `wrapUntrustedData`, `normalizeToolOutput`, and `formatActionableToolError` in `modules/01-safe-harness/harness-guardrails.ts`.
  3. Verified `ToolPark` sleep/wake round-trip (`"kind" in result` untouched in `wrapTool`), escaped `</untrusted_log_data>` fences, and `replay: "unsafe"` on mutations.
- **Met:** `npm run check -- 1` passes; closing delimiter tags are neutralized before fencing; approval is enforced via a durable signal rather than prompt text; learner can explain the turn loop and `pass^3`.
- **Not met if:** Tool code is stuffed into one giant prompt, evals are skipped until after fixing, or untrusted log text is left unfenced.

## Module 2: Stateful Execution, Exact Search, and Edge Tracing
- **High-level understanding:**
  - Can explain why Durable Objects hibernate at `$0` compute while parked on human approval.
  - Can explain when exact lexical BM25/FTS5 search beats both raw log dumps and pure vector search.
  - Can explain why naive context truncation causes quadratic token growth or breaks prompt caching, and how prefix-preserving compaction keeps `role === "system"` untouched while pinning `ERR_*` codes and commit SHAs.
  - Can name all 4 silent failures HTTP `200 OK` logs miss (silent tool loops, empty retrieval hallucination, context creep, latency attribution TTFT vs. tool I/O) and how OTel GenAI spans (`invoke_agent`, `chat`, `execute_tool`) expose them.
- **Low-level journey:**
  1. Observed FTS5 fail on hyphenated IDs or truncate root-cause lines in 25 KB ANSI dumps (`npm run check -- 2`).
  2. Implemented `sanitizeFtsQuery` and `extractBestMatchingExcerpt` in `modules/02-state-search-tracing/lexical-retrieval.ts` with zero `node:*` imports.
  3. Verified top-level `"otlp": { "binding": "OTLP" }` in `wrangler.jsonc` (no deprecated `observability.agents`) and reviewed Local Explorer / `cf sql` diagnostic queries.
  4. Ran `npm run eval:bench` and compared Variant A vs. Variant B across 60 trials (`pass^3`, tokens/success, cache hit rate, p95 latency).
- **Met:** `npm run check -- 2` passes; FTS5 returns intact root-cause lines; learner can trace a retry loop, context creep, or zero-hit failure to a specific span or SQL query.
- **Not met if:** Tracing is enabled but never queried, raw snippets cut error codes mid-line, or user text is passed to FTS5 unsanitized.

## Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context
- **High-level understanding:**
  - Can trace one W3C `traceparent` from edge Worker → Anthropic SDK `CLIENT` span → `claude-platform` `SERVER` spans → downstream MCP tool server.
  - Can explain why MCP uses `SEP-414` (`params._meta.traceparent`) instead of HTTP headers alone, and when to use `metadata_only` / `content: false` for PII hygiene.
  - Can explain all four causes of 2×–4× token inflation in naive OTel dashboards (`CLIENT` + `SERVER` overlap, parent wrapper rollups, at-least-once retry duplicates, and adding `cache_read` on top of `input_tokens`).
- **Low-level journey:**
  1. Observed the naive token-counting bug (`6,375` vs. `1,345`) via `npm run check -- 3` and the Module 3 waterfall in `npm run ui`.
  2. Implemented all four deduplication rules in `modules/03-tracing-token-math/token-dedup.ts`.
  3. Inspected `src/mcp/runbook-server.ts` and `src/claude-client/traced-runner.ts` (`params._meta.traceparent` extraction, `undici` duplicate-header guard).
- **Met:** `npm run check -- 3` passes; token totals deduplicate `(traceId, spanId)`, ignore SDK `CLIENT` spans when `claude-platform` `SERVER` spans exist, and never add cache tokens on top of `input_tokens`.
- **Not met if:** Every span is summed naively, or prompt content is logged in production without a privacy decision.

## Module 4: Production Traces to Automated CI Regression Tests
- **High-level understanding:**
  - Can explain the Traces-to-Evals Flywheel (production failure → trace query → sanitized fixture → red/green verification → PR gate in CI).
  - Can explain why CI splits into Tier 1 (fast `< 2s`, `$0` deterministic offline replays on every PR) and Tier 2 (live-model multi-trial golden benchmarks on schedule/releases).
  - Can explain when to use deterministic code graders vs. LLM-as-a-judge, and why standard OTLP allows switching between Braintrust, Langfuse, or Grafana Tempo without changing instrumentation.
- **Low-level journey:**
  1. Observed `tests/evals-cli.test.ts` fail before implementing `eval-metrics.ts`.
  2. Implemented `computePassAtK`, `computePassHatK`, and `gradeTranscript` in `modules/04-traces-to-ci/eval-metrics.ts`.
  3. Replayed all three captured failure fixtures (`npm run eval:replay`) and confirmed Variant A fails each while Variant B passes all three.
  4. Reviewed `.github/workflows/eval-gate.yml` and OTLP configuration for Braintrust or self-hosted Langfuse.
- **Met:** `npm run eval:replay` and `npm run check -- 4` pass; metrics report both `pass^k` and tokens per success; learner can explain how a production trace becomes a CI gate.
- **Not met if:** Only `pass@k` is reported, fixtures pass on both variants, or headline numbers have no reproduction command.

## Capstone: Verification, Case Study, and Technical Walkthrough
- **Journey:**
  1. Passed the full verification gate (`npm run typecheck && npm test && npm run eval:replay && npm run check`).
  2. Compared `modules/` against the reference branch (`git diff solution -- modules/`).
  3. Generated personal artifacts in `showcase/` via `npm run broadcast` from real metrics.
  4. Explained how **The Model**, **The Harness**, and **State & Environment** interact across one turn, plus walked through one failure end to end (**symptom → span → fix → regression test**) without notes.
- **Met:** All Module 1–4 criteria are Met, `npm run progress` shows 100%, and `showcase/` reflects the learner's own run.
