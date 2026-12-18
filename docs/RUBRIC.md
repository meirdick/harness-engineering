# Evaluation Rubric

Score each criterion **Met / Partial / Missing** with one line of evidence (file path, command output, or trace id).
Automated gate: `node bin/agent-course.mjs check <module>`. The rubric adds the judgment the gate can't.

## Module 1: Pi harness + eval-first
- Met: tools are Pi extensions (`defineTool`, `wrapTool`), mutations are `replay: "unsafe"` and parked via `ToolPark`; baseline pass rate recorded *before* optimization; untrusted log text is fenced and tag-breakout escaped.
- Anti-patterns: one giant prompt with inline tool code; evals written after the fix; approval handled by a prompt instruction instead of a signal.

## Module 2: Cloudflare tracing + FTS5
- Met: `otlp` binding in `wrangler.jsonc`; FTS5/BM25 retrieval returns the root-cause line intact; a retry loop or zero-hit hallucination is explained by a specific span/query.
- Anti-patterns: tracing enabled but never queried; raw snippets cut mid-line; user text passed to FTS5 unsanitized.

## Module 3: Claude traces + MCP
- Met: token totals deduplicate `(traceId, spanId)`, ignore SDK CLIENT spans when `claude-platform` spans exist, and never add cache tokens on top of input tokens; MCP spans nest under the tool-use span via `_meta.traceparent`.
- Anti-patterns: summing every span; logging prompt content in production without a decision.

## Module 4: Traces-to-evals capstone
- Met: a real failing trace became a fixture that fails on Variant A and passes on B; CI gate runs the replay; Braintrust or Langfuse wired; metrics include `pass^k` and tokens/success, not only pass rate.
- Anti-patterns: only `pass@k`; fixtures that pass on both variants; headline numbers with no reproduction command.

## Interview-ready
All Module 4 criteria Met, `showcase/` generated from real metrics, and the learner can explain one failure end to end (symptom → span → fix → regression test) without notes.
