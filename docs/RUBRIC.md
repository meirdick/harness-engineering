# Evaluation Rubric

Score each criterion **Met**, **Partial**, or **Missing** with one line of evidence (file path, command output, diff, or trace ID).

Run `npm run check -- <1-4>` for automated verification and `npm run progress` to inspect saved stage status. This rubric evaluates both **conceptual mastery** (how harness engineering works across stacks) and **hands-on execution** (seeing the failure, writing the fix, tinkering with edge cases, verifying metrics).

---

## Stage 0: Setup Prerequisite
- **Met:** Dependencies installed (`npm install`), local setup completed (`npm run init` saves `.course/profile.json` and runs `doctor` with `0 FAIL` across `node-runtime`, `node-sqlite-fts5`, `course-packages`, `wrangler-otlp`).
- **Evidence:** `npm run init` / `npm run doctor` summary line + `.course/profile.json`.

## Module 1: Action Surface, Trust Boundaries, and Your First Traced Pi Mini-Agent
- **Conceptual understanding:**
  - Can explain `Agent = Model + Harness` and how the Harness splits into the **State Bucket** (Context Injection, Control & Orchestration, Persistence & Identity) and **Environment Bucket** (Action Surface, Trust Boundaries & Governance, Observe/Verify/Evolve).
  - Can classify controls using **Guides (feedforward) vs. Sensors (feedback)** and **Computational vs. Inferential**, and explain why hard safety invariants (`ToolPark`, `replay: "unsafe"`, escaped fences) belong in computational code rather than ALL-CAPS prompts.
  - Can explain `pass@3` vs. `pass^3` with concrete numbers (2/3 passing = `100%` `pass@3` vs. `29.6%` `pass^3`) and why outcome grading beats rigid path assertions.
- **Hands-on journey:**
  1. Recorded the unoptimized baseline (`npm run eval:baseline`) and saw `npm run check -- 1` fail before editing code.
  2. Implemented `stripAnsi`, `wrapUntrustedData`, `normalizeToolOutput`, and `formatActionableToolError` in `modules/01-safe-harness/harness-guardrails.ts`.
  3. Built `buildMiniAgentRegistry()` in `modules/01-safe-harness/mini-agent.ts` (`defineTool`, `replay: "unsafe"` `ToolPark`, `wrapTool` passing `"kind" in result` unchanged) and verified live `piTracing` spans.
- **Met:** `npm run check -- 1` passes all 4 checks (`aci-normalizer-boundary`, `pi-extension-composition`, `pi-toolpark-signal-roundtrip`, `pi-mini-agent-build`); learner can explain the 2-bucket/6-pillar model, Guides vs. Sensors, and `pass^3`.
- **Not met if:** Tool code is stuffed into one giant prompt, evals are skipped until after fixing, or untrusted log text is left unfenced.

## Module 2: State Substrate — Context Injection, Compaction, Persistence, and Edge Tracing
- **Conceptual understanding:**
  - Can explain why Durable Objects hibernate at `$0` compute while parked on human approval.
  - Can explain when exact lexical BM25/FTS5 search beats both raw log dumps and pure vector search.
  - Can explain why naive context growth causes quadratic token bills and context rot, how prefix-preserving compaction protects prompt caching while pinning `ERR_*` codes and commit SHAs, and when multi-hour agents prefer clean context resets with structured handoff artifacts (`feature_list.json`, `init.sh`).
  - Can name all 4 silent failures HTTP `200 OK` logs miss (silent tool loops, empty retrieval hallucination, context creep, latency attribution TTFT vs. tool I/O) and how OTel GenAI spans (`invoke_agent`, `chat`, `execute_tool`) expose them.
- **Hands-on journey:**
  1. Observed FTS5, compaction, and silent-failure checks fail (`npm run check -- 2`).
  2. Implemented `sanitizeFtsQuery` and `extractBestMatchingExcerpt` in `modules/02-state-search-tracing/lexical-retrieval.ts` with zero `node:*` imports.
  3. Implemented `extractPinnedIdentifiers`, `compactWorkingContext`, and `detectSilentFailures` in `modules/02-state-search-tracing/context-compactor.ts` (zero `node:*` imports).
  4. Verified top-level `"otlp": { "binding": "OTLP" }` in `wrangler.jsonc`, reviewed `cf sql` templates, and ran `npm run eval:bench`.
- **Met:** `npm run check -- 2` passes all 5 checks; FTS5 returns intact root-cause lines; compaction preserves prefix index `0` and pins IDs; learner can trace all 4 silent failures.
- **Not met if:** Tracing is enabled but never queried, raw snippets cut error codes mid-line, or user text is passed to FTS5 unsanitized.

## Module 3: Cross-Boundary Tracing, MCP SEP-414, and Token Math
- **Conceptual understanding:**
  - Can trace one W3C `traceparent` from edge Worker → Anthropic SDK `CLIENT` span → `claude-platform` `SERVER` spans → downstream MCP tool server.
  - Can explain why MCP uses `SEP-414` (`params._meta.traceparent`) instead of HTTP headers alone, why `undici` requires `propagation: false`, and when to use `metadata_only` / `content: false` + 750 KB caps for PII & OTLP hygiene.
  - Can explain all four causes of `2×`–`4.7×` token inflation in naive OTel dashboards (`CLIENT` + `SERVER` overlap, parent wrapper rollups, at-least-once retry duplicates, and adding `cache_read` on top of `input_tokens`).
- **Hands-on journey:**
  1. Observed MCP `SEP-414` nesting, SDK privacy policy, and naive token counting fail via `npm run check -- 3` and the Module 3 waterfall in `npm run ui`.
  2. Implemented all four deduplication rules in `modules/03-tracing-token-math/token-dedup.ts`.
  3. Implemented `extractMcpTraceCarrier` and `resolveSdkTracingPolicy` in `modules/03-tracing-token-math/mcp-trace-context.ts`.
- **Met:** `npm run check -- 3` passes all 4 checks; MCP spans nest via `params._meta.traceparent`; token totals deduplicate cleanly; SDK privacy defaults and `undici` guard are enforced.
- **Not met if:** Every span is summed naively, or prompt content is logged in production without a privacy decision.

## Module 4: The Harness Ratchet — Braintrust/Langfuse Evals & CI Gates
- **Conceptual understanding:**
  - Can explain the **Harness Ratchet** (Traces-to-Evals Flywheel: production failure → trace query → sanitized fixture → red/green verification → PR gate in CI).
  - Can explain why CI splits into Tier 1 (`< 2s`, `$0` deterministic offline replays on every PR) and Tier 2 (live-model multi-trial golden benchmarks on schedule/releases—also used to prune obsolete scaffolding when models improve).
  - Can explain computational graders vs. inferential graders (LLM-as-a-judge and Anthropic's separate skeptical Evaluator pattern to counter self-evaluation failure), and why standard OTLP keeps observability backends portable.
- **Hands-on journey:**
  1. Observed `tests/evals-cli.test.ts` and `npm run check -- 4` fail before editing starter files.
  2. Implemented `computePassAtK`, `computePassHatK`, and `gradeTranscript` in `modules/04-traces-to-ci/eval-metrics.ts`.
  3. Implemented `scoreMiniAgentRun` (Braintrust computational scorers) and `buildOtlpExporterTarget` (Braintrust + self-hosted Langfuse OTLP config) in `modules/04-traces-to-ci/mini-agent-eval.ts`.
  4. Replayed all three captured failure fixtures (`npm run eval:replay`) and reviewed `.github/workflows/eval-gate.yml`.
- **Met:** `npm run eval:replay` and `npm run check -- 4` pass all 4 checks; metrics report both `pass^k` and tokens per success; learner can explain how a production trace becomes a CI gate.
- **Not met if:** Only `pass@k` is reported, fixtures pass on both variants, or headline numbers have no reproduction command.

## Capstone: Compile Working Demo, Verify & Defend Architecture
- **Journey:**
  1. Passed the full verification gate (`npm run typecheck && npm test && npm run eval:replay && npm run check`).
  2. Exercised the live assembled agent across scenarios (`npm run demo -- checkout-504`, `--approve no`, `prompt-injection`).
  3. Compared `modules/` against the reference branch (`git diff solution -- modules/`).
  4. Compiled the interactive working Capstone Demo (`showcase/index.html`) + case study in `showcase/` via `npm run capstone` from real execution traces and metrics.
  5. Explained `Agent = Model + Harness` (State + Environment buckets / 6 core pillars), and walked through one failure end to end (**symptom → span → root cause → code fix → CI regression fixture**) without notes.
- **Met:** All Module 1–4 criteria are Met, `npm run progress` shows 100%, and `showcase/index.html` + `showcase/CASE-STUDY.md` reflect the learner's own run.
