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

function spanService(span: OtelSpanRecord): string {
  const fromAttr = span.attributes["service.name"];
  if (typeof fromAttr === "string" && fromAttr.length > 0) return fromAttr;
  return span.serviceName ?? "";
}

function isServerOrInternal(span: OtelSpanRecord): boolean {
  return span.kind === "SERVER" || span.kind === "INTERNAL" || span.kind === 2 || span.kind === 1;
}

function isClient(span: OtelSpanRecord): boolean {
  return span.kind === "CLIENT" || span.kind === 3;
}

/**
 * Compute exact token and prompt-cache accounting from Claude / OTel GenAI spans.
 *
 * Enforces all 4 Anthropic OpenTelemetry accounting rules:
 * 1. Deduplicate at-least-once span deliveries by `(traceId, spanId)`.
 * 2. When `claude-platform` server spans exist, ignore SDK `CLIENT` spans so requests aren't 2x counted.
 * 3. On API spans: sum leaf `anthropic.model_request` spans (which include compaction model calls)
 *    plus Managed Agents `anthropic.session.outcome_evaluation` spans — never double-summing parent
 *    `anthropic.messages.create` or `anthropic.compaction` wrappers. On SDK-only traces, sum
 *    `CLIENT` `anthropic.messages.create` + `anthropic.usage.compaction.{input,output}_tokens`.
 * 4. Never add `cache_read` or `cache_write` on top of `gen_ai.usage.input_tokens` (already included).
 */
export function summarizeTraceTokens(rawSpans: readonly OtelSpanRecord[]): TraceTokenSummary {
  const deduped = new Map<string, OtelSpanRecord>();
  for (const span of rawSpans) {
    const key = `${span.traceId}:${span.spanId}`;
    if (!deduped.has(key)) {
      deduped.set(key, span);
    }
  }

  const spans = [...deduped.values()];
  const traceId = spans[0]?.traceId ?? "unknown";
  const duplicatesRemoved = rawSpans.length - spans.length;

  let naiveSumWouldHaveBeen = 0;
  for (const s of rawSpans) {
    naiveSumWouldHaveBeen +=
      numAttr(s.attributes, "gen_ai.usage.input_tokens") +
      numAttr(s.attributes, "gen_ai.usage.output_tokens") +
      numAttr(s.attributes, "gen_ai.usage.cache_read.input_tokens") +
      numAttr(s.attributes, "gen_ai.usage.cache_write.input_tokens") +
      numAttr(s.attributes, "anthropic.usage.compaction.input_tokens") +
      numAttr(s.attributes, "anthropic.usage.compaction.output_tokens");
  }

  const apiSpans = spans.filter((s) => spanService(s) === "claude-platform");
  const hasApiSpans = apiSpans.length > 0;

  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let compactionInputTokens = 0;
  let compactionOutputTokens = 0;
  let clientSpansIgnored = 0;

  if (hasApiSpans) {
    clientSpansIgnored = spans.filter(
      (s) => spanService(s) !== "claude-platform" && isClient(s) && s.name.startsWith("anthropic."),
    ).length;

    const compactionIds = new Set(
      apiSpans.filter((s) => s.name === "anthropic.compaction").map((s) => s.spanId),
    );
    const modelRequests = apiSpans.filter((s) => s.name === "anthropic.model_request");
    const outcomeEvals = apiSpans.filter((s) => s.name === "anthropic.session.outcome_evaluation");

    if (modelRequests.length > 0 || outcomeEvals.length > 0) {
      for (const s of [...modelRequests, ...outcomeEvals]) {
        const inp = numAttr(s.attributes, "gen_ai.usage.input_tokens");
        const out = numAttr(s.attributes, "gen_ai.usage.output_tokens");
        inputTokens += inp;
        outputTokens += out;
        cacheReadTokens += numAttr(s.attributes, "gen_ai.usage.cache_read.input_tokens");
        cacheWriteTokens += numAttr(s.attributes, "gen_ai.usage.cache_write.input_tokens");
        if (s.parentSpanId && compactionIds.has(s.parentSpanId)) {
          compactionInputTokens += inp;
          compactionOutputTokens += out;
        }
      }
    } else {
      // Fallback if API trace only contains `anthropic.messages.create` SERVER spans
      const serverReqs = apiSpans.filter(
        (s) => s.name === "anthropic.messages.create" && isServerOrInternal(s),
      );
      for (const s of serverReqs) {
        inputTokens += numAttr(s.attributes, "gen_ai.usage.input_tokens");
        outputTokens += numAttr(s.attributes, "gen_ai.usage.output_tokens");
        cacheReadTokens += numAttr(s.attributes, "gen_ai.usage.cache_read.input_tokens");
        cacheWriteTokens += numAttr(s.attributes, "gen_ai.usage.cache_write.input_tokens");
      }
      for (const s of apiSpans.filter((x) => x.name === "anthropic.compaction")) {
        const cIn = numAttr(s.attributes, "gen_ai.usage.input_tokens");
        const cOut = numAttr(s.attributes, "gen_ai.usage.output_tokens");
        compactionInputTokens += cIn;
        compactionOutputTokens += cOut;
        inputTokens += cIn;
        outputTokens += cOut;
      }
    }
  } else {
    // SDK-only spans: sum CLIENT `anthropic.messages.create` + `anthropic.usage.compaction.*`
    const sdkCreates = spans.filter(
      (s) => s.name === "anthropic.messages.create" || s.name === "chat",
    );
    for (const s of sdkCreates) {
      const cIn = numAttr(s.attributes, "anthropic.usage.compaction.input_tokens");
      const cOut = numAttr(s.attributes, "anthropic.usage.compaction.output_tokens");
      compactionInputTokens += cIn;
      compactionOutputTokens += cOut;
      inputTokens += numAttr(s.attributes, "gen_ai.usage.input_tokens") + cIn;
      outputTokens += numAttr(s.attributes, "gen_ai.usage.output_tokens") + cOut;
      cacheReadTokens += numAttr(s.attributes, "gen_ai.usage.cache_read.input_tokens");
      cacheWriteTokens += numAttr(s.attributes, "gen_ai.usage.cache_write.input_tokens");
    }
  }

  const totalTokens = inputTokens + outputTokens;
  const cacheHitRate = inputTokens > 0 ? Number((cacheReadTokens / inputTokens).toFixed(4)) : 0;

  return {
    traceId,
    sourceMode: hasApiSpans ? "api-server" : "sdk-client-only",
    totalSpansReceived: rawSpans.length,
    uniqueSpans: spans.length,
    duplicatesRemoved,
    clientSpansIgnored,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    compactionInputTokens,
    compactionOutputTokens,
    totalTokens,
    cacheHitRate,
    naiveSumWouldHaveBeen,
  };
}
