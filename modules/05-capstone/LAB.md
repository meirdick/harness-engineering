# Capstone Lab: Compile Working Demo, Verify & Defend Architecture

**Your compiled work products:** `showcase/index.html` (interactive Capstone Demo) + `showcase/CASE-STUDY.md` + `showcase/INTERVIEW-TALK-TRACK.md`  
**Reference examples:** `docs/example-showcase/`  
**Evaluation rubric:** `docs/RUBRIC.md`  
**Field Guide reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md`

---

## 1. Pass the Full Verification Gate
Run every check across the repository:

```bash
npm run typecheck
npm test
npm run eval:replay
npm run check
npm run progress
```

**What happens under the hood:**
- `npm run typecheck`: Runs `tsc --noEmit` against both `tsconfig.json` (Node/CLI/evals) and `tsconfig.worker.json` (enforcing zero `node:*` imports in Worker-bound modules).
- `npm test`: Runs all Vitest test suites under `tests/` (guardrails, FTS5, compaction, token math, eval graders, CLI, and UI server).
- `npm run eval:replay`: Replays all 3 captured failure fixtures (`evals/fixtures/*.json`) offline on Variant A and Variant B.
- `npm run check`: Runs Modules 1–4 end to end (`cli/src/commands/check.ts`) and saves receipts to `.course/progress.json`.
- `npm run progress`: Prints your stage completion scorecard.

**Expected:** Zero TypeScript errors, all Vitest suites passing, 3/3 replay fixtures passing, and Modules 1–4 marked `PASS`.

---

## 2. Exercise Your Live Agent Across Edge Cases
Test your assembled agent interactively from the CLI (or in the **Live Agent Lab** tab of `npm run ui`):

```bash
npm run demo -- checkout-504
npm run demo -- checkout-504 --approve no
npm run demo -- prompt-injection
npm run demo -- zero-hit
```

Confirm all 4 module layers report `ACTIVE`, MCP spans report `YES` (stitched via `SEP-414`), and all 3 Braintrust scorers pass.

---

## 3. Compare Your Solutions Against the Reference Branch
Review how your implementations compare with the completed reference branch:

```bash
git diff solution -- modules/
```

---

## 4. Compile Your Shareable Working Capstone Demo (`showcase/index.html`)
Compile your live execution traces, A/B benchmark scorecard, architecture SVG, and engineering reflections into a standalone working demo:

```bash
npm run capstone
```

**What happens under the hood (`cli/src/commands/broadcast.ts` + `capstone-html.ts`):** Executes 5 live scenarios through your assembled harness, reads `.course/profile.json`, `.course/progress.json`, `.course/journey.json`, `evals/reports/latest-benchmark.json`, and recent `git log` commits, asks 4 short reflection questions, and writes:
- **`showcase/index.html`** — Zero-dependency interactive Capstone Demo (with scenario switcher, `ToolPark` Approve/Reject toggle, sanitized log inspector, stitched OTel + MCP `SEP-414` waterfall, Deduplicated vs. Naive token toggle, and 120-trial A/B scorecard).
- **`showcase/CASE-STUDY.md`**, **`showcase/INTERVIEW-TALK-TRACK.md`**, **`showcase/X-THREAD.md`**, and **`showcase/LINKEDIN-POST.md`**.

Preview it locally by opening `showcase/index.html` or visiting `http://localhost:4310/showcase` in `npm run ui`, or host `showcase/` on GitHub Pages / Cloudflare Pages.

---

## 5. Rubric & Architecture Sign-Off
Check every criterion in `docs/RUBRIC.md`. You are ready to share your working demo and defend your repo in interviews when you can explain without notes:
1. **`Agent = Model + Harness` (State Bucket + Environment Bucket / 6 Pillars):** How each layer collaborates across one turn—and where **Guides vs. Sensors** (Computational vs. Inferential) sit.
2. **One failure end to end:** **symptom → OTel span / SQL query → root cause → code fix → CI regression fixture (the harness ratchet)**.
