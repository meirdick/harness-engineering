import { redact } from "./errors.js";

export interface Ui {
  json: boolean;
  nonInteractive: boolean;
  step(line: string): void;
  warn(line: string): void;
  out(line: string): void;
  result(value: unknown): void;
}

export function makeUi(opts: { json: boolean; nonInteractive: boolean }): Ui {
  return {
    json: opts.json,
    nonInteractive: opts.nonInteractive,
    step: (line) => {
      if (!opts.json) process.stderr.write(`${redact(line)}\n`);
    },
    warn: (line) => {
      if (!opts.json) process.stderr.write(`warning: ${redact(line)}\n`);
    },
    out: (line) => {
      if (!opts.json) process.stdout.write(`${redact(line)}\n`);
    },
    result: (value) => {
      if (opts.json) {
        process.stdout.write(`${redact(JSON.stringify(value, null, 2))}\n`);
      }
    },
  };
}

export function table(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)),
  );
  const fmt = (r: string[]) =>
    r
      .map((cell, i) => cell.padEnd(widths[i] ?? 0))
      .join("  ")
      .trimEnd();
  return [fmt(headers), fmt(widths.map((w) => "-".repeat(w))), ...rows.map(fmt)].join("\n");
}

export async function ask(question: string, defaultValue?: string): Promise<string> {
  if (!process.stdin.isTTY) {
    return defaultValue ?? "";
  }
  const { createInterface } = await import("node:readline/promises");
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    const suffix = defaultValue ? ` [${defaultValue}]` : "";
    const answer = (await rl.question(`${question}${suffix}: `)).trim();
    return answer || (defaultValue ?? "");
  } finally {
    rl.close();
  }
}

export async function confirm(question: string, defaultYes = true): Promise<boolean> {
  if (!process.stdin.isTTY) {
    return defaultYes;
  }
  const hint = defaultYes ? "Y/n" : "y/N";
  const answer = (await ask(`${question} (${hint})`)).toLowerCase();
  if (!answer) return defaultYes;
  return answer === "y" || answer === "yes" || answer === "true";
}
