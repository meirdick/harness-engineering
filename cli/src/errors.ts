export class CliError extends Error {
  readonly hint?: string;
  readonly exitCode: number;

  constructor(message: string, hint?: string, exitCode = 1) {
    super(message);
    this.name = "CliError";
    this.hint = hint;
    this.exitCode = exitCode;
  }
}

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/sk-ant-[a-zA-Z0-9_-]{8,}/g, "sk-ant-[REDACTED]"],
  [/sk-bt-[a-zA-Z0-9_-]{8,}/g, "sk-bt-[REDACTED]"],
  [/pk-lf-[a-zA-Z0-9_-]{6,}/g, "pk-lf-[REDACTED]"],
  [/sk-lf-[a-zA-Z0-9_-]{6,}/g, "sk-lf-[REDACTED]"],
  [/Bearer\s+[a-zA-Z0-9._-]{10,}/gi, "Bearer [REDACTED]"],
  [/Basic\s+[a-zA-Z0-9+/=]{10,}/gi, "Basic [REDACTED]"],
  [/(CLOUDFLARE_API_TOKEN|ANTHROPIC_API_KEY|BRAINTRUST_API_KEY|LANGFUSE_SECRET_KEY)=([^\s\n]+)/g, "$1=[REDACTED]"],
];

export function redact(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function toFailedLine(err: unknown): string {
  if (err instanceof CliError) {
    return err.hint ? `${redact(err.message)} — fix: ${redact(err.hint)}` : redact(err.message);
  }
  if (err instanceof Error) return redact(err.message);
  return redact(String(err));
}
