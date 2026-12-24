# Capstone: Verification, Case Study, and Architecture Defense

**Lab brief:** `modules/05-capstone/LAB.md`  
**Rubric:** `docs/RUBRIC.md`

## Teaching Steps
1. **Preview:** State the goal: pass the full verification gate, test the assembled live agent via `npm run demo`, compare against `solution`, and compile a working interactive Capstone Demo (`showcase/index.html`) + case study via `npm run capstone`.
2. **Full verification gate & live demo:** Run:
   ```bash
   npm run typecheck && npm test && npm run eval:replay && npm run check && npm run demo -- checkout-504
   ```
3. **Compare & reflect:** Invite the learner to run `git diff solution -- modules/` to compare their approach against the reference branch.
4. **Compile Working Demo & Showcase:** Load `.agents/skills/build-in-public-journey/SKILL.md` to guide the 4-question reflection interview and run `npm run capstone` (compiling `showcase/index.html`, `CASE-STUDY.md`, and `INTERVIEW-TALK-TRACK.md`).
5. **Rubric sign-off:** Review the Capstone section in `docs/RUBRIC.md` and ask the learner to explain `Agent = Model + Harness` (State + Environment buckets across all 6 pillars), plus walk through one failure end to end (**symptom → span → root cause → code fix → CI regression fixture**) without notes.
