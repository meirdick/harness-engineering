export interface NormalizeOptions {
  toolName: string;
  maxChars?: number;
  steeringHint?: string;
  wrapUntrusted?: boolean;
}

const ANSI_CSI_OSC_REGEX = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;
const UNTRUSTED_OPEN = "<untrusted_log_data>";
const UNTRUSTED_CLOSE = "</untrusted_log_data>";

/**
 * Strip ANSI terminal sequences from raw tool payloads so color codes never waste context tokens.
 */
export function stripAnsi(raw: string): string {
  return raw.replace(ANSI_CSI_OSC_REGEX, "");
}

/**
 * Neutralize tag-escape attempts inside untrusted external text before wrapping in XML delimiters.
 * This prevents an attacker-controlled log line containing `</untrusted_log_data>` from closing the fence early.
 */
export function wrapUntrustedData(payload: string): string {
  const escaped = payload
    .replaceAll(UNTRUSTED_OPEN, "[escaped-open-untrusted_log_data]")
    .replaceAll(UNTRUSTED_CLOSE, "[escaped-close-untrusted_log_data]");
  return `${UNTRUSTED_OPEN}\n${escaped}\n${UNTRUSTED_CLOSE}`;
}

/**
 * Agent-Computer Interface (ACI) output normalizer:
 * 1. Strips ANSI escape sequences.
 * 2. Caps payload size using head + tail preservation.
 * 3. Injects an actionable steering hint telling the model how to narrow its next query.
 * 4. Optionally isolates untrusted payloads against indirect prompt injection.
 */
export function normalizeToolOutput(raw: string, opts: NormalizeOptions): string {
  const maxChars = Math.max(200, opts.maxChars ?? 3_500);
  const cleaned = stripAnsi(raw);
  const totalLines = cleaned.length === 0 ? 0 : cleaned.split("\n").length;

  let normalized = cleaned;
  if (cleaned.length > maxChars) {
    const headLen = Math.floor(maxChars * 0.65);
    const tailLen = Math.floor(maxChars * 0.2);
    const head = cleaned.slice(0, headLen).trimEnd();
    const tail = cleaned.slice(-tailLen).trimStart();
    const omitted = cleaned.length - head.length - tail.length;
    const hint =
      opts.steeringHint ??
      `Pass narrower filters (exact error code, service name, or lower limit) to ${opts.toolName} instead of reading full raw dumps.`;
    normalized = [
      head,
      `\n--- [TRUNCATED ${omitted} chars across ${totalLines} lines. STEERING HINT: ${hint}] ---\n`,
      tail,
    ].join("");
  }

  return opts.wrapUntrusted ? wrapUntrustedData(normalized) : normalized;
}

/**
 * Return concise, recovery-oriented error messages to the model instead of opaque stack traces.
 */
export function formatActionableToolError(
  toolName: string,
  issue: string,
  exampleCall: string,
): string {
  return `Tool '${toolName}' input error: ${issue}. Retry with valid parameters, e.g.: ${exampleCall}`;
}
