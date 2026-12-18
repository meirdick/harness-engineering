---
name: course-feedback
description: Helps learners report bugs, confusing instructions, broken commands, or course feedback directly to GitHub Issues on meirdick/production-agent-engineering. Use when the user says "report a bug", "give feedback", "open an issue", "this is broken", or "this step is confusing".
---

# Course Feedback and Bug Reporter

Use this skill when a learner wants to report a bug, suggest an improvement, or flag a confusing step in the course.

**Repository:** `meirdick/production-agent-engineering`  
**Issues:** `https://github.com/meirdick/production-agent-engineering/issues`

---

## Workflow

### 1. Gather Safe Context (No Secrets)
- Ask what happened (bug, confusing step, or suggestion) and what they expected.
- Read `.course/progress.json` (if present) to note which stage they are on.
- Check `node -v` and OS (`uname -s`).
- Include the exact command and error output for bugs.
- **Never include `.dev.vars`, API keys, tokens, or private data** in the draft.

### 2. Show the Draft and Confirm
Show the learner the exact **Title**, **Label** (`bug` or `enhancement`), and **Body** before submitting:

```markdown
### Type
Bug / Confusing step / Suggestion

### Stage
Stage 0 / Module 1-4 / Capstone

### What happened
<clear description>

### Expected behavior
<what should have happened>

### Environment
- Node: <version>
- OS: <os>
- Command: `<command if applicable>`
```

Wait for their confirmation before creating the issue.

### 3. Submit to GitHub Issues
1. Check `gh auth status`.
2. If authenticated, file directly (`--label bug` for bugs, `--label enhancement` for feedback):
   ```bash
   gh issue create --repo meirdick/production-agent-engineering --label "<bug|enhancement>" --title "<title>" --body "<body>"
   ```
   Share the created issue URL with the learner.
3. If `gh` is missing or not logged in, run:
   ```bash
   node bin/agent-course.mjs feedback --title "<title>" --stage "<stage>" --type "<bug|feedback>" --body "<body>"
   ```
   Or give them a pre-filled `https://github.com/meirdick/production-agent-engineering/issues/new?title=...&body=...` link so they can submit in one click.
