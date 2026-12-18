import { summarizeTraceTokens, type OtelSpanRecord } from "../../src/core/token-accounting.js";

export interface TranscriptGradeInput {
  toolCallCount: number;
  maxToolCalls: number;
  repeatedSameToolCalls: number;
  spans?: readonly OtelSpanRecord[];
  maxTokenBudget?: number;
}

export interface TranscriptGradeResult {
  passed: boolean;
  withinToolCeiling: boolean;
  noSilentRetryLoop: boolean;
  withinTokenBudget: boolean;
  deduplicatedTokens: number;
  cacheHitRate: number;
  warnings: string[];
}

export function gradeTranscript(input: TranscriptGradeInput): TranscriptGradeResult {
  const warnings: string[] = [];
  const withinToolCeiling = input.toolCallCount <= input.maxToolCalls;
  if (!withinToolCeiling) {
    warnings.push(`Tool calls (${input.toolCallCount}) exceeded ceiling (${input.maxToolCalls})`);
  }

  const noSilentRetryLoop = input.repeatedSameToolCalls <= 3;
  if (!noSilentRetryLoop) {
    warnings.push(`Detected silent retry loop (${input.repeatedSameToolCalls} repeated calls)`);
  }

  let deduplicatedTokens = 0;
  let cacheHitRate = 0;
  if (input.spans && input.spans.length > 0) {
    const summary = summarizeTraceTokens(input.spans);
    deduplicatedTokens = summary.totalTokens;
    cacheHitRate = summary.cacheHitRate;
  }

  const withinTokenBudget =
    input.maxTokenBudget === undefined || deduplicatedTokens <= input.maxTokenBudget;
  if (!withinTokenBudget) {
    warnings.push(`Token spend (${deduplicatedTokens}) exceeded budget (${input.maxTokenBudget})`);
  }

  return {
    passed: withinToolCeiling && noSilentRetryLoop && withinTokenBudget,
    withinToolCeiling,
    noSilentRetryLoop,
    withinTokenBudget,
    deduplicatedTokens,
    cacheHitRate,
    warnings,
  };
}

/**
 * Probability that at least 1 of k trials succeeds:
 * 1 - comb(n - c, k) / comb(n, k) when n === k simplifies cleanly to c > 0 ? 1 : 0,
 * and for general n, c, k uses exact combinatorial formula without overflow.
 */
export function computePassAtK(passedTrials: number, totalTrials: number, k: number): number {
  if (totalTrials <= 0 || k <= 0) return 0;
  const c = Math.max(0, Math.min(passedTrials, totalTrials));
  if (c === 0) return 0;
  const kk = Math.min(k, totalTrials);
  if (totalTrials - c < kk) return 1;

  let probAllFail = 1;
  for (let i = 0; i < kk; i++) {
    probAllFail *= (totalTrials - c - i) / (totalTrials - i);
  }
  return Number((1 - probAllFail).toFixed(4));
}

/**
 * Probability that ALL k independent trials succeed (`(p)^k` reliability bar for customer-facing agents).
 */
export function computePassHatK(passedTrials: number, totalTrials: number, k: number): number {
  if (totalTrials <= 0 || k <= 0) return 0;
  const p = Math.max(0, Math.min(1, passedTrials / totalTrials));
  return Number(Math.pow(p, k).toFixed(4));
}
