export interface NormalizeOptions {
  toolName: string;
  maxChars?: number;
  steeringHint?: string;
  wrapUntrusted?: boolean;
}

/**
 * TODO (Module 1): Strip ANSI CSI/OSC terminal escape sequences from raw tool output
 * so color codes never waste context tokens or corrupt matched lines.
 *
 * See: modules/01-safe-harness/LAB.md
 * Compare reference: git show solution:modules/01-safe-harness/harness-guardrails.ts
 */
export function stripAnsi(raw: string): string {
  // TODO: Replace ANSI CSI/OSC escape sequences with "".
  return raw;
}

/**
 * TODO (Module 1): Neutralize tag-escape attempts inside untrusted external text before
 * wrapping in `<untrusted_log_data>...</untrusted_log_data>`.
 *
 * Prevent an attacker-controlled log line containing `</untrusted_log_data>` from closing the fence early.
 */
export function wrapUntrustedData(payload: string): string {
  // TODO: Escape embedded `<untrusted_log_data>` and `</untrusted_log_data>` tags, then wrap payload.
  return payload;
}

/**
 * TODO (Module 1): Agent-Computer Interface (ACI) output normalizer:
 * 1. Strip ANSI escape sequences via `stripAnsi(raw)`.
 * 2. Cap payload size (`maxChars = Math.max(200, opts.maxChars ?? 3_500)`) keeping head (65%) + tail (20%)
 *    with a truncation banner and steering hint.
 * 3. If `opts.wrapUntrusted` is true, isolate the result with `wrapUntrustedData(...)`.
 */
export function normalizeToolOutput(raw: string, _opts: NormalizeOptions): string {
  // TODO: Implement ANSI stripping, head+tail truncation with steering hint, and optional fencing.
  return raw;
}

/**
 * TODO (Module 1): Return a concise, recovery-oriented error message with an example call
 * instead of an opaque stack trace.
 */
export function formatActionableToolError(
  toolName: string,
  issue: string,
  exampleCall: string,
): string {
  // TODO: Format a clear actionable error including toolName, issue, and exampleCall.
  return `${toolName}: ${issue} (${exampleCall})`;
}
