export interface OtelSpanRecord {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind?: "CLIENT" | "SERVER" | "INTERNAL" | number;
  serviceName?: string;
  durationMs?: number;
  attributes: Record<string, string | number | boolean | undefined>;
}

export interface TraceTokenSummary {
  traceId: string;
  sourceMode: "api-server" | "sdk-client-only" | "mixed-fallback";
  totalSpansReceived: number;
  uniqueSpans: number;
  duplicatesRemoved: number;
  clientSpansIgnored: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  compactionInputTokens: number;
  compactionOutputTokens: number;
  totalTokens: number;
  cacheHitRate: number;
  naiveSumWouldHaveBeen: number;
}

function numAttr(attrs: OtelSpanRecord["attributes"], key: string): number {
  const v = attrs[key];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const parsed = Number(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

/**
 * TODO (Module 3): Compute exact token and prompt-cache accounting from Claude / OTel GenAI spans.
 *
 * Starter bug: this naive implementation sums every span's input, output, and cache tokens,
 * causing 2x-4x overcounting! Replace it using the 4 rules:
 * 1. Deduplicate at-least-once span deliveries by `(traceId, spanId)`.
 * 2. When `claude-platform` server spans exist, ignore SDK `CLIENT` spans (`anthropic.*`).
 * 3. Sum leaf `anthropic.model_request` spans (including compaction sub-calls) plus
 *    `anthropic.session.outcome_evaluation` — never parent wrappers.
 * 4. Never add `cache_read` or `cache_write` on top of `gen_ai.usage.input_tokens` (already included).
 *
 * See: modules/03-tracing-token-math/LAB.md
 * Compare reference: git show solution:modules/03-tracing-token-math/token-dedup.ts
 */
export function summarizeTraceTokens(rawSpans: readonly OtelSpanRecord[]): TraceTokenSummary {
  let naiveSum = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;

  for (const s of rawSpans) {
    const inp = numAttr(s.attributes, "gen_ai.usage.input_tokens");
    const out = numAttr(s.attributes, "gen_ai.usage.output_tokens");
    const cRead = numAttr(s.attributes, "gen_ai.usage.cache_read.input_tokens");
    const cWrite = numAttr(s.attributes, "gen_ai.usage.cache_write.input_tokens");
    inputTokens += inp + cRead + cWrite;
    outputTokens += out;
    cacheReadTokens += cRead;
    cacheWriteTokens += cWrite;
    naiveSum += inp + out + cRead + cWrite;
  }

  return {
    traceId: rawSpans[0]?.traceId ?? "unknown",
    sourceMode: "mixed-fallback",
    totalSpansReceived: rawSpans.length,
    uniqueSpans: rawSpans.length,
    duplicatesRemoved: 0,
    clientSpansIgnored: 0,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    compactionInputTokens: 0,
    compactionOutputTokens: 0,
    totalTokens: inputTokens + outputTokens,
    cacheHitRate: 0,
    naiveSumWouldHaveBeen: naiveSum,
  };
}
