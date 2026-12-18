# Evaluation Rubric

Score each criterion **Met**, **Partial**, or **Missing** with one line of evidence (a file path, command output, or trace ID).

Run `node bin/agent-course.mjs check <1-4>` for the automated checks. This rubric covers the engineering judgment the automated checks cannot measure.

---

## Module 1: Safe Harness Architecture and Eval-First Design
- **Met:** Tools are Pi extensions (`defineTool`, `wrapTool`). Mutations use `replay: "unsafe"` and pause via `ToolPark`. The unoptimized baseline pass rate is recorded before making fixes. Untrusted log text is fenced and closing tags are escaped.
- **Not met if:** Tool code lives inside one giant prompt, evals are added after the fix, or approval is enforced by prompt text instead of a signal.

## Module 2: Stateful Execution, Exact Search, and Edge Tracing
- **Met:** Top-level `otlp` binding is configured in `wrangler.jsonc`. FTS5/BM25 returns the root-cause line intact. A retry loop or zero-hit hallucination is traced to a specific span or query.
- **Not met if:** Tracing is enabled but never queried, raw snippets cut error codes mid-line, or user text is passed to FTS5 unsanitized.

## Module 3: Cross-Boundary Tracing, Token Accounting, and Tool Context
- **Met:** Token totals deduplicate `(traceId, spanId)`, ignore SDK `CLIENT` spans when `claude-platform` spans exist, and never add cache tokens on top of input tokens. MCP spans nest under the tool-use span via `_meta.traceparent`.
- **Not met if:** Every span is summed naively, or prompt content is logged in production without a privacy decision.

## Module 4: Production Traces to Automated CI Regression Tests
- **Met:** Real failing traces became fixtures that fail on Variant A and pass on Variant B. CI runs the replay on every PR. Braintrust or Langfuse is wired. Metrics include `pass^k` and tokens per success, not just pass rate.
- **Not met if:** Only `pass@k` is reported, fixtures pass on both variants, or headline numbers have no reproduction command.

## Capstone: Verification, Case Study, and Technical Walkthrough
All Module 1–4 criteria are **Met**, the full verification gate passes, `showcase/` is generated from real metrics, and the learner can explain one failure end to end (symptom → span → fix → regression test) without notes.
