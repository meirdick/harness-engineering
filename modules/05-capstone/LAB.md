# Capstone Lab: Verification, Case Study, and Technical Walkthrough

**Your output folder:** `showcase/`  
**Reference examples:** `docs/example-showcase/`  
**Evaluation rubric:** `docs/RUBRIC.md`  
**Big-picture reference:** `docs/AGENT-SYSTEMS-OVERVIEW.md`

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

**Expected:** Zero TypeScript errors, all Vitest suites passing, 3/3 replay fixtures passing, and Modules 1–4 marked `PASS`.

---

## 2. Compare Your Solutions Against the Reference Branch
Review how your implementations compare with the completed reference branch:

```bash
git diff solution -- modules/
```

Note any trade-offs, edge cases, or simpler approaches you found across Modules 1–4.

---

## 3. Generate Your Own `showcase/` Artifacts
Run the reflection interview grounded in your real benchmark and git history:

```bash
npm run broadcast
```

This generates `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md` with your handle and metrics.

---

## 4. Rubric & Architecture Sign-Off
Check every criterion in `docs/RUBRIC.md`. You are ready to share your repo and discuss it in technical interviews when you can explain both:
1. **The 3-part architecture:** How **The Model**, **The Harness**, and **State & Environment** separate responsibilities across one agent turn—from working-memory assembly and tool validation through compaction, OTel/MCP trace propagation, and CI gating.
2. **One failure end to end without notes:** **symptom → OTel span / SQL query → root cause → code fix → CI regression fixture**.
