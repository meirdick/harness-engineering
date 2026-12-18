/**
 * Escape raw user/model queries so FTS5 never throws syntax errors on hyphens, colons, dots, or slashes.
 */
export function sanitizeFtsQuery(rawQuery: string, operator: "AND" | "OR" = "AND"): string {
  const tokens = rawQuery
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^["']+|["']+$/g, "").trim())
    .filter((t) => t.length > 0 && /[a-zA-Z0-9_]/.test(t));

  if (tokens.length === 0) return "";
  const quoted = tokens.map((t) => `"${t.replaceAll('"', '""')}"`);
  return operator === "OR" ? quoted.join(" OR ") : quoted.join(" ");
}

/**
 * Extract the highest-signal intact line from a multi-line log message so noisy 25 KB stack dumps
 * never slice an error code or commit SHA in half.
 */
export function extractBestMatchingExcerpt(
  message: string,
  rawQuery: string,
  fallbackSnippet: string,
): string {
  const lines = message
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length <= 1) {
    return lines[0] ?? fallbackSnippet;
  }

  const terms = rawQuery
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/^["']+|["']+$/g, "").trim())
    .filter((t) => t.length > 1);

  let bestLine = "";
  let bestScore = -1;
  for (const line of lines) {
    const lower = line.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (lower.includes(term)) score += 2;
    }
    if (/\b(ERR_[A-Z0-9_]+|ROOT_CAUSE|FATAL|OOMKilled)\b/.test(line)) {
      score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLine = line;
    }
  }

  return bestLine && bestScore > 0 ? bestLine : fallbackSnippet;
}
