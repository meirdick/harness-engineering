# Capstone: Verification, Case Study, and Technical Walkthrough

**Lab brief:** `modules/05-capstone/LAB.md`  
**Rubric:** `docs/RUBRIC.md`

## Teaching Steps
1. **Preview:** State the goal: pass the full verification gate, compare your code against `solution`, and generate your own `showcase/` case study and interview notes from real metrics.
2. **Full verification gate:** Run:
   ```bash
   npm run typecheck && npm test && npm run eval:replay && npm run check && npm run progress
   ```
3. **Compare & reflect:** Invite the learner to run `git diff solution -- modules/` to compare their approach against the reference branch.
4. **Hand off to Showcase Writer:** Load `.agents/skills/build-in-public-journey/SKILL.md` to guide the 4-question reflection interview and run `npm run broadcast` (writing to `showcase/`).
5. **Rubric sign-off:** Review the Capstone section in `docs/RUBRIC.md` and ask the learner to explain how **The Model**, **The Harness**, and **State & Environment** split responsibilities across one turn, plus walk through one failure end to end (**symptom → span → fix → regression test**) without notes.
