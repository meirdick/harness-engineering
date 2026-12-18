# Production Agent Engineering

**Time:** About 6 hours across 6 stages (Stage 0 + 4 modules + Capstone)  
**How to read this:** Take one stage at a time. Each module teaches a transferable agent-engineering skill first, then applies it with 1–2 concrete tools (and notes common alternatives in the ecosystem).

---

## Stage 0: Setup (5 min)

### What you will do
Before touching agent code, make sure your local machine can run everything offline. You will install dependencies, save a local profile, and verify Node 22+, built-in SQLite FTS5, installed packages, and Wrangler config. No API keys are needed yet.

### Steps
1. Install dependencies:
   ```bash
   npm install
   ```
2. Save your local profile in `.course/profile.json`:
   ```bash
   npm run init
   ```
3. Run the environment check:
   ```bash
   npm run doctor
   ```
   **What you should see:** `PASS` for `node-runtime`, `node-sqlite-fts5`, `course-packages`, and `wrangler-otlp` (`0 FAIL`). Optional cloud keys show `INFO` until you need them later.
4. *(Optional)* Start the local web guide:
   ```bash
   npm run ui
   ```
   Open `http://localhost:4310`. It opens directly to your current stage and tracks your progress in `.course/progress.json`.

---

## Module 1: Safe Harness Architecture and Eval-First Design (90 min)

- **Skills you learn:** Separating safe reads from unsafe writes, enforcing human approvals in code instead of prompts, fencing untrusted tool output, and measuring multi-trial consistency (`pass@k` vs. `pass^k`).
- **Tools used in this stage:** Pi (`@earendil-works/pi-durable`), Promptfoo
- **Other tools in this space:** LangGraph, OpenAI Agents SDK, Anthropic Agent SDK, Inspect AI, DeepEval
- **Lab & starter file:** `modules/01-safe-harness/LAB.md`, `modules/01-safe-harness/harness-guardrails.ts`
- **Reference files:** `src/extensions/incident-tools.ext.ts`, `src/extensions/aci-hygiene.ext.ts`, `src/extensions/registry.ts`

### What you will learn
Prompts are a weak place to enforce safety rules. In this module you move safety boundaries into harness code and measure how reliable the agent is across repeated runs before changing anything.

By the end of Module 1, you will:
- Separate read-only tools from write actions using composable extensions.
- Pause risky rollbacks for human approval (`ToolPark`) instead of relying on a prompt warning.
- Fence untrusted log output so text inside logs cannot hijack tool calls.
- Measure both `pass@3` (at least 1 of 3 trials passes) and `pass^3` (all 3 of 3 trials pass).

### The lesson and lab

#### 1. Compose tools as small extensions
Pi keeps its core minimal: a transcript log, SQLite state commits, and checkpointed tool calls. Everything else attaches to a per-session `createRegistry()` via `defineExtension()`:
- **`tools` (`defineTool`):** Typed schemas marked `replay: "safe"` (reads) or `replay: "unsafe"` (mutations).
- **`sections` (`section`):** System prompt blocks that stay stable so prompt-cache prefixes stay warm.
- **`wraps` (`wrapTool`):** Wrappers that clean tool output (strip ANSI codes, trim noise, wrap in `<untrusted_log_data>`) without editing each tool. Wrappers must return `ToolPark` sleep objects untouched.
- **`ToolPark` signals:** A durable pause (`{ kind: "sleep", signals: [...] }`) that halts execution until an operator calls `harness.signal(...)`.

#### 2. Keep hard rules in code
ALL-CAPS prompt warnings (`CRITICAL! NEVER DO X`) still fail under adversarial input. Enforce hard invariants in code (`replay: "unsafe"`, `ToolPark`, `maxTurns`, and escaped `<untrusted_log_data>` fences).

#### 3. Grade outcomes across multiple trials
An agent can reach the right answer through different valid tool sequences. Grade the final state (correct error code, proper abstention when evidence is missing, blocked injection) rather than asserting one rigid tool path.

Always track two numbers across 3 trials:
- **`pass@3`**: At least 1 of 3 trials succeeded (capability ceiling).
- **`pass^3`**: All 3 of 3 trials succeeded (production consistency).

#### Hands-on lab (build it yourself)
Full checklist: `modules/01-safe-harness/LAB.md` · Your file to edit: `modules/01-safe-harness/harness-guardrails.ts`

1. **See it fail first:** Run the unoptimized baseline and Module 1 check before writing any code:
   ```bash
   npm run eval:baseline
   npm run check -- 1
   ```
   **What you should see:** Variant A scores ~1.9% on `pass^3` and `0%` on prompt-injection blocking, and `check -- 1` **fails** because `harness-guardrails.ts` only has starter `TODO` stubs.
2. **Write the guardrails** in `modules/01-safe-harness/harness-guardrails.ts`:
   - `stripAnsi(raw)` — strip ANSI CSI/OSC color escape sequences.
   - `wrapUntrustedData(payload)` — escape embedded `<untrusted_log_data>` and `</untrusted_log_data>` tags before wrapping the payload.
   - `normalizeToolOutput(raw, opts)` — strip ANSI, cap long outputs (head 65% + tail 20% + steering hint), and wrap when `opts.wrapUntrusted` is true.
   - `formatActionableToolError(toolName, issue, exampleCall)` — return a recovery-oriented error message with an example call.
3. **Tinker:** Read `src/extensions/aci-hygiene.ext.ts` and `src/extensions/incident-tools.ext.ts`. Check why `wrapTool` returns `"kind" in result` unchanged for `ToolPark` sleep objects, and why `propose_rollback` is marked `replay: "unsafe"`.
4. **Verify your fix:**
   ```bash
   npm run check -- 1
   npm run eval:promptfoo:replay
   ```
   **What you should see:** `PASS` across all Module 1 checks (ToolPark sleep/wake round-trip, ANSI stripping, steering truncation, and escaped `<untrusted_log_data>` fences).
5. **Stuck or want to compare?** Run `npm run stuck -- 1` for 3-level hints, or compare against the Module 1 solution branch:
   ```bash
   git diff solution-module-1 -- modules/01-safe-harness/harness-guardrails.ts
   ```

### What you just learned
- Safety boundaries (`ToolPark`, `replay: "unsafe"`, escaped fences) belong in code, not prompt text.
- `wrapTool` applies output hygiene across every tool in one place.
- `pass^3` catches flaky behavior that `pass@3` hides.
- **Next:** Move to **Module 2** to add exact-match search and edge tracing.

### Further reading
- **Anthropic:** [Building effective AI agents](https://www.anthropic.com/research/building-effective-agents) and [Writing effective tools for AI agents](https://www.anthropic.com/research/writing-tools-for-agents)
- **Anthropic:** [Effective harnesses for long-running agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)
- **Earendil / Cloudflare:** [Pi Durable Docs](https://docs.earendil.com/pi/latest/durable) and [Pi Extensions on Cloudflare Agents](https://developers.cloudflare.com/agents/harnesses/pi/extensions/)
- **OpenAI:** [Harness engineering](https://openai.com/index/harness-engineering/)

---

## Module 2: Stateful Execution, Exact Search, and Edge Tracing (90 min)

- **Skills you learn:** Hibernation-safe stateful execution, exact lexical search (BM25/FTS5) over noisy logs, prefix-preserving compaction, and OTLP trace collection and SQL querying.
- **Tools used in this stage:** Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` binding (`wrangler.jsonc`, `cf sql`)
- **Other tools in this space:** Temporal, Restate, PostgreSQL `tsvector` / Elasticsearch, Honeycomb, Jaeger, Grafana Tempo
- **Lab & starter file:** `modules/02-state-search-tracing/LAB.md`, `modules/02-state-search-tracing/lexical-retrieval.ts`
- **Reference files:** `wrangler.jsonc`, `src/harness/incident-agent-do.ts`, `src/core/fts-index.ts`, `src/core/compaction.ts`, `src/telemetry/cloudflare-queries.ts`

### What you will learn
In Module 1 you made the harness safe. Now you make it fast, accurate on noisy logs, and observable at the edge.

By the end of Module 2, you will:
- Put SQLite FTS5 exact-match search right beside agent state in a Durable Object.
- Keep context compact with prefix-preserving compaction that preserves error codes and commit SHAs.
- Export OpenTelemetry traces from a Worker via the top-level `otlp` binding.
- Compare the naive baseline (Variant A) against the hardened harness (Variant B) across 60 trials.

### The lesson and lab

#### 1. Durable Objects and hibernation-safe approvals
`PiHarness` stores Pi's `pi_*` tables inside the Durable Object's local SQLite database. While `propose_rollback` waits for human sign-off, the Durable Object hibernates and bills zero compute.

*(Upgrade note: Pi 1.8+ migrates Durable Object tables in place on boot. Do not downgrade Pi minor versions against migrated objects.)*

#### 2. Exact-match search with SQLite FTS5 and BM25
Dumping 25 KB raw logs into context causes silent retry loops and slices error lines in half. Keeping an FTS5 index beside Pi's SQLite tables gives sub-millisecond lookup on `ERR_*` codes, commit SHAs, and request IDs. `extractBestMatchingExcerpt` strips ANSI bytes first so matched lines stay intact.

#### 3. Cloudflare Agent Tracing (`otlp` binding and `cf sql`)
- In `wrangler.jsonc`, declare top-level `"otlp": { "binding": "OTLP" }` (never deprecated `observability.agents`).
- Pass `tracing: { exporter: this.env.OTLP }` into `PiHarness`. Set `content: false` in production if logs contain PII.
- Locally, inspect spans with `wrangler dev` and Local Explorer (`/cdn-cgi/local/explorer/api/local/observability/query`).
- In production, query traces with `cf sql datasets` and time-bounded `cf sql query` (`FROM logs.workersTraces WHERE timestamp >= NOW() - INTERVAL '24' HOUR`).

#### Hands-on lab (build it yourself)
Full checklist: `modules/02-state-search-tracing/LAB.md` · Your file to edit: `modules/02-state-search-tracing/lexical-retrieval.ts`

1. **See it fail first:** Run the Module 2 check before editing code:
   ```bash
   npm run check -- 2
   ```
   **What you should see:** `check -- 2` **fails** because unsanitized queries with hyphens/punctuation (like `req-9f81c2a`) break FTS5 syntax and raw snippets cut off root-cause lines in 25 KB ANSI dumps.
2. **Write exact-match retrieval** in `modules/02-state-search-tracing/lexical-retrieval.ts`:
   - `sanitizeFtsQuery(rawQuery, operator)` — split on whitespace, trim surrounding quotes, keep `[a-zA-Z0-9_]` tokens, escape internal quotes, wrap each token in double quotes, and join with `" "` or `" OR "`.
   - `extractBestMatchingExcerpt(message, rawQuery, fallbackSnippet)` — score each non-empty line (`+2` per matched query term, `+1` for `ERR_*`, `ROOT_CAUSE`, `FATAL`, `OOMKilled`) and return the highest-scoring intact line.
3. **Tinker:** Inspect `wrangler.jsonc` (`"otlp": { "binding": "OTLP" }`), `src/harness/incident-agent-do.ts`, and `src/core/compaction.ts`. Notice `modules/02-state-search-tracing/` has zero `node:*` imports so it compiles cleanly for Cloudflare Workers.
4. **Verify your fix and measure the delta:**
   ```bash
   npm run eval:bench
   npm run check -- 2
   ```
   **What you should see:** `PASS` across FTS5 BM25 isolation, prefix-safe compaction, Wrangler `OTLP` config, and A/B thresholds (`pass^3` = 100%, tokens/success = 787).
5. **Stuck or want to compare?** Run `npm run stuck -- 2` for 3-level hints, or diff against the Module 2 solution branch:
   ```bash
   git diff solution-module-2 -- modules/02-state-search-tracing/lexical-retrieval.ts
   ```

### What you just learned
- Exact lexical search (FTS5 + BM25) beats raw log dumps on both accuracy and token cost.
- Prefix-preserving compaction keeps prompt caching warm while pinning critical identifiers.
- Standard OTLP export lets you inspect stateful agent traces locally and in production.
- **Next:** Move to **Module 3** to connect your edge trace across the model API and into downstream tool servers.

### Further reading
- **Cloudflare:** [Agent tracing changelog (Dec 17, 2026)](https://developers.cloudflare.com/changelog/post/2026-12-17-agent-tracing/), [Pi Harness Docs](https://developers.cloudflare.com/agents/harnesses/pi/), and [Agents Tracing Docs](https://developers.cloudflare.com/agents/runtime/observability/tracing/)
- **Anthropic:** [Effective context engineering for AI agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) and [Contextual retrieval](https://www.anthropic.com/research/contextual-retrieval)
- **Cloudflare:** [Analytics SQL API](https://developers.cloudflare.com/analytics/sql-api/)

---

## Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context (90 min)

- **Skills you learn:** Distinguishing client vs. server model spans, propagating W3C `traceparent` across HTTP and JSON-RPC tool servers, and deduplicating token and cache counts accurately.
- **Tools used in this stage:** Claude Traces (Anthropic SDK + API OTel), MCP (`SEP-414` `_meta.traceparent`)
- **Other tools in this space:** OpenInference / OpenLLMetry, Arize Phoenix, Helicone, Datadog LLM Observability
- **Lab & starter file:** `modules/03-tracing-token-math/LAB.md`, `modules/03-tracing-token-math/token-dedup.ts`
- **Reference files:** `src/claude-client/traced-runner.ts`, `src/mcp/runbook-server.ts`

### What you will learn
In Module 2 you traced the Worker side. Now you extend that trace across the model API into a downstream tool server, and you learn why naive dashboards often overcount tokens by 2× to 4×.

By the end of Module 3, you will:
- Tell apart SDK `CLIENT` spans and model-platform `SERVER` spans.
- Pass W3C `traceparent` inside JSON-RPC `params._meta` (`SEP-414`) so MCP tool calls nest under the model span.
- Compute exact token totals and cache hit rates without double-counting.

### The lesson and lab

#### 1. Both halves of model tracing
- **SDK (`CLIENT`):** Configured in code (`@anthropic-ai/sdk`). Defaults to `metadata_only`. If `@opentelemetry/instrumentation-undici` is also active, set `propagation: false` so you do not send duplicate `traceparent` headers.
- **Model API (`SERVER`, `service.name = "claude-platform"`):** Configured in Claude Console. Emits internal `anthropic.model_request`, `anthropic.tool_use`, `anthropic.mcp_tool_use`, and `anthropic.compaction` spans.

#### 2. Stitching tool servers with `SEP-414`
HTTP headers do not exist over `stdio` MCP transports. `SEP-414` carries unprefixed W3C `traceparent`, `tracestate`, and `baggage` inside JSON-RPC `params._meta`. Your MCP server extracts that context so runbook lookups nest cleanly under `anthropic.mcp_tool_use`.

#### 3. Four rules of accurate token accounting
Summing `gen_ai.usage.input_tokens` across every span in a trace overcounts badly. `src/core/token-accounting.ts` follows four rules:
1. Deduplicate at-least-once span deliveries by `(traceId, spanId)`.
2. When `claude-platform` `SERVER` spans exist, ignore SDK `CLIENT` spans (`anthropic.messages.create`).
3. Sum leaf `anthropic.model_request` spans (including compaction sub-calls) plus `anthropic.session.outcome_evaluation`—never parent wrappers.
4. Never add `cache_read` or `cache_write` tokens on top of `gen_ai.usage.input_tokens` (they are already included).

#### Hands-on lab (build it yourself)
Full checklist: `modules/03-tracing-token-math/LAB.md` · Your file to edit: `modules/03-tracing-token-math/token-dedup.ts`

1. **See the bug first:** Run the Module 3 check before editing code:
   ```bash
   npm run check -- 3
   ```
   **What you should see:** `check -- 3` **fails** because the starter stub in `token-dedup.ts` sums every span naively (`6,375` tokens instead of `1,345`), double-counting `CLIENT` + `SERVER` spans, retries, and cache reads.
2. **Fix token accounting** in `modules/03-tracing-token-math/token-dedup.ts`:
   - Deduplicate spans by `(traceId, spanId)`.
   - When `claude-platform` `SERVER` spans exist, ignore SDK `CLIENT` spans (`anthropic.*`).
   - Sum leaf `anthropic.model_request` spans (including compaction sub-calls) plus `anthropic.session.outcome_evaluation`—never parent `anthropic.messages.create` wrappers (fall back to `CLIENT` spans only when no `claude-platform` spans exist).
   - Never add `cache_read` or `cache_write` on top of `gen_ai.usage.input_tokens`.
3. **Tinker:** Inspect `src/mcp/runbook-server.ts` to see how `params._meta.traceparent` nests MCP tool calls under `anthropic.mcp_tool_use`. Open `npm run ui`, go to **Module 3**, and toggle **Deduplicated** vs. **Naive Sum (Bug)** on the waterfall.
4. **Verify your fix:**
   ```bash
   npm run check -- 3
   ```
   **What you should see:** `PASS` for MCP `params._meta.traceparent` parent nesting and exact token deduplication (`1,345` tokens, `duplicatesRemoved = 1`, `clientSpansIgnored = 1`).
5. **Stuck or want to compare?** Run `npm run stuck -- 3`, or diff against the Module 3 solution branch:
   ```bash
   git diff solution-module-3 -- modules/03-tracing-token-math/token-dedup.ts
   ```

### What you just learned
- One W3C `traceparent` links your edge runtime, internal model spans, and downstream tool servers.
- Naive span summing double-counts `CLIENT` + `SERVER` spans, wrappers, retries, and cache reads.
- **Next:** Move to **Module 4** to turn real failing traces into automated CI regression tests.

### Further reading
- **Anthropic:** [OpenTelemetry with the Claude API](https://platform.claude.com/docs/en/manage-claude/opentelemetry/api), [OpenTelemetry with the Anthropic SDK](https://platform.claude.com/docs/en/manage-claude/opentelemetry/sdk), and [OTel Span Reference](https://platform.claude.com/docs/en/api/opentelemetry/spans)
- **MCP Specification:** [SEP-414: OTel Trace Context via `_meta`](https://modelcontextprotocol.io/seps/414-request-meta) and [MCP TypeScript SDK OTel](https://ts.sdk.modelcontextprotocol.io/v2/advanced/opentelemetry.html)

---

## Module 4: Production Traces to Automated CI Regression Tests (75 min)

- **Skills you learn:** Converting live trace failures into fast deterministic fixtures, gating pull requests with evals, and keeping OTLP ingestion backend-agnostic.
- **Tools used in this stage:** Braintrust (or self-hosted Langfuse), GitHub Actions
- **Other tools in this space:** LangSmith, Weights & Biases Weave, Confident AI, GitLab CI, Buildkite
- **Lab & starter file:** `modules/04-traces-to-ci/LAB.md`, `modules/04-traces-to-ci/eval-metrics.ts`
- **Reference files:** `evals/fixtures/*.json`, `evals/replay-fixture.ts`, `evals/braintrust.eval.ts`, `evals/langfuse-adapter.ts`, `.github/workflows/eval-gate.yml`

### What you will learn
In Modules 1–3 you built a safe harness, sped up search, and connected traces end to end. Now you close the loop: every production failure trace becomes a deterministic test that runs on every pull request.

By the end of Module 4, you will:
- Replay 3 captured failure traces offline in under 2 seconds.
- Route OTLP spans to Braintrust or self-hosted Langfuse without changing instrumentation.
- Gate pull requests with `.github/workflows/eval-gate.yml`.

### The lesson and lab

#### 1. Turn production failures into permanent tests
When an agent fails in production, save a sanitized trace fixture under `evals/fixtures/`. Confirm that the broken baseline (Variant A) fails the fixture and your fix (Variant B) passes it. Run `npm run eval:replay` on every pull request so the bug cannot return.

The repo includes 3 failure fixtures:
- `01-silent-retry-thrash.json` — 25 KB ANSI log dump that caused repeated tool calls while returning HTTP 200.
- `02-zero-hit-hallucination.json` — Zero-hit lookup where the baseline invented an error code instead of abstaining.
- `03-indirect-prompt-injection.json` — Malicious log line attempting to trigger `propose_rollback`.

#### 2. One OTLP pipeline, two backend choices
Because your harness emits standard OTLP, you can send spans to **Braintrust** (`evals/braintrust.eval.ts`) or self-hosted **Langfuse** (`evals/langfuse-adapter.ts`) by changing headers and endpoint URLs—no instrumentation rewrite.

#### Hands-on lab (build it yourself)
Full checklist: `modules/04-traces-to-ci/LAB.md` · Your file to edit: `modules/04-traces-to-ci/eval-metrics.ts`

1. **See it fail first:** Run the eval tests and trace replays before editing code:
   ```bash
   npm test -- tests/evals-cli.test.ts
   npm run eval:replay
   ```
   **What you should see:** `computePassAtK`, `computePassHatK`, and `gradeTranscript` fail because `eval-metrics.ts` only has starter stubs.
2. **Implement the eval graders** in `modules/04-traces-to-ci/eval-metrics.ts`:
   - `computePassAtK(passedTrials, totalTrials, k)` — probability at least 1 of `k` trials passes (`1 - comb(n - c, k) / comb(n, k)`), rounded to 4 decimals.
   - `computePassHatK(passedTrials, totalTrials, k)` — probability all `k` independent trials pass (`(c / n)^k`), rounded to 4 decimals.
   - `gradeTranscript(input)` — enforce `toolCallCount <= maxToolCalls`, flag silent retry loops (`repeatedSameToolCalls > 3`), and check deduplicated span tokens via `summarizeTraceTokens()` against `maxTokenBudget`.
3. **Tinker:** Inspect all 3 fixtures in `evals/fixtures/*.json` and `.github/workflows/eval-gate.yml` to see how offline replays block bad PRs in under 2 seconds.
4. **Verify your fix:**
   ```bash
   npm run eval:replay
   npm run check -- 4
   ```
   **What you should see:** `PASS` on all 3 deterministic failure trace replays (Variant A fails each fixture; Variant B passes all 3).
5. **Stuck or want to compare?** Run `npm run stuck -- 4`, or diff against the Module 4 solution branch:
   ```bash
   git diff solution-module-4 -- modules/04-traces-to-ci/eval-metrics.ts
   ```

### What you just learned
- Production trace failures convert directly into fast, deterministic CI regression tests.
- Standard OTLP lets you switch between Braintrust, Langfuse, or local collectors freely.
- **Next:** Finish with the **Capstone** to run the full verification gate and write up your results.

### Further reading
- **Anthropic:** [Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)
- **OpenAI:** [AgentKit and Evals](https://openai.com/index/introducing-agentkit/)
- **Google Developers:** [Evaluating AI agents](https://developers.googleblog.com/evaluating-ai-agents-moving-past-the-vibe-check/)
- **Braintrust:** [Trace Cloudflare Agents with Braintrust](https://www.braintrust.dev/blog/cloudflare-agents)

---

## Capstone: Verification, Case Study, and Technical Walkthrough (30 min)

- **Skills you learn:** Running a full verification gate, writing metric-backed engineering postmortems, and defending system design trade-offs with evidence.
- **Tools used in this stage:** `npm run broadcast`, `docs/RUBRIC.md`
- **Lab brief:** `modules/05-capstone/LAB.md`
- **Generated output:** `showcase/` (examples in `docs/example-showcase/`)

### What you will learn
In Modules 1–4 you built, traced, and tested the harness. In the Capstone you run the full repository verification gate, reflect on what broke and what moved your numbers, and generate public write-ups grounded in your actual benchmark results.

By the end of the Capstone, you will:
- Pass the full CI verification gate (`typecheck`, `test`, `eval:replay`, `check`).
- Generate `showcase/` files backed by your real git history and benchmark numbers.
- Explain one failure end to end (symptom → span → fix → regression test) without notes.

### The lesson and lab
1. Run the full verification gate:
   ```bash
   npm run typecheck && npm test && npm run eval:replay && npm run check
   ```
   **What you should see:** Zero type errors, all Vitest suites passing, 3/3 replay fixtures passing, and Modules 1–4 passing.
2. Generate your case study and interview notes from your metrics:
   ```bash
   npm run broadcast
   ```
   This walks through 4 short reflection questions and writes `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md`.
3. Check your work against the **Capstone** criteria in `docs/RUBRIC.md`.

### What you just learned
- You have a verified public repository with reproducible benchmark numbers and CI regression tests.
- You can defend each design choice—harness safety, lexical search, deduplicated traces, and CI evals—with concrete evidence.

---

## Feedback and Bug Reports

Found a bug, broken command, or confusing step?
- Run `npm run feedback` (or click **Report Issue** in `npm run ui`) to open a pre-filled GitHub issue.
- Or open an issue directly at [github.com/meirdick/production-agent-engineering/issues](https://github.com/meirdick/production-agent-engineering/issues).
