# Harness Engineering

**Building, Tracing, and Evaluating AI Agents**

> *"Agent = Model + Harness. If you're not the model, you're the harness."* — **Vivek Trivedy**, LangChain ([post](https://x.com/Vtrivedy10/status/2031408954517971368))
>
> *"A decent model with a great harness beats a great model with a bad harness."* — **Addy Osmani**, [*Agent Harness Engineering*](https://www.oreilly.com/radar/agent-harness-engineering/) (O'Reilly Radar)

This is an open-source, **AI-first flight simulator** for engineering reliable AI agents. Books and articles can explain what an agent harness is; this repo gives you a **live working-but-flawed agent on Day 0—paired with your own local AI coding agent (`claude`, `opencode`, `pi`, `codex`, `gemini`, or IDE) as a tutor—that you diagnose, harden, benchmark, and compile into a shareable interactive Capstone Demo (`showcase/index.html`)**.

### Why Learn Here (The AI-First Flight Simulator)
1. **A Runnable Working-but-Flawed Harness on Minute 1 (`npm run demo` & `npm run eval:bench`):** No blank files or boilerplate walls. Clone the repo and the incident-triage agent *already runs*—complete with real-world bugs (`1.9% pass^3`, `0%` prompt-injection block, cache-breaking compaction, orphaned MCP spans, `4.7×` token overcounts). You diagnose the trace, fix the harness layer, and watch your live benchmark scoreboard climb to `100%`.
2. **AI-First Coaching with Your Own Local Agent (`npm run coach`):** During `npm run init`, pick your default local coding agent (`claude`, `opencode`, `pi`, `codex`, `gemini`, or Cursor/Antigravity). Run `npm run coach` anytime (or open the repo in your agent) and it pairs with you stage by stage: *what to read → watch the live bug → what to build toward target SLAs → 3-level hints when stuck → recap what you just learned*.
3. **Distilled Book-Grade Concepts + Dual-Altitude Sidebars:** Concise chapters synthesize O'Reilly Radar, LangChain, Anthropic Labs, and martinfowler.com. Experienced engineers solve straight from trace symptoms and behavioral SLAs; novices open collapsible *Foundations* and *Guided Walkthrough* sidebars whenever they want scaffolding.
4. **A Shareable Working Capstone Demo (`npm run capstone`):** Completing Modules 1–4 compiles a standalone, zero-dependency interactive **`showcase/index.html`** simulator (plus `CASE-STUDY.md` and `INTERVIEW-TALK-TRACK.md`) captured from your own code execution and 120-trial A/B benchmark. `$0` API cost offline.

![Agent = Model + Harness — Two Buckets, Six Pillars](docs/assets/agent-harness-architecture.svg)

---

## How This Repo Is Organized

- **`main` branch (default):** The **working-but-flawed starter harness**. Every module folder under `modules/` runs out of the box with a realistic naive anti-pattern (`LAB.md` + runnable naive TypeScript) so you observe real symptoms first, engineer the fix to pass behavioral & benchmark SLAs, and watch your scoreboard climb.
- **Progressive solution branches:** Each module has its own cumulative solution branch so you can compare one module at a time—or start cleanly at any module without spoiling later ones:
  - `solution-module-1` — Module 1 solved
  - `solution-module-2` — Modules 1–2 solved
  - `solution-module-3` — Modules 1–3 solved
  - `solution-module-4` (and `solution`) — All 4 modules solved
- **`showcase/`:** Compiled when you run `npm run capstone` (or `npm run broadcast`)—producing an interactive standalone **`showcase/index.html`** working demo alongside your metric-backed case study and interview notes.

---

## Prerequisites & Setup (Stage 0 · 2 minutes)

You need **Node 22+** and a terminal. Run setup once before starting Module 1:

```bash
npm install
npm run init      # configures handle + default AI coach CLI (claude/opencode/pi/codex), runs doctor, offers UI
```

From there, pick how you want to work through the material (all modes share `.course/progress.json`):

- **AI-first CLI / IDE coach (recommended):** Run **`npm run coach`** to launch your configured local agent (`claude`, `opencode`, `pi`, `codex`, `gemini`) directly into a stage-aware tutoring session—or open this repo in Cursor / Antigravity / Claude Code and say *"Start the course"*. Use `npm run coach -- stuck` when blocked and `npm run coach -- recap` to review what you learned.
- **Local web workbench (pair with your coach):** Press Enter when `npm run init` asks to launch the UI (or run `npm run ui` anytime) and open `http://localhost:4310`. Includes the **Guided Path**, the **Live Agent Lab**, one-click AI Coach prompt copy buttons, the **Field Guide**, and Progress tracking.
- **Plain markdown:** Open [COURSE.md](COURSE.md) and begin with **Module 1**.
- **Field Guide & glossary:** Read [docs/AGENT-SYSTEMS-OVERVIEW.md](docs/AGENT-SYSTEMS-OVERVIEW.md) for the complete mental model—`Agent = Model + Harness`, the 6 core pillars, Birgitta Böckeler's Guides vs. Sensors control matrix, Anthropic's long-running harness patterns, and the industry stack map.

---

## Course Outline

The course is **4 modules + a Capstone** (after completing the 2-minute Stage 0 setup above). Each module targets specific pillars across the **State Bucket** and **Environment Bucket**, pairing book-grade concepts and collapsible sidebars with hands-on labs that harden the production agent *and* build, trace, and evaluate your own mini-agent:

- **Module 1 — Action Surface, Trust Boundaries & Your First Traced Pi Mini-Agent** *(Environment Bucket: Pillars 4–5)*: Build ACI output guardrails (`harness-guardrails.ts`) and your own live traced Pi mini-agent (`mini-agent.ts`) with `defineTool`, `ToolPark` approvals, and `wrapTool` (`npm run check -- 1`).
  *Platforms:* Pi Durable, Promptfoo · *Alternatives:* LangGraph, Temporal, OpenAI/Anthropic Agent SDKs, Zod/Pydantic, Inspect AI, DeepEval.
- **Module 2 — State Substrate: Context Injection, Compaction, Persistence & Edge Tracing** *(State Bucket: Pillars 1–3 + Edge Observe)*: Build exact BM25/FTS5 retrieval (`lexical-retrieval.ts`), prefix-preserving compaction with pinned IDs, and a 4-silent-failure edge trace detector (`context-compactor.ts`) (`npm run check -- 2`).
  *Platforms:* Cloudflare Durable Objects, SQLite FTS5, Cloudflare `otlp` / `cf sql` · *Alternatives:* Temporal, Restate, Postgres `tsvector`, DuckDB/ClickHouse, Honeycomb, Grafana Tempo.
- **Module 3 — Cross-Boundary Tracing, MCP `SEP-414` & Token Math** *(Environment Bucket: Pillars 5–6a)*: Build MCP `SEP-414` `_meta.traceparent` extraction + `metadata_only`/`undici`/750 KB SDK privacy policy (`mcp-trace-context.ts`) and 4-rule token deduplication (`token-dedup.ts`) (`npm run check -- 3`).
  *Platforms:* Claude Traces, MCP (`SEP-414`), Cloudflare OTLP · *Alternatives:* OpenInference / OpenLLMetry, Arize Phoenix, Helicone, Datadog, Sentry.
- **Module 4 — The Harness Ratchet: Braintrust/Langfuse Evals & CI Gates** *(Environment Bucket: Pillar 6b)*: Implement `pass@k` / `pass^k` + transcript graders (`eval-metrics.ts`) and Braintrust computational scorers + portable Braintrust/Langfuse OTLP export (`mini-agent-eval.ts`) (`npm run check -- 4`).
  *Platforms:* Braintrust (or self-hosted Langfuse), GitHub Actions · *Alternatives:* LangSmith, W&B Weave, Confident AI, GitLab CI, Buildkite.
- **Capstone — Compile Working Demo, Verify & Defend Architecture:** Pass the full verification gate and run `npm run capstone` to compile your interactive **`showcase/index.html`** working demo, case study, and interview talk track from your real code and benchmark deltas.

### Foundational Sources
This curriculum builds on [Addy Osmani's *Agent Harness Engineering*](https://www.oreilly.com/radar/agent-harness-engineering/) (O'Reilly Radar), [Vivek Trivedy's `Agent = Model + Harness`](https://x.com/Vtrivedy10/status/2031408954517971368), [Anthropic Labs' *Harness design for long-running application development*](https://www.anthropic.com/research/harness-design-long-running-apps), and [Birgitta Böckeler's *Harness engineering for coding agent users*](https://martinfowler.com/articles/harness-engineering.html) (martinfowler.com).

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
npm run init        # One-step setup: handle, default AI coach CLI, doctor checks, optional UI
npm run coach       # Launch your default AI agent coach (`coach -- stuck` or `coach -- recap`)
npm run demo        # Run your live working agent (try: npm run demo -- prompt-injection)
npm run ui          # Open Guided Path, Live Agent Lab & Field Guide on http://localhost:4310
npm run next        # Show exact current stage, files to edit, and next command
npm run check -- 1  # Verify Module 1 behavioral & SLA targets (or 2, 3, 4, or omit for all)
npm run stuck -- 1  # Show 3-level hints for Module 1 (or mini-agent, compaction, etc.)
npm run eval:bench  # Run the 120-trial A/B benchmark and watch Variant B climb as you build
npm run eval:replay # Replay the 3 captured failure traces (< 2s)
npm run capstone    # Compile interactive showcase/index.html demo + case study & talk track
npm run feedback    # Open a pre-filled GitHub issue for bugs or feedback
```
