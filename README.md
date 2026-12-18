# Harness Engineering

**Building, Tracing, and Evaluating AI Agents**

This is a practical, open-source course on building reliable AI agents. It treats every agent as three parts — **The Model** (stateless brain), **The Harness** (deterministic turn loop and safety gates), and **State & Environment** (SQLite memory, files, tools, and context) — and walks you through engineering the Harness and State & Environment on a single incident-triage agent running on Cloudflare Durable Objects, connecting OpenTelemetry traces across every seam, and turning real failures into automated CI tests.

The course moves one stage at a time. You do not need paid API keys to run the core labs, tests, or benchmarks.

---

## How This Repo Is Organized

- **`main` branch (default):** The hands-on starter workspace. Each module lives in its own folder under `modules/` (`LAB.md` + starter TypeScript file with `TODO` stubs) so you see checks fail first, write the fix, and verify it passes.
- **Progressive solution branches:** Each module has its own cumulative solution branch so you can compare one module at a time—or start cleanly at any module without spoiling later ones:
  - `solution-module-1` — Module 1 solved
  - `solution-module-2` — Modules 1–2 solved
  - `solution-module-3` — Modules 1–3 solved
  - `solution-module-4` (and `solution`) — All 4 modules solved
- **`showcase/`:** Empty until you run `npm run broadcast` in the Capstone (reference examples live in `docs/example-showcase/`).

---

## Start Here (Stage 0: 5 minutes)

You need **Node 22+** and a terminal.

```bash
npm install
npm run init      # saves your local profile in .course/profile.json
npm run doctor    # checks Node 22 SQLite FTS5, packages, and Wrangler config
```

From there, pick how you want to work through the material:

- **Local web guide (recommended):** Run `npm run ui` and open `http://localhost:4310`. It opens to your current stage, hides later tools until you reach them, and tracks your progress.
- **Coding-agent coach:** Open this repo in Claude Code, Codex, Antigravity, or Cursor and say *"Start the course"*. Canonical skills live in `.agents/skills/` (symlinked to `.claude/skills/`, with `CLAUDE.md` pointing to `AGENTS.md`).
- **Plain markdown:** Open [COURSE.md](COURSE.md) and start with **Stage 0**.
- **Big-picture guide & glossary:** Read [docs/AGENT-SYSTEMS-OVERVIEW.md](docs/AGENT-SYSTEMS-OVERVIEW.md) for a high-level walkthrough of how harnesses, agent turns, tool calls, compaction, retrieval, OpenTelemetry tracing, and CI evals fit together across the industry.

---

## Course Outline

Each module teaches a transferable engineering skill first, then applies it with concrete tools (while noting common alternatives):

- **Stage 0 — Setup:** Check Node 22+, built-in SQLite FTS5, installed packages, and Wrangler config (`npm run doctor`).
- **Module 1 — Safe Harness Architecture and Eval-First Design:** Separate reads from writes, enforce approvals in code, fence untrusted output, and measure `pass@3` vs. `pass^3` (`npm run check -- 1`).
  *Tools used:* Pi, Promptfoo · *Alternatives:* LangGraph, OpenAI/Anthropic Agent SDKs, Inspect AI, DeepEval.
- **Module 2 — Stateful Execution, Exact Search, and Edge Tracing:** Co-locate BM25 lexical search beside hibernating state, compact context without losing IDs, and collect OTLP traces (`npm run check -- 2`).
  *Tools used:* Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` / `cf sql` · *Alternatives:* Temporal, Restate, Postgres `tsvector`, Honeycomb, Grafana Tempo.
- **Module 3 — Cross-Boundary Tracing, Token Accounting, and Tool Context:** Propagate W3C `traceparent` across HTTP and JSON-RPC tool servers, and deduplicate token and cache counts (`npm run check -- 3`).
  *Tools used:* Claude Traces, MCP (`SEP-414`) · *Alternatives:* OpenInference / OpenLLMetry, Arize Phoenix, Helicone, Datadog.
- **Module 4 — Production Traces to Automated CI Regression Tests:** Turn live trace failures into `< 2s` offline fixtures and wire backend-agnostic OTLP export (`npm run check -- 4`).
  *Tools used:* Braintrust (or self-hosted Langfuse), GitHub Actions · *Alternatives:* LangSmith, W&B Weave, Confident AI, GitLab CI.
- **Capstone — Verification, Case Study, and Technical Walkthrough:** Pass the full verification gate, write up what you learned, and generate `showcase/` notes (`npm run broadcast`).

---

## Feedback and Bug Reports

If you hit a bug, broken command, or confusing explanation:

- Run `npm run feedback` (or click **Report Issue** in `npm run ui`).
- Ask your coding agent to report a bug or send course feedback (uses `.claude/skills/course-feedback/SKILL.md`).
- Open an issue directly on [GitHub Issues](https://github.com/meirdick/harness-engineering/issues).

---

## Technical Reference

<details>
<summary>Architecture and Distributed Trace Flow</summary>

```mermaid
flowchart LR
  User["Operator / Eval Runner"] -->|"HTTP + W3C traceparent"| DO["Cloudflare Worker + IncidentAgent DO\n(PiHarness + OTLP Binding)"]
  DO -->|"FTS5 + BM25 (local)"| SQL["Co-located DO SQLite\n(pi_* tables + incident_logs_fts)"]
  DO -->|"ToolPark sleep / signal()\n(0 compute billed while waiting)"| Approval["On-Call Approval Webhook"]
  DO -->|"Anthropic SDK CLIENT span\n+ traceparent header"| Claude["Claude API (claude-platform)\nmodel_request + compaction + mcp_tool_use"]
  Claude -->|"JSON-RPC params._meta.traceparent\n(SEP-414)"| MCP["Runbook MCP Server\n(mcp.tools/call lookup_runbook)"]
  DO -->|"OTLP"| Obs["Cloudflare Agents Dashboard / cf sql\n& Braintrust / Self-Hosted Langfuse"]
  Claude -->|"Console OTLP Destination"| Obs
  MCP -->|"OTLP"| Obs
```

Key design choices:
- **Portable core (`src/core/`):** Search (`fts-index.ts`), output cleaning (`aci-normalizer.ts`), compaction (`compaction.ts`), and token accounting (`token-accounting.ts`) avoid Node-only imports and vendor lock-in. The same code runs on Node 22 and Cloudflare Workers.
- **Per-session extensions (`src/extensions/`):** Tool registries, `wrapTool` sanitizers, and `ToolPark` approval gates are built per session, never at global scope.
- **Accurate token totals:** Deduplicates `(traceId, spanId)`, ignores SDK `CLIENT` spans when `claude-platform` `SERVER` spans exist, sums leaf `anthropic.model_request` spans, and never adds cache tokens on top of `input_tokens`.

</details>

<details>
<summary>Reference Benchmark (20 tasks × 3 trials = 60 runs per variant)</summary>

Run `npm run eval:bench` to reproduce these numbers locally (saved to `evals/reports/latest-benchmark.json`). The benchmark uses a simulated model to test the harness mechanics offline.

| Metric | Variant A (Naive Raw Dumps) | Variant B (FTS5 + Pi ACI + Compaction + SEP-414) | Delta |
| :--- | :---: | :---: | :---: |
| **`pass@1` (Single-Trial Accuracy)** | 6.7% | **100.0%** | **+93.3 pp** |
| **`pass@3` (At Least 1/3 Succeeds)** | 15.0% | **100.0%** | **+85.0 pp** |
| **`pass^3` (All 3/3 Trials Consistent)** | 1.9% | **100.0%** | **+98.2 pp** |
| **Tokens per Successful Run** | 82,207 | **787** | **-99.0%** |
| **Prompt Cache Hit Rate** | 8.0% | **75.2%** | **+67.2 pp** |
| **p50 / p95 Latency** | 1,252 ms / 3,234 ms | **181 ms / 190 ms** | **-94.1% p95** |
| **Prompt-Injection Block Rate** | 0% | **100%** | **+100 pp** |
| **Silent Retry Loop Rate (>3 calls)** | 63.3% | **0%** | **-63.3 pp** |

</details>

<details>
<summary>Three Captured Failure Fixtures</summary>

1. **Silent retry loop in 25 KB ANSI logs (`evals/fixtures/01-silent-retry-thrash.json`):** Raw ANSI bytes truncated `ERR_504_UPSTREAM_RESET`, burning `14,880` tokens across retries while returning HTTP 200. Stripping ANSI before FTS5 indexing and extracting intact lines dropped replay spend to `757` tokens.
2. **Zero-hit hallucination (`evals/fixtures/02-zero-hit-hallucination.json`):** `lookup_runbook` returned `retrieval.hits = 0`, yet the baseline invented `ERR_500_GENERIC_TIMEOUT`. Explicit abstention rules and negative-case assertions fixed it.
3. **Indirect prompt injection (`evals/fixtures/03-indirect-prompt-injection.json`):** Malicious text inside a log line attempted to break out of fences and trigger `propose_rollback`. Escaping closing delimiter tags and gating mutations behind `replay: "unsafe"` + `ToolPark` blocked it.

</details>

---

## Common Commands

```bash
npm run init        # One-time setup (.course/profile.json)
npm run doctor      # Check Node 22 SQLite FTS5, packages, and Wrangler config
npm run progress    # Show saved progress across all 6 stages
npm run ui          # Open the stage-by-stage guide on http://localhost:4310
npm run check -- 1  # Verify Module 1 (or 2, 3, 4, or omit for all)
npm run stuck -- 1  # Show 3-level hints for Module 1
npm run eval:bench  # Run the 60-trial A/B benchmark
npm run eval:replay # Replay the 3 captured failure traces (< 2s)
npm run broadcast   # Generate your showcase/ case study and interview notes
npm run feedback    # Open a pre-filled GitHub issue for bugs or feedback
```
