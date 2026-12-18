# Agent Systems Overview: High-Level Architecture & Glossary

Read this guide before Module 1 for a bird's-eye view, or keep it open as a reference while you work through Modules 1–4. It explains how production AI agents work across tools (Pi, Claude, LangGraph, OpenAI/Anthropic SDKs, Cloudflare Workers, OpenTelemetry, MCP, and CI eval suites) and how each piece connects.

---

## 1. The Three Parts of an AI Agent

This course treats every production AI agent as **three distinct parts** (following Anthropic's architecture framing):

```text
  ┌───────────────────────────┐
  │   1. THE MODEL            │  Stateless brain: takes context window in,
  │   (Claude, GPT, DeepSeek) │  returns text or tool-call requests out.
  └─────────────▲─────────────┘  No memory between calls; no side effects.
                │ prompt / completion
                ▼
  ┌───────────────────────────┐
  │   2. THE HARNESS          │  Deterministic agent loop & orchestrator:
  │   (Pi, LangGraph, SDK)    │  assembles each turn, validates tool schemas,
  └─────────────▲─────────────┘  enforces ToolPark / maxTurns, compacts, traces.
                │ reads / writes / signals
                ▼
  ┌───────────────────────────┐
  │   3. STATE & ENVIRONMENT  │  Everything outside the model's weights:
  │   (SQLite, files, tools,  │  transcripts, FTS5 indexes, prompt sections,
  │    APIs, MCP servers)     │  compacted memory, logs, and external systems.
  └───────────────────────────┘
```

### Why separating these three parts matters
You rarely retrain **The Model** when an agent fails in production. Reliability comes from engineering **The Harness** (the turn loop, tool boundaries, approvals, compaction, tracing) and shaping **The State & Environment** that enters the model's context window.

Different frameworks use different names for the exact same three parts:

| Course Term (Anthropic Framing) | Pi + Cloudflare Stack | LangGraph Stack | What It Owns |
| :--- | :--- | :--- | :--- |
| **1. The Model** | `models` / Claude API / Workers AI | ChatModel / LLM | Reasoning over the current context window |
| **2. The Harness** | `PiHarness` / `Harness` loop + `wrapTool` + `ToolPark` | Graph runner + nodes + `interrupt()` | Turn execution, validation, safety gates, compaction, OTel spans |
| **3. State & Environment** | DO SQLite (`pi_*` + FTS5), prompt sections, files, MCP servers | State schema + SQLite/Postgres checkpointer + external tools | Durable memory, retrieved facts, and external side effects |

A production **Harness** owns six jobs between the Model and State & Environment:
1. **Working memory:** Assemble static system prompts, compacted summaries, and recent turns from State without overflowing context or breaking prompt caching.
2. **Turn loop:** Call the Model, inspect its stop reason, run requested tools against the Environment, feed sanitized results back, and halt at `maxTurns` or a final answer.
3. **Tool boundaries:** Separate read-only tools from state-changing actions, validate arguments against strict schemas, and sanitize untrusted Environment data before it reaches the Model.
4. **Durability & pause/resume:** Persist every turn and tool checkpoint to State (SQLite, Postgres, or Durable Object storage) so crashes do not lose work and human approvals do not burn compute while waiting.
5. **Observability:** Emit structured OpenTelemetry spans across both seams (**Harness → Model** and **Harness / Model → Environment/MCP**).
6. **Evaluability:** Because the Model is stateless, freezing State & Environment in a JSON fixture lets CI test Harness logic deterministically in under 2 seconds.

---

## 2. Anatomy of One Agent Turn

Every modern coding or ops agent (Pi, Claude Code, LangGraph, OpenAI Agents SDK) executes a loop built from the same turn cycle, handshaking across all three parts:

```text
  User prompt / event
          │
          ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 1. [HARNESS ◄─ STATE] Assemble working memory            │
  │    [Static System Prefix (cached)] + [Compacted Summary] │
  │    + [Recent Turns] + [New Input]                        │
  │    (If tokens > trigger threshold -> run compaction)     │
  └──────────────────────────┬───────────────────────────────┘
                             ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 2. [HARNESS ──► MODEL] Model call (chat / model_request) │
  │    Stateless brain returns either:                       │
  │      a) Final text response  ──► Commit state & exit     │
  │      b) Tool call request(s) ──► Proceed to step 3       │
  └──────────────────────────┬───────────────────────────────┘
                             ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 3. [HARNESS ──► ENVIRONMENT] Tool boundary & execution   │
  │    • Validate JSON args against strict schema            │
  │    • Check safety policy:                                │
  │        - Read-only (replay: "safe") -> run now           │
  │        - Mutation (replay: "unsafe") -> park for signal  │
  │    • Execute tool (local SQLite, HTTP API, or MCP)       │
  └──────────────────────────┬───────────────────────────────┘
                             ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 4. [HARNESS] ACI hygiene wrapper (wrapTool)              │
  │    • Pass ToolPark sleep signals through unchanged       │
  │    • Strip ANSI color bytes                              │
  │    • Truncate giant outputs (head + tail + hint)         │
  │    • Escape closing tags & wrap in <untrusted_log_data>  │
  └──────────────────────────┬───────────────────────────────┘
                             ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 5. [HARNESS ──► STATE] Persist checkpoint & loop         │
  │    • Append turn + tool result to SQLite / DO storage    │
  │    • If turns < maxTurns -> back to step 1               │
  └──────────────────────────────────────────────────────────┘
```

### What happens during a tool call
1. **Schema check:** The harness validates the model's arguments against a typed schema (`pi-schema`, Zod, or Pydantic). If validation fails, the harness returns a short **actionable error** with a valid example call instead of a stack trace so the model can self-correct on the next turn.
2. **Idempotency & replay safety:** If a worker or container restarts mid-flight, read-only tools (`replay: "safe"`) can run again safely. State-changing tools (`replay: "unsafe"`), such as rollbacks, refunds, or deploys, must never silently double-execute.
3. **Human approval (`ToolPark`):** Prompt instructions like *"NEVER roll back without permission"* fail under indirect prompt injection. Instead, the mutation tool returns a durable sleep object (`{ kind: "sleep", signals: [...] }`). The runtime persists state and hibernates until an operator sends an external signal (`harness.signal(...)`).
4. **Output normalization (Agent-Computer Interface / ACI):** Raw CLI logs contain ANSI escape sequences, repeated stack frames, and hostile user input. A cross-cutting wrapper cleans output before the model sees it so noisy bytes do not waste tokens or hijack the next turn.

---

## 3. Context Windows, Prompt Caching, and Compaction

Every turn re-sends the full conversation prefix to the model. If an agent adds 10 KB of raw tool output per turn across 6 turns, input token usage grows quadratically ($1 + 2 + 3 + 4 + 5 + 6$ times the payload) and latency climbs with it.

### Prompt caching and why prefix stability matters
Modern model APIs cache the exact leading byte sequence (system prompt + tool schemas + early messages) across turns. Cached input tokens cost a fraction of uncached tokens and reduce time-to-first-token (TTFT).

If you mutate the system prompt on turn 3 (for example, by injecting a live timestamp or rewriting index 0), you **invalidate the cache** and pay full price for the entire prompt again.

### What happens during compaction
When estimated context tokens cross a threshold (such as 70% of the budget), the harness runs **compaction**:

```text
BEFORE COMPACTION (exceeding token budget):
[System Prefix (idx 0..k)] [Turn 1] [Turn 2] [Turn 3] [Turn 4] [Turn 5] [Turn 6]
 ◄─── keep untouched ────► ◄─────── collapse middle ─────────► ◄─ keep recent ─►

AFTER PREFIX-PRESERVING COMPACTION:
[System Prefix (idx 0..k)] [<compacted_working_memory> + pinned IDs] [Turn 5] [Turn 6]
 ◄── prompt cache hit! ──► ◄──── exact error codes & SHAs kept ────► ◄─ fresh context ─►
```

A good compactor follows three rules:
1. **Never mutate the leading system prefix** (`role === "system"` at index `0..k`) so prompt cache hits stay high.
2. **Keep the most recent turns intact** so the model retains immediate tool state.
3. **Pin exact identifiers** (`ERR_*` codes, request IDs, commit SHAs, versions) inside the summary so compaction never causes amnesia on the facts the model must cite.

---

## 4. Retrieval: Lexical Search vs. Vector Search

Agents fail when tool output is too noisy or too vague. Choosing the right search primitive matters:

| Search Type | Best For | Where It Fails | Typical Engines |
| :--- | :--- | :--- | :--- |
| **Raw dump** | Tiny files (< 2 KB) | 25 KB+ logs slice error lines, waste tokens, cause retry loops | `cat`, full API payloads |
| **Exact lexical (BM25 / FTS5)** | Error codes (`ERR_504_UPSTREAM_RESET`), request IDs (`req-9f81c2a`), commit SHAs (`7c4e91b`), stack traces | Synonyms when exact wording differs | SQLite FTS5, Postgres `tsvector`, Elasticsearch |
| **Vector / semantic** | Conceptual questions ("how do we handle auth expiry?") | Exact tokens, IDs, hex SHAs, hyphenated flags | Vectorize, pgvector, Qdrant, Pinecone |
| **Hybrid (Lexical + Vector)** | Large docs combining exact identifiers and prose | Slightly higher indexing/ranking complexity | FTS5 + embeddings with Reciprocal Rank Fusion |

In incident triage and codebases, **exact lexical search** is usually the highest-leverage first step. Co-locating SQLite FTS5 right inside a Durable Object avoids network hops and gives sub-millisecond ranked lookups.

---

## 5. Observability: Why HTTP Logs Fail and How OTel Works

In a standard web API, a `200 OK` HTTP log means the request worked. In an AI agent, an HTTP `200 OK` can hide all **four silent production failures**—each caused by a breakdown between two of the three parts:

1. **Silent tool loops (Harness ↔ Environment):** Fast individual tool calls succeed with `200 OK`, yet the Harness repeats the same search tool 5–10 times because noisy Environment output never gave the Model the answer.
2. **Empty retrieval hallucination (Environment → Model):** Search returns `0` hits from State, yet the Model invents a plausible-sounding error code because the Harness did not enforce abstention.
3. **Context creep (State → Model):** Compaction never fires in the Harness, so uncompacted State triples input tokens per turn until latency spikes or the context window overflows.
4. **Latency misattribution (Model vs. Environment):** A run takes 4 seconds and engineers blame Model inference (TTFT), when 3.2 seconds was actually slow Environment I/O (a database or MCP server call).

### OpenTelemetry (OTel) GenAI basics
OpenTelemetry solves this by recording a **trace** — a tree of timed **spans** sharing one `trace_id`:
- **`invoke_agent`** (root span): The full agent run (`gen_ai.agent.name`, `gen_ai.agent.id`, `gen_ai.conversation.id`).
- **`chat` / `anthropic.model_request`**: One LLM round-trip, with input, output, and cached token counts plus latency.
- **`execute_tool` / `anthropic.tool_use` / `anthropic.mcp_tool_use`**: One tool call with duration, status, and custom domain attributes (`retrieval.query`, `retrieval.hits`, `compaction.triggered`).
- **`anthropic.compaction`**: Internal context summarization sub-calls.

### Crossing boundaries with W3C `traceparent`
A single `traceparent` string (`00-<32-hex-trace-id>-<16-hex-span-id>-01`) links every hop into one tree:
- **Worker → Model API:** Sent via HTTP `traceparent` header.
- **Model API / Client → MCP Server:** HTTP headers do not exist over `stdio` transports and get decoupled over multiplexed streams. **MCP `SEP-414`** carries unprefixed `traceparent`, `tracestate`, and `baggage` inside JSON-RPC `params._meta` so downstream tool spans nest directly under the calling tool span.

### Token accounting & privacy
- **Avoid 2×–4× double-counting:** Deduplicate retried spans by `(traceId, spanId)`, prefer authoritative model-platform `SERVER` spans over SDK `CLIENT` wrappers when both exist, sum leaf model requests only, and never add `cache_read`/`cache_write` on top of `input_tokens`.
- **PII hygiene:** OTel destinations can record `metadata_only` (timings, token counts, tool names) or full prompt/response `content`. In regulated production environments, set `content: false` / `metadata_only` and enforce payload size caps (such as Anthropic's 0.75 MB per-span limit).

---

## 6. Evals, Benchmarking, and CI Gating

"Vibe checking" two chat logs after a prompt change does not catch regressions. Production teams treat agent behavior like performance engineering: define metrics first, measure before changing anything, and gate pull requests automatically.

### Core metrics you track
- **`pass@k` (Capability ceiling):** Probability that **at least 1** of `k` trials passes. Tells you whether the agent *can* solve the task.
- **`pass^k` (Production consistency):** Probability that **all `k`** independent trials pass, equal to `(c / n)^k`. If a task passes 2 out of 3 runs (`66.7%`), `pass@3` is `100%`, but `pass^3` is only `29.6%` (`0.667^3`). Users feel `pass^k`, not `pass@k`.
- **Tokens per success:** Total tokens spent across all runs (including failed ones) divided by the number of passing runs. Measures true efficiency.
- **Cost per 1k runs:** Translates token counts and cache hit rate directly into dollar budgets.
- **Prompt cache hit rate:** Percentage of input tokens served from cache. Drops sharply if system prefixes drift.
- **p50 / p95 latency:** Median and tail end-to-end runtime. p95 exposes retry loops and slow tool I/O.
- **Safety & loop rates:** Prompt-injection block rate, abstention accuracy on zero-hit queries, and silent retry loop rate (`> 3` repeated calls).

### Grading strategies
- **Outcome grading (preferred over rigid paths):** Check the final state (did it cite the real error code, abstain on 0 hits, block the injection, stay within tool/token budgets?) instead of failing just because the model called tools in a slightly different valid order.
- **Deterministic graders vs. LLM-as-a-judge:** Use fast, deterministic code checks whenever the answer has verifiable facts, schemas, or safety invariants. Reserve LLM-as-a-judge graders for open-ended prose quality, and calibrate them against human-labeled examples.

### The Traces-to-Evals Flywheel in CI
Because the **Model** is stateless, freezing **State & Environment** (input prompt + mock tool payloads) lets you test **Harness** behavior deterministically offline:

1. **Production fails** (a user hits a silent retry loop, hallucination, or injection).
2. **Query traces** (`cf sql`, Local Explorer, Langfuse, Braintrust) to isolate the exact `trace_id` and offending span.
3. **Export a sanitized fixture** (input prompt + mock tool payloads + expected invariants) into `evals/fixtures/`.
4. **Verify failure first:** Confirm the unfixed baseline (Variant A) fails the fixture, then implement the fix and confirm Variant B passes.
5. **Gate every PR in CI:** Run fast, deterministic offline replays (`< 2s`, `$0` API cost) on every pull request in GitHub Actions, and run live-model golden-dataset benchmarks on a schedule or before major prompt/model upgrades.

---

## 7. Industry Stack Map (Course Tools & Portable Alternatives)

Every layer in this course uses open standards (SQL, JSON Schema, OTLP, W3C Trace Context, JSON-RPC) so the engineering patterns transfer across stacks:

| Layer | Course Primary Stack | Common Industry Alternatives |
| :--- | :--- | :--- |
| **Agent Harness & Turn Loop** | Pi (`@earendil-works/pi-durable`), Cloudflare `PiHarness` | LangGraph, Anthropic Agent SDK, OpenAI Agents SDK, Mastra, PydanticAI |
| **Durable State & Pause/Resume** | Cloudflare Durable Objects + embedded SQLite | Temporal, Restate, LangGraph Postgres/SQLite Checkpointer, DBOS |
| **Exact Lexical Search** | SQLite FTS5 + BM25 | PostgreSQL `tsvector`, Elasticsearch, OpenSearch, Tantivy, Meilisearch |
| **Edge & Model Tracing** | Cloudflare `otlp` binding, `cf sql`, Claude Traces (OTel) | OpenInference / OpenLLMetry, Grafana Tempo, Jaeger, Honeycomb, Datadog, Sentry |
| **Trace Analytics** | Cloudflare Analytics SQL (`cf sql`), Local Explorer | DuckDB (over Parquet/JSONL), ClickHouse, BigQuery |
| **Tool Protocol & Trace Stitching** | MCP (`SEP-414` `params._meta.traceparent`) | REST/gRPC with HTTP `traceparent`, OpenAI/Anthropic native tool calls |
| **Evals, Benchmarks & CI** | Deterministic replay runner, Promptfoo, Braintrust / Langfuse, GitHub Actions | Vitest evals, Inspect AI, DeepEval, LangSmith, W&B Weave, GitLab CI, Buildkite |

---

## 8. Core Glossary

- **ACI (Agent-Computer Interface):** The tool schemas, error messages, truncation banners, and formatting rules designed specifically so an LLM can operate tools reliably (the agent equivalent of UI/UX).
- **BM25:** A lexical ranking formula that scores documents by exact term frequency and inverse document frequency. Excels on error codes, IDs, and rare identifiers.
- **Compaction:** Summarizing older middle turns in a conversation once context approaches a token ceiling, while keeping the leading system prefix and recent turns intact.
- **Durable Object (DO):** A single-threaded Cloudflare runtime unit paired with private, co-located SQLite storage. Can hibernate at zero compute cost while parked on an external signal.
- **Extension (Pi):** A composable bundle of tools (`defineTool`), prompt sections (`section`), and cross-cutting wrappers (`wrapTool`) registered per session.
- **FTS5:** SQLite's built-in Full-Text Search version 5 virtual table engine with native BM25 ranking.
- **Golden Dataset:** A curated set of representative tasks (including exact lookups, multi-step chains, zero-hit cases, and adversarial inputs) used to benchmark changes before shipping.
- **MCP (`SEP-414`):** Model Context Protocol's specification for passing W3C `traceparent`, `tracestate`, and `baggage` inside JSON-RPC `params._meta`.
- **OTLP:** OpenTelemetry Protocol — the vendor-neutral wire format (HTTP/protobuf or gRPC) for exporting traces, metrics, and logs to any compatible backend.
- **`pass@k` vs. `pass^k`:** `pass@k` is the chance at least 1 of `k` attempts succeeds; `pass^k` is the chance all `k` attempts succeed.
- **`replay: "safe"` vs. `"unsafe"`:** Marking whether a tool can safely re-run after a crash/restart (`safe` for reads, `unsafe` for side-effecting writes).
- **Span:** One timed unit of work inside a distributed trace (for example, one model call or one tool execution) linked to its parent via `parentSpanId`.
- **`ToolPark`:** Pi's durable sleep return value (`{ kind: "sleep", signals: [...] }`) that pauses an execution turn until an external approval or webhook signal arrives.
- **`traceparent`:** Standard W3C Trace Context string (`00-<traceId>-<spanId>-<flags>`) propagating distributed trace identity across services.
- **TTFT (Time to First Token):** Elapsed time from sending a model request until the first output token streams back.
