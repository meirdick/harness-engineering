# Capstone Lab: Verification, Case Study, and Technical Walkthrough

**Your output folder:** `showcase/`  
**Reference examples:** `docs/example-showcase/`  
**Evaluation rubric:** `docs/RUBRIC.md`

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
Review how your implementations compare with the reference branch:

```bash
git diff solution -- modules/
```

Note any trade-offs or simpler approaches you found.

---

## 3. Generate Your Own `showcase/` Artifacts
Run the reflection interview grounded in your real benchmark and git history:

```bash
npm run broadcast
```

This generates `showcase/CASE-STUDY.md`, `showcase/X-THREAD.md`, `showcase/LINKEDIN-POST.md`, and `showcase/INTERVIEW-TALK-TRACK.md` with your handle and metrics.

---

## 4. Rubric Sign-Off
Check every criterion in `docs/RUBRIC.md`. You are ready to share your repo when you can explain one failure end to end (**symptom → span → fix → regression test**) without notes.
