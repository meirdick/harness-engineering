export interface ContextMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolName?: string;
}

export interface CompactionOptions {
  maxTokensBudget: number;
  preserveRecentTurns?: number;
  triggerRatio?: number;
}

export interface CompactionResult {
  messages: ContextMessage[];
  triggered: boolean;
  estimatedTokensBefore: number;
  estimatedTokensAfter: number;
  tokensSaved: number;
  preservedIdentifiers: string[];
}

export interface EdgeSpanSample {
  traceId: string;
  spanName: string;
  durationMs: number;
  attributes?: Record<string, string | number | boolean | undefined>;
}

export interface SilentFailureReport {
  silentRetryTools: string[];
  zeroHitRetrievalCount: number;
  contextCreepDetected: boolean;
  dominantLatencyLayer: "model_inference" | "environment_tool";
}

export function estimateTokens(messages: readonly ContextMessage[]): number {
  let chars = 0;
  for (const m of messages) {
    chars += m.content.length + 16;
  }
  return Math.ceil(chars / 4);
}

/**
 * NAIVE BASELINE (Module 2 — Identifier Pinning):
 * Currently pins nothing (`[]`), so summarizing or dropping middle turns causes the agent
 * to forget exact `ERR_*` codes, `req_*` IDs, and 7–40 char git commit SHAs!
 *
 * Keep zero `node:*` imports so this compiles cleanly for Cloudflare Workers.
 */
export function extractPinnedIdentifiers(_messages: readonly ContextMessage[]): string[] {
  return [];
}

/**
 * NAIVE WORKING BASELINE (Module 2 — Sliding-Window Truncation Anti-Pattern):
 * When context exceeds `maxTokensBudget`, this naive implementation simply keeps the last
 * `preserveRecentTurns` messages (`messages.slice(-preserveRecent)`).
 *
 * Two production failures caused by `.slice(-N)`:
 * 1. It drops `messages[0]` (`role === "system"`), invalidating the LLM prompt cache on every turn!
 * 2. It discards middle turns completely without summarizing or pinning `ERR_*` codes and commit SHAs!
 *
 * Goal: Freeze leading `role === "system"` messages (`0..prefixEnd`), keep `preserveRecentTurns` at the tail,
 * and collapse middle turns into a `<compacted_working_memory>` summary with pinned identifiers once
 * `estimatedTokensBefore >= Math.floor(maxTokensBudget * (triggerRatio ?? 0.7))`.
 */
export function compactWorkingContext(
  messages: readonly ContextMessage[],
  opts: CompactionOptions,
): CompactionResult {
  const before = estimateTokens(messages);
  const preserveRecent = Math.max(2, opts.preserveRecentTurns ?? 4);

  if (before < opts.maxTokensBudget || messages.length <= preserveRecent) {
    return {
      messages: [...messages],
      triggered: false,
      estimatedTokensBefore: before,
      estimatedTokensAfter: before,
      tokensSaved: 0,
      preservedIdentifiers: extractPinnedIdentifiers(messages),
    };
  }

  // BUG: Naive tail-slice drops the leading `system` prompt prefix (breaking prompt caching!)
  // and loses all identifiers discovered in middle turns!
  const sliced = messages.slice(-preserveRecent);
  const after = estimateTokens(sliced);
  return {
    messages: sliced,
    triggered: true,
    estimatedTokensBefore: before,
    estimatedTokensAfter: after,
    tokensSaved: Math.max(0, before - after),
    preservedIdentifiers: [],
  };
}

/**
 * NAIVE BASELINE (Module 2 — HTTP-200 Blindness on Edge Traces):
 * Assumes that because no span threw an HTTP 500 exception, zero failures occurred!
 *
 * Goal: Inspect `execute_tool*` and `chat*` OTel spans to surface the 4 silent failures:
 * - `silentRetryTools`: unique `execute_tool*` span names called `> 3` times in one `traceId`
 * - `zeroHitRetrievalCount`: spans where `attributes?.["retrieval.hits"] === 0`
 * - `contextCreepDetected`: any `chat` span with `gen_ai.usage.input_tokens > 15_000`
 * - `dominantLatencyLayer`: `"environment_tool"` when total `execute_tool*` ms > total `chat*` ms
 */
export function detectSilentFailures(_spans: readonly EdgeSpanSample[]): SilentFailureReport {
  return {
    silentRetryTools: [],
    zeroHitRetrievalCount: 0,
    contextCreepDetected: false,
    dominantLatencyLayer: "model_inference",
  };
}
