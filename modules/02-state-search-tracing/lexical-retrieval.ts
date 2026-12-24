/**
 * NAIVE BASELINE (Module 2):
 * Passes `rawQuery` straight through to SQLite FTS5 `MATCH ?` without quoting tokens!
 * Consequence: Single words like `ERR_504_UPSTREAM_RESET` work, while hyphenated IDs or punctuation
 * like `req-9f81c2a` or `checkout-api:504` parse `-` as the FTS5 `NOT` operator or throw syntax errors!
 *
 * Goal: Tokenize safely and quote search terms so FTS5 matches punctuation/hyphenated IDs literally
 * (and support joining tokens with `" OR "` when `operator === "OR"`).
 */
export function sanitizeFtsQuery(rawQuery: string, operator: "AND" | "OR" = "AND"): string {
  void operator;
  return rawQuery.trim();
}

/**
 * NAIVE BASELINE (Module 2):
 * Takes only the very first line of `message` (or the raw FTS5 `fallbackSnippet`).
 * Consequence: In a 25 KB (230-line) noisy ANSI stack dump where the real `ROOT_CAUSE ... ERR_*`
 * sits at line 115, line 0 is just an irrelevant `[WARN] worker-frame-0`!
 *
 * Goal: Score intact non-empty lines against the query terms and high-signal error markers
 * (`ERR_*`, `ROOT_CAUSE`, `FATAL`, `OOMKilled`) so the real root-cause line surfaces intact.
 */
export function extractBestMatchingExcerpt(
  message: string,
  _rawQuery: string,
  fallbackSnippet: string,
): string {
  const firstLine = message.split("\n")[0]?.trim();
  return firstLine || fallbackSnippet;
}
