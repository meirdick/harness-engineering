---
name: build-in-public-journey
description: Guides the learner through an authentic, metric-backed Build-in-Public reflection interview using real git history, .course/progress.json, .course/journey.json, and evals/reports/latest-benchmark.json, producing GitHub, X, LinkedIn, and interview artifacts in showcase/.
---

# Build-in-Public Journey Skill

Use this skill whenever the learner finishes a module milestone or completes the course and wants to turn their actual work into authentic public writing or interview prep.

## Grounding Rules (Never Fabricate Metrics)
1. **Inspect Real Receipts First:** Read:
   - `.course/profile.json` (handle, observability track, `journalOptIn`)
   - `.course/progress.json` & `.course/journey.json` (verified module checks & timestamps)
   - `evals/reports/latest-benchmark.json` (measured `pass@1`, `pass^3`, `tokensPerSuccess`, `avgCacheHitRate`, `p95LatencyMs`)
   - `git log -n 10 --oneline` (actual commit progression)
2. **Socratic Interview (4 Questions, 1 Follow-Up Prod Max):**
   Ask the learner:
   - Which mental model or assumption broke when inspecting real Cloudflare/Claude trace waterfalls?
   - How they explain the engineering trade-off behind their actual benchmark delta (`pass^3`, tokens/success, cache hit rate).
   - How composing Pi extensions (`wrapTool`, `ToolPark`, `tool_search`) changed how they structure agent harnesses.
   - What single subtle bug (token 2× counting, FTS5 `DQS=0` / `snippet()`, SEP-414 `_meta.traceparent`, `undici` duplicate headers) taught them the deepest lesson.
   If an answer is brief (`< 8` words) or generic, gently prod once with a specific metric from their run (e.g., *"Your benchmark showed tokens/success dropped 99% — what change drove most of that?"*).
3. **Generate Showcase Artifacts (`npm run broadcast`):**
   Write `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md` in crisp, cliché-free technical prose backed by exact numbers.
