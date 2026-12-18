# Production AI Agent Engineering: Composable Harnesses (Pi), Cloudflare & Claude Traces, Benchmarking & Evals

**Duration:** 6 hours (4 modules × 90 minutes)  
**Interactive Workbench & DX CLI:** `npm run init`, `npm run doctor`, `npm run check`, `npm run stuck`, `npm run broadcast`, and `npm run ui` (`http://localhost:4310`)  
**Flagship Tools Mastered (1–2 per Module):**
- **Module 1:** **Pi (`@earendil-works/pi-durable` + Extensions)** & **Promptfoo** (Composable Harness Design, ACI Tooling, Matrix Evals & Red-Teaming)
- **Module 2:** **Cloudflare Agent Tracing (`PiHarness`, `otlp` binding, Local Explorer & `cf sql`)** + **Durable Object SQLite FTS5**
- **Module 3:** **Claude Traces (Anthropic SDK + Claude API OTel)** & **Model Context Protocol (`MCP` SEP-414)**
- **Module 4:** **Braintrust (`@braintrust/otel` + `autoevals`)** — *with a first-class self-hosted **Langfuse** open-source track*

---

## Why This Course Exists (The Frontier-Lab Hiring Bar)

Wiring an LLM call to a tool array takes twenty minutes. Engineering loops at frontier labs (Anthropic, OpenAI, Google DeepMind, xAI) and infrastructure companies (Cloudflare, Stripe, Vercel) screen AI Agent Engineers on **systems reliability, empirical rigor, and observability**:

1. **Composable Harness Engineering & ACI Design:** Assembling an agent runtime from orthogonal plugins (`tools`, positional prompt `sections`, `wrapTool` decorators, `ToolPark` approval signals, and deferred `tool_search`)—while *unhobbling* frontier models by stripping rigid step pipelines they no longer need.
2. **Context Hygiene & Hybrid Lexical Retrieval:** Managing working memory as a strict budget using SQLite FTS5/BM25 exact-match search, steering truncation, `<untrusted_log_data>` injection isolation, and prefix-preserving compaction that keeps prompt caching warm.
3. **Full-Stack OpenTelemetry (`Cloudflare Traces` + `Claude Traces` + `MCP`):** Stitching one unbroken W3C `traceparent` waterfall across your edge Durable Object or SDK client -> Anthropic's internal `model_request` & `compaction` spans -> JSON-RPC `params._meta` (SEP-414) into downstream MCP servers, without 2× token double-counting.
4. **Statistical Evals & The Traces-to-CI Flywheel:** Grading **environment outcomes** independently from **transcripts**, measuring reliability across stochastic runs (`pass@k` vs. `pass^k`), running A/B benchmarks in **Promptfoo**, and turning real OTel failures into **Braintrust / Langfuse** CI regression gates.

> **Shelf-Life Architecture (Timeless Core vs. Fast-Moving Adapters):** SDKs and OTel attribute names evolve quarterly; distributed systems invariants do not. All retrieval, normalization, compaction, grading, and token-accounting logic lives in framework-free modules under `src/core/`, mounted into `Pi` and `Cloudflare` via thin adapters with pinned dependency versions.

---

## Course DX & Ergonomics (6 Commands to Mastery)

This repository includes an interactive CLI (`agent-course`) and an Editorial Companion Web UI so you are never stuck guessing whether your environment or workproduct is right:

1. **`npm run init`** — Detects your local toolchain, collects explicit opt-ins (GitHub handle, Braintrust vs. Langfuse vs. local track, and optional Build-in-Public milestone journaling in `.course/journey.json`), and scaffolds `.dev.vars`.
2. **`npm run doctor`** — Runs read-only `PASS`/`FAIL`/`WARN`/`INFO` checks across Node 22+, live `node:sqlite` FTS5/BM25 queries, installed packages, `wrangler.jsonc` Dec 2026 `OTLP` bindings, and optional cloud credentials.
3. **`npm run check`** (or `npm run check -- 1|2|3|4`) — Executes real programmatic workproduct verifiers (Pi `ToolPark` sleep/wake round-trip, FTS5 BM25 + A/B benchmark thresholds, SEP-414 `_meta.traceparent` span nesting + zero-double-count token math, and 3/3 failure trace replays).
4. **`npm run stuck`** (add `-- --reveal`) — Progressive Level 1 (Concept Nudge) -> Level 2 (File/Span Pointer) -> Level 3 (Exact Fix) diagnostics auto-matched to failing checks or pitfalls (`double-tokens`, `undici`, `cf-sql`, `pi-migration`, `fts5`, `tool-park`, `mcp-traceparent`).
5. **`npm run ui`** — Launches the Companion Web UI at `http://localhost:4310` featuring an easy-reading curriculum viewer, interactive stitched OTel Span Waterfall (toggle **Naive 2× Bug** vs. **Deduplicated Math**), live Doctor/Checks runner, A/B Benchmark & Replay lab, and Build-in-Public Studio.
6. **`npm run broadcast`** — Runs a 4-question Socratic reflection interview backed by your real git commits, `.course/progress.json`, and A/B numbers, generating `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md`.

---

## Repository Blueprint

```text
production-agent-engineering/
├── COURSE.md                          # Complete 4-module curriculum & frontier-lab reading lists
├── README.md                          # Hiring-manager showcase: Mermaid trace diagram, scorecard, 3 postmortems
├── AGENTS.md                          # Coding agent harness conventions
├── .github/workflows/eval-gate.yml    # PR gate: typecheck, Vitest, replay fixtures & A/B thresholds
├── promptfooconfig.yaml               # Multi-trial matrix benchmark & indirect prompt-injection red-team
├── promptfooconfig.replay.yaml        # Fast CI regression replay config
├── wrangler.jsonc                     # Durable Object SQLite + Dec 2026 `otlp` binding
├── cloudflare.config.ts               # Equivalent `cf` CLI config
├── src/
│   ├── index.ts                       # Worker entrypoint (/health, /incidents/ask, /incidents/approve)
│   ├── core/                          # TIMELESS CORE (framework-free)
│   │   ├── aci-normalizer.ts          # ANSI stripper, steering truncation & escaped <untrusted_log_data>
│   │   ├── fts-index.ts               # Runtime-agnostic SQLite FTS5 + BM25 lexical log search
│   │   ├── node-sqlite.ts             # Node 22 built-in node:sqlite adapter (isolated from Worker build)
│   │   ├── compaction.ts              # Prefix-preserving working-memory compactor pinning IDs/SHAs
│   │   └── token-accounting.ts        # Deduplicated Claude/OTel span token & cache-hit calculator
│   ├── extensions/                    # PI HARNESS PLUGINS
│   │   ├── incident-tools.ext.ts      # defineExtension: replay-safe tools, deferred metrics, ToolPark gate
│   │   ├── aci-hygiene.ext.ts         # wrapTool decorator: output normalization & untrusted fences
│   │   └── registry.ts                # Composes domain tools + ACI wrapper + Pi tool_search
│   ├── harness/
│   │   └── incident-agent-do.ts       # Cloudflare Durable Object mounting PiHarness + OTLP exporter
│   ├── claude-client/
│   │   └── traced-runner.ts           # Anthropic SDK OTel runner + Braintrust/Langfuse OTLP config
│   ├── mcp/
│   │   └── runbook-server.ts          # MCP server extracting W3C params._meta.traceparent (SEP-414)
│   └── telemetry/
│       ├── conventions.ts             # Centralized GenAI/Anthropic/Course OTel attribute names
│       └── cloudflare-queries.ts      # Validated `cf sql query` & Local Explorer SQL templates
├── evals/
│   ├── golden-dataset.jsonl           # 20 balanced tasks (exact IDs, chains, 25KB ANSI logs, abstention, injection)
│   ├── graders/                       # Outcome-state & transcript graders + pass@k / pass^k math
│   ├── fixtures/                      # 3 sanitized production OTel failure trace snapshots
│   ├── harness-runner.ts              # Isolated multi-trial SQLite + Pi + SEP-414 MCP runner
│   ├── ab-benchmark.ts                # Variant A vs. Variant B multi-trial benchmark
│   ├── replay-fixture.ts              # Offline deterministic trace replay
│   ├── braintrust.eval.ts             # Braintrust Eval + autoevals Factuality (trialCount: 3)
│   └── langfuse-adapter.ts            # Self-hosted open-source Langfuse dataset experiment option
└── cli/                               # `agent-course` DX CLI + Editorial Companion Web UI
```

---

## Module 1: Composing an Agent Harness with `Pi` Extensions & Eval-First Design with `Promptfoo` (90 min)

### Industry & Frontier-Lab Concepts

1. **How a Harness Is Composed (`Pi` Plugin Architecture):**
   `Pi` keeps its core minimal: an immutable transcript log, atomic SQLite commits, and checkpointed generation/tool tasks. Everything else is mounted onto a per-instance `createRegistry()` via `defineExtension()`:
   - **`tools` (`defineTool`):** Typed `@earendil-works/pi-schema` contracts, explicit `replay: "safe"` vs. `"unsafe"` crash-recovery semantics, and separate `output` (for the model) vs. `structuredOutput` (for nested code callers).
   - **`sections` (`section`):** Positional system prompt blocks recorded only when text changes so leading prompt-cache prefixes stay warm.
   - **`wraps` (`wrapTool`):** Cross-cutting decorators (ANSI stripping, steering truncation, escaped `<untrusted_log_data>` boundaries) layered onto existing tools without editing them—always returning `ToolPark` sleeps unchanged!
   - **`signals` & `ToolPark`:** Durable `{ kind: "sleep", signals: [...] }` gates that release compute/memory until an external operator calls `harness.signal(...)`.
   - **Built-in Capability Plugins (`tool-search`, `codemode`, `skills`):** Lazy-loading `deferred: true` tools on demand via `@earendil-works/pi-durable/tool-search`.
2. **"Unhobbling" Frontier Models:** Strip brittle step pipelines and ALL-CAPS prompt boosters (`CRITICAL!`, `MUST!`) that raised per-ticket cost ~11% in Anthropic's Dec 2026 benchmark. Keep hard invariants in code (`replay: "unsafe"`, `ToolPark`, `maxTurns`) and let the model reason freely inside the loop.
3. **Eval-First Design (`pass@k` vs. `pass^k`, Outcomes over Paths):**
   - Grade **environment outcomes** (SQLite/deployment state) instead of rigid tool-call orderings.
   - Include **balanced negative & adversarial cases** (2 abstention tasks where evidence is absent + 2 indirect prompt-injection payloads hidden inside logs).
   - Report both **`pass@3`** (at least 1 of 3 trials succeeds: capability ceiling) and **`pass^3`** (all 3 trials succeed: customer-facing reliability).

### Hands-On Lab & Verification

1. Inspect `src/core/aci-normalizer.ts` and `src/extensions/{incident-tools.ext.ts,aci-hygiene.ext.ts,registry.ts}`.
2. Run `npm run check -- 1` to execute a real `Harness.open(new MemoryStorage(), ...)` `ToolPark` sleep -> `harness.signal()` wake round-trip with `piTracing({ exporter: memoryExporter() })`.
3. Run `npm run eval:promptfoo` (or `npx promptfoo eval -c promptfooconfig.replay.yaml --no-cache`) to execute the matrix benchmark and prompt-injection assertions.

### Further Reading from Frontier Labs

- **Anthropic:** [Building effective AI agents](https://www.anthropic.com/research/building-effective-agents) & [Writing effective tools for AI agents — with agents](https://www.anthropic.com/research/writing-tools-for-agents)
- **Anthropic:** [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/) & [Agent harness design: 3 patterns for harnessing Claude's intelligence](https://claude.com/resources/articles/harnessing-claudes-intelligence)
- **Anthropic:** [Effective harnesses for long-running agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)
- **Earendil / Cloudflare:** [Pi Durable Documentation](https://docs.earendil.com/pi/latest/durable) & [Pi Extensions on Cloudflare Agents](https://developers.cloudflare.com/agents/harnesses/pi/extensions/)
- **OpenAI:** [Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/) & [The next evolution of the Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)
- **xAI (Grok):** [Grok 4: Native RL Tool Use](https://x.ai/news/grok-4) & [Introducing Grok Build](https://x.ai/news/grok-build-cli)

---

## Module 2: Edge Stateful Execution, SQLite FTS5 & `Cloudflare Agent Tracing` (90 min)

### Industry & Frontier-Lab Concepts

1. **Durable Objects + Hibernation-Safe Approvals:** `PiHarness` wires Pi's SQLite tables (`pi_*`) and `onWake` scheduler into Cloudflare Durable Object alarms. While `propose_rollback` sleeps for operator sign-off, zero CPU/memory is billed. *(Upgrade rule: Pi 1.8+ migrates DO tables in-place on boot—never downgrade Pi minor versions against migrated objects.)*
2. **Exact Lexical Retrieval (SQLite FTS5 + BM25):** Co-locating an FTS5 index beside Pi's state gives sub-millisecond exact-match lookup on commit SHAs, `ERR_*` codes, and `req_*` IDs—while `extractBestMatchingExcerpt` prevents noisy 25 KB ANSI stacks from slicing root-cause lines in half.
3. **Cloudflare Dec 2026 `otlp` Agent Tracing & `cf sql`:**
   - Remove deprecated `observability.agents` from `wrangler.jsonc`; declare top-level `"otlp": { "binding": "OTLP" }` and pass `tracing: { exporter: this.env.OTLP }` into `PiHarness` (`content: false` in PII-restricted prod).
   - Inspect traces locally without deploying using `wrangler dev` + Local Explorer (`/cdn-cgi/local/explorer/api/local/observability/query`).
   - Query production analytics via `cf sql datasets` + time-bounded schema-qualified `cf sql query` (`FROM logs.workersTraces WHERE timestamp >= NOW() - INTERVAL '24' HOUR`).

### Hands-On Lab & Verification

1. Inspect `wrangler.jsonc`, `src/harness/incident-agent-do.ts`, `src/core/fts-index.ts`, and `src/telemetry/cloudflare-queries.ts`.
2. Run `npm run eval:bench` and compare Variant A vs. Variant B across 60 trials/variant (`pass@1`, `pass^3`, `tokensPerSuccess`, `avgCacheHitRate`, `p95LatencyMs`, `injectionBlockRate`).
3. Run `npm run check -- 2` to verify FTS5 BM25 isolation, prefix-safe compaction, Wrangler `OTLP` hygiene, and A/B thresholds.

### Further Reading from Frontier Labs

- **Cloudflare:** [Changelog (Dec 17, 2026): Agent tracing — inspect every session, model call, and tool run](https://developers.cloudflare.com/changelog/post/2026-12-17-agent-tracing/), [Pi Harness Docs](https://developers.cloudflare.com/agents/harnesses/pi/), & [Cloudflare Agents Tracing Docs](https://developers.cloudflare.com/agents/runtime/observability/tracing/)
- **Anthropic:** [Effective context engineering for AI agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) & [Contextual retrieval in AI systems](https://www.anthropic.com/research/contextual-retrieval)
- **Google Research:** [Towards a science of scaling agent systems](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/)
- **Cloudflare:** [Analytics SQL API & Datasets](https://developers.cloudflare.com/analytics/sql-api/)

---

## Module 3: Model-Internal OTel — `Claude Traces`, Token Math & `MCP` Stitching (90 min)

### Industry & Frontier-Lab Concepts

1. **Both Halves of Claude Traces:**
   - **Anthropic SDK Tracing (`CLIENT`):** Configured in code (`@anthropic-ai/sdk >= 0.134`), defaults to `metadata_only` (`0.75 MB` content cap), works on Claude API, Bedrock, Vertex, and Foundry. *(Set `propagation: false` if `@opentelemetry/instrumentation-undici` is active to prevent duplicate `traceparent` headers.)*
   - **Claude API Tracing (`SERVER`, `service.name = "claude-platform"`):** Configured in Claude Console (or Admin API on HTTPS `:443` without `/v1/traces`), revealing internal `anthropic.model_request`, `anthropic.tool_use`, `anthropic.mcp_tool_use`, `anthropic.compaction`, and Managed Agents turns.
2. **Cross-Transport MCP Propagation (`SEP-414`):** Extract unprefixed W3C `traceparent`, `tracestate`, and `baggage` from JSON-RPC `params._meta` (`src/mcp/runbook-server.ts`) so DB/API calls inside MCP tools nest beneath `anthropic.mcp_tool_use` across both `stdio` and Streamable HTTP.
3. **The 4 Rules of Claude Token Accounting (`src/core/token-accounting.ts`):**
   1. Deduplicate at-least-once span deliveries by `(traceId, spanId)`.
   2. When `claude-platform` API spans exist, ignore SDK `CLIENT` spans (`anthropic.messages.create`) so requests aren't 2× counted.
   3. Sum leaf `anthropic.model_request` spans (which include compaction calls) plus `anthropic.session.outcome_evaluation`—never double-summing parent wrappers.
   4. Never add `gen_ai.usage.cache_read.input_tokens` or `cache_write` on top of `gen_ai.usage.input_tokens` (already included).

### Hands-On Lab & Verification

1. Inspect `src/claude-client/traced-runner.ts`, `src/mcp/runbook-server.ts`, and `src/core/token-accounting.ts`.
2. Open `npm run ui` and toggle **Deduplicated Accounting** vs. **Naive Sum (2× Bug)** on the interactive trace waterfall.
3. Run `npm run check -- 3` to verify W3C `params._meta.traceparent` nesting and exact token/cache deduplication.

### Further Reading from Frontier Labs & Standards

- **Anthropic:** [Set up OpenTelemetry with the Claude API](https://platform.claude.com/docs/en/manage-claude/opentelemetry/api), [Set up OpenTelemetry with the Anthropic SDK](https://platform.claude.com/docs/en/manage-claude/opentelemetry/sdk), & [OpenTelemetry Span Reference](https://platform.claude.com/docs/en/api/opentelemetry/spans)
- **Anthropic Cookbook:** [Trace Claude API requests and Managed Agents sessions with OpenTelemetry](https://platform.claude.com/cookbook/observability-opentelemetry-tracing)
- **Anthropic:** [How we built our multi-agent research system](https://www.anthropic.com/research/multi-agent-research-system) & [Scaling Managed Agents with stable interfaces](https://www.anthropic.com/research/managed-agents)
- **MCP Specification:** [SEP-414: OpenTelemetry Trace Context Propagation via `_meta`](https://modelcontextprotocol.io/seps/414-request-meta) & [MCP TypeScript SDK OpenTelemetry](https://ts.sdk.modelcontextprotocol.io/v2/advanced/opentelemetry.html)
- **xAI (Grok):** [Grok Code Fast 1](https://x.ai/news/grok-code-fast-1) & [Grok Advanced Tool Usage Docs](https://docs.grok.com/developers/tools/advanced-usage)

---

## Module 4 (Capstone): The Traces-to-Evals CI Flywheel with `Braintrust` (+ Self-Hosted `Langfuse` Option) & Build-in-Public Showcase (90 min)

### Industry & Frontier-Lab Concepts

1. **Dual-Track OTLP Ingestion:** Route Cloudflare + Claude Console + SDK OTel spans either to **Braintrust** (`https://api.braintrust.dev/otel` with `Authorization: Bearer <KEY>` and `x-bt-parent: project_name:incident-triage-agent`, or `braintrustOtlpConfig()` in Node) **or** self-hosted open-source **Langfuse** (`http://localhost:3000/api/public/otel/v1/traces` with Basic auth)—zero instrumentation rewrites.
2. **Traces -> Sanitized Replay Fixtures -> CI Gate:** Capture silent retry loops, zero-hit hallucinations, and indirect prompt injections into `evals/fixtures/*.json`, replay them deterministically in `< 2s` on every PR (`.github/workflows/eval-gate.yml`), and run multi-trial `Braintrust Eval` (`trialCount: 3` + `autoevals` `Factuality`) on `main` / `eval-live` PRs.
3. **Avoid Eval Saturation:** Keep your regression fixtures near 100% pass rate in CI while continuously adding harder multi-turn capability tasks.

### Hands-On Lab & Final Portfolio Broadcast

1. Run `npm run eval:replay` and `npm run check -- 4` to verify all 3 production trace fixtures pass deterministically.
2. Run `npm run broadcast` (or use the **Build-in-Public Studio** tab in `npm run ui`) to reflect on your trace discoveries, benchmark numbers, and toughest debugging puzzles, producing `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md`.

### Further Reading from Frontier Labs

- **Anthropic:** [Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)
- **OpenAI:** [Introducing AgentKit, new Evals, and RFT for agents](https://openai.com/index/introducing-agentkit/) & [How evals drive the next chapter in AI for businesses](https://openai.com/index/evals-drive-next-chapter-of-ai/)
- **Google Developers / Cloud:** [The Anatomy of Harness Engineering](https://developers.googleblog.com/the-anatomy-of-harness-engineering-how-to-evaluate-iterate-and-guard-ai-coding-agents/), [Evaluating AI agents: moving past the vibe check](https://developers.googleblog.com/evaluating-ai-agents-moving-past-the-vibe-check/), & [Architecting Governed, Self-Evolving AI Agents](https://developers.googleblog.com/architecting-governed-self-evolving-ai-agents-on-gemini-agent-platform/)
- **Braintrust & Cloudflare:** [Trace and improve Cloudflare Agents with Braintrust](https://www.braintrust.dev/blog/cloudflare-agents) & [Send OpenTelemetry traces to Braintrust](https://docs.braintrust.dev/integrations/sdk-integrations/opentelemetry/send-traces-and-logs)
