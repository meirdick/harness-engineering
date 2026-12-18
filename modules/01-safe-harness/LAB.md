# Module 1 Lab: Safe Harness Architecture and Eval-First Design

**Your workspace file:** `modules/01-safe-harness/harness-guardrails.ts`  
**Supporting harness files to read:** `src/extensions/incident-tools.ext.ts`, `src/extensions/aci-hygiene.ext.ts`, `src/extensions/registry.ts`

---

## 1. Before You Write Code: See What Fails
Run the baseline eval and Module 1 check first so you see the exact failures you are fixing:

```bash
npm run eval:baseline
npm run check -- 1
```

**Expected before your fix:**
- `eval:baseline` shows Variant A struggling on noisy logs (`pass^3` ~1.9%) and blocking `0%` of prompt injections.
- `check -- 1` fails because `stripAnsi()`, `wrapUntrustedData()`, and `normalizeToolOutput()` in `modules/01-safe-harness/harness-guardrails.ts` are still starter stubs.

---

## 2. What You Build
Open `modules/01-safe-harness/harness-guardrails.ts` and implement:
1. **`stripAnsi(raw)`**: Remove ANSI CSI/OSC color escape sequences so noisy terminal logs do not waste tokens or split error codes.
2. **`wrapUntrustedData(payload)`**: Escape any embedded `<untrusted_log_data>` or `</untrusted_log_data>` tags inside untrusted log text *before* wrapping the payload in `<untrusted_log_data>...\n</untrusted_log_data>`.
3. **`normalizeToolOutput(raw, opts)`**:
   - Strip ANSI sequences first.
   - If the cleaned text exceeds `opts.maxChars` (default `3500`, minimum `200`), keep the head (`65%`) and tail (`20%`) with a truncation banner and steering hint telling the model how to narrow its query.
   - If `opts.wrapUntrusted` is true, pass the result through `wrapUntrustedData()`.
4. **`formatActionableToolError(toolName, issue, exampleCall)`**: Return a concise recovery message with a valid example call instead of a raw stack trace.

---

## 3. Try and Tinker
- Inspect `src/extensions/aci-hygiene.ext.ts`: what happens if a `wrapTool` wrapper accidentally wraps a `ToolPark` sleep object instead of returning `"kind" in result` unchanged?
- Inspect `src/extensions/incident-tools.ext.ts`: why is `propose_rollback` marked `replay: "unsafe"` while `search_logs` is `replay: "safe"`?

---

## 4. Verify and Compare
```bash
npm run check -- 1
npm test -- tests/core.test.ts
```

**Expected after your fix:** `PASS` across all Module 1 checks (ToolPark sleep/wake round-trip, ANSI stripping, truncation steering, and escaped `<untrusted_log_data>` fences).

Stuck? Run `npm run stuck -- 1` for 3-level hints, or compare your implementation against the completed reference branch:
```bash
git diff solution-module-1 -- modules/01-safe-harness/harness-guardrails.ts
```
