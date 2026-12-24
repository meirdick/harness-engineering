---
name: build-in-public-journey
description: Guides the learner through a short, metric-backed reflection interview using real git history, .course/progress.json, .course/journey.json, and evals/reports/latest-benchmark.json, writing case study and interview notes in showcase/.
---

# Capstone Showcase Writer

Use this skill during the **Capstone** (or after finishing a module) when the learner wants to turn their actual work into a case study, social posts, or interview notes.

## Steps

1. **Read Real Project Data First (Never Invent Metrics):**
   - `.course/profile.json` (handle, observability track, `journalOptIn`)
   - `.course/progress.json` and `.course/journey.json` (verified module checks and timestamps)
   - `evals/reports/latest-benchmark.json` (measured `pass@1`, `pass^3`, `tokensPerSuccess`, `avgCacheHitRate`, `p95LatencyMs`)
   - `git log -n 10 --oneline` (actual commits)

2. **Ask 4 Short Reflection Questions (At Most 1 Follow-Up Per Question):**
   - Which assumption broke once you inspected the Cloudflare or Claude trace waterfall?
   - How do you explain the trade-off behind your actual benchmark delta (`pass^3`, tokens per success, cache hit rate)?
   - How did composing Pi extensions (`defineTool`, `wrapTool`, `ToolPark`) change how you structure agent harnesses?
   - Which bug (token double-counting, FTS5 `DQS=0` / `snippet()`, SEP-414 `_meta.traceparent`, or `undici` duplicate headers) taught you the most?

   If an answer is vague or shorter than 8 words, ask one concrete follow-up tied to a real metric from their run (for example, *"Your benchmark cut tokens per success by 99% — which change drove most of that?"*).

3. **Compile Working Demo & `showcase/` Files (`npm run capstone`):**
   Run `node bin/agent-course.mjs capstone --non-interactive --answers-json ...` (or write `showcase/` via `npm run capstone`) to compile the standalone interactive **`showcase/index.html`** working demo alongside `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md` backed by exact numbers.
