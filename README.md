# Production Agent Engineering

This is a practical, open-source course on building reliable AI agents. You work on a single incident-triage agent running on Cloudflare Durable Objects, add exact-match log search, connect OpenTelemetry traces across every service boundary, and turn real failures into automated CI tests.

The course moves one stage at a time. You do not need paid API keys to run the core labs, tests, or benchmarks.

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
- **Coding-agent coach:** Open this repo in Claude Code, Codex, or Antigravity and say *"Start the course"*. The coach skill in `.claude/skills/agent-course-coach/SKILL.md` walks you through one stage at a time.
- **Plain markdown:** Open [COURSE.md](COURSE.md) and start with **Stage 0**.

---

## Course Outline

The course has six stages: a short setup check, four build modules, and a final Capstone.

- **Stage 0 — Setup** (`Node 22+`, `npm run doctor`): Check your runtime, built-in SQLite FTS5, installed packages, and Wrangler config.
- **Module 1 — Safe Harness and Evals First** (`Pi`, `Promptfoo`): Separate read tools from write tools, pause rollbacks for human approval (`ToolPark`), fence untrusted log text, and measure multi-trial reliability (`npm run check -- 1`).
- **Module 2 — Search and Cloudflare Traces** (`Durable Objects`, `SQLite FTS5`, `OTLP`): Add exact-match lexical search beside agent state, turn on the `otlp` binding, and run a 60-trial A/B benchmark (`npm run check -- 2`).
- **Module 3 — Claude Traces and MCP Stitching** (`Claude Traces`, `MCP SEP-414`): Carry one W3C `traceparent` from your Worker through the Claude API into an MCP server, and fix double-counted token totals (`npm run check -- 3`).
- **Module 4 — Traces to Evals in CI** (`Braintrust` or `Langfuse`, `GitHub Actions`): Replay three captured failure traces offline in under two seconds and wire OTLP export (`npm run check -- 4`).
- **Capstone — Ship and Showcase** (`npm run broadcast`): Pass the full verification gate, write up what you learned, and generate a case study and interview notes in `showcase/`.

---

## Feedback and Bug Reports

If you hit a bug, broken command, or confusing explanation:

- Run `npm run feedback` (or click **Report Issue** in `npm run ui`).
- Ask your coding agent to report a bug or send course feedback (uses `.claude/skills/course-feedback/SKILL.md`).
- Open an issue directly on [GitHub Issues](https://github.com/meirdick/production-agent-engineering/issues).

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
npm run ui          # Open the stage-by-stage guide on http://localhost:4310
npm run check -- 1  # Verify Module 1 (or 2, 3, 4, or omit for all)
npm run stuck -- 1  # Show 3-level hints for Module 1
npm run eval:bench  # Run the 60-trial A/B benchmark
npm run eval:replay # Replay the 3 captured failure traces (< 2s)
npm run broadcast   # Generate showcase/ case study and interview notes
npm run feedback    # Open a pre-filled GitHub issue for bugs or feedback
```
