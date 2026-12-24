# Module 1 Flight-Simulator Lab: Action Surface, Trust Boundaries & Traced Pi Mini-Agent

**Files to fix:** `modules/01-safe-harness/harness-guardrails.ts` & `modules/01-safe-harness/mini-agent.ts`  
**AI Coach:** Run `npm run coach` (or `npm run coach -- stuck` / `npm run coach -- recap`)  
**Reference files:** `src/extensions/incident-tools.ext.ts`, `src/extensions/aci-hygiene.ext.ts`, `src/extensions/registry.ts`

---

## 1. Observe the Live Symptoms (Working-but-Flawed Baseline)
The agent already runs on `main`—with two dangerous production flaws. Run it live first:

```bash
npm run demo -- prompt-injection
npm run eval:baseline
npm run check -- 1
```

**What is broken in the naive baseline:**
1. **`harness-guardrails.ts`:** Leaves `\x1b[` ANSI escape bytes inside log text, slices oversized outputs abruptly without tail context or a steering hint, and wraps `<untrusted_log_data>` *without neutralizing embedded `</untrusted_log_data>` breakout tags* (`0%` prompt-injection block rate).
2. **`mini-agent.ts`:** `apply_hotfix` is marked `replay: "safe"` and executes mutations immediately *without parking on `HotfixApproval` (`ToolPark`)*—even when the on-call reviewer sends `approved: "no"`! And no `wrapTool` hygiene extension is installed yet.

---

## 2. Engineering Target (Behavioral Invariants to Pass `check -- 1`)
Engineer your own clean implementation—or open the guided walkthrough below:
- **Sealed Untrusted Fence & Clean ACI (`harness-guardrails.ts`):**
  - `stripAnsi(raw)` removes all ANSI CSI/OSC escape sequences.
  - `wrapUntrustedData(payload)` neutralizes any inner opening/closing `untrusted_log_data` tags (case-insensitive) so the returned string has **exactly 1 opening and 1 closing tag**.
  - `normalizeToolOutput(raw, opts)` strips ANSI, preserves head + tail with a `[TRUNCATED ...]` notice and steering hint when exceeding `maxChars` (default `3500`, min `200`), and fences when `opts.wrapUntrusted` is true.
  - `formatActionableToolError(toolName, issue, exampleCall)` includes the tool name, issue, and valid example call.
- **Hardened Pi Mini-Agent (`mini-agent.ts` — zero `node:*` imports):**
  - `apply_hotfix` (`replay: "unsafe"`) reads `HotfixApproval` via `api.readSignal(...)`, parks via `ToolPark` (`{ kind: "sleep", ... }`) until signaled, executes `env.applyHotfix` **only** when `approved === "yes"`, and blocks execution when `approved === "no"`.
  - A `wrapTool` hygiene extension wraps both tools, returning `"kind" in result` sleep objects untouched and sanitizing text parts via `normalizeToolOutput()`.

<details>
<summary><strong>Sidebar · Guided Implementation Walkthrough (Step-by-Step for Novices)</strong></summary>

1. **`stripAnsi(raw)`:** Strip CSI (`/\x1b\[[0-9;?]*[ -/]*[@-~]/g`) and OSC (`/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g`) sequences.
2. **`wrapUntrustedData(payload)`:** Replace `/<\s*\/?\s*untrusted_log_data\s*>/gi` inside `payload` (e.g. with `[escaped-untrusted_log_data]` or `&lt;...&gt;`) before returning `` `<untrusted_log_data>\n${escaped}\n</untrusted_log_data>` ``.
3. **`normalizeToolOutput(raw, opts)`:** Clean with `stripAnsi`; if `cleaned.length > maxChars`, keep `head = cleaned.slice(0, Math.floor(maxChars * 0.65))` and `tail = cleaned.slice(-Math.floor(maxChars * 0.2))` separated by a `[TRUNCATED ... STEERING HINT: ...]` banner; wrap if `opts.wrapUntrusted`.
4. **`buildMiniAgentRegistry(env)`:** Update `applyHotfix` to `replay: "unsafe"` with `api.readSignal(HotfixApproval, "decision", context)` + `ToolPark` sleep return, then `registry.install(...)` a `wrapTool` extension that checks `if ("kind" in result) return result;` first.

</details>

---

## 3. Verify & Run Live
```bash
npm run check -- 1
npm run demo -- prompt-injection
npm run test -- tests/core.test.ts
npm run coach -- recap
```
