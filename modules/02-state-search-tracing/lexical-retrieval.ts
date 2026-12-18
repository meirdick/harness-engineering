/**
 * TODO (Module 2): Escape raw user/model queries so SQLite FTS5 never throws syntax errors
 * on hyphens, colons, dots, or slashes (e.g. `req-9f81c2a` or `ERR_504_UPSTREAM_RESET`).
 *
 * Requirements:
 * - Split on whitespace, trim surrounding quotes, keep tokens containing `[a-zA-Z0-9_]`.
 * - Escape embedded double quotes (`""`) and wrap each token in double quotes.
 * - Join with `" OR "` when `operator === "OR"`, otherwise `" "`.
 *
 * See: modules/02-state-search-tracing/LAB.md
 * Compare reference: git show solution:modules/02-state-search-tracing/lexical-retrieval.ts
 */
export function sanitizeFtsQuery(rawQuery: string, _operator: "AND" | "OR" = "AND"): string {
  // TODO: Quote each FTS5 token safely so punctuation does not trigger syntax errors.
  return rawQuery.trim();
}

/**
 * TODO (Module 2): Extract the highest-signal intact line from a multi-line log message
 * so noisy 25 KB stack dumps never slice an error code or commit SHA in half.
 *
 * Requirements:
 * - Split `message` into trimmed non-empty lines.
 * - Score each line: +2 per matching query term (case-insensitive) and +1 if the line
 *   contains `ERR_*`, `ROOT_CAUSE`, `FATAL`, or `OOMKilled`.
 * - Return the best scoring line, or `fallbackSnippet` if no line scores above 0.
 */
export function extractBestMatchingExcerpt(
  _message: string,
  _rawQuery: string,
  fallbackSnippet: string,
): string {
  // TODO: Score lines and return the highest-signal intact line.
  return fallbackSnippet;
}
