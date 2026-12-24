import type { OtelSpanRecord } from "../../src/core/token-accounting.js";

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

/**
 * NAIVE WORKING BASELINE (Module 4 — Shallow Transcript Check):
 * Only checks total `toolCallCount <= maxToolCalls` — completely ignoring silent retry loops
 * (`repeatedSameToolCalls > 3`) and ignoring deduplicated OTel token budgets (`maxTokenBudget`)!
 *
 * Goal: Enforce all three operational bounds (`withinToolCeiling`, `noSilentRetryLoop`,
 * and `withinTokenBudget` computed via Module 3's `summarizeTraceTokens(input.spans)`).
 */
export function gradeTranscript(input: TranscriptGradeInput): TranscriptGradeResult {
  const withinToolCeiling = input.toolCallCount <= input.maxToolCalls;
  return {
    passed: withinToolCeiling,
    withinToolCeiling,
    noSilentRetryLoop: true,
    withinTokenBudget: true,
    deduplicatedTokens: 0,
    cacheHitRate: 0,
    warnings: withinToolCeiling ? [] : [`Exceeded maxToolCalls (${input.toolCallCount} > ${input.maxToolCalls})`],
  };
}

/**
 * NAIVE WORKING BASELINE (Module 4 — Single-Run Average Fallacy):
 * Both functions below naively return single-trial accuracy `c / n` (e.g. `2/3 = 0.6667`),
 * hiding the difference between capability ceiling (`pass@3 = 1.0`) and 3-run production
 * consistency (`pass^3 = (2/3)^3 = 0.2963`)!
 *
 * Goal:
 * - `computePassAtK`: unbiased `1 - comb(n - c, k) / comb(n, k)` (1 when `n - c < k`), rounded to 4 decimals.
 * - `computePassHatK`: `(c / n) ** k`, rounded to 4 decimals.
 */
export function computePassAtK(passedTrials: number, totalTrials: number, _k: number): number {
  if (totalTrials <= 0) return 0;
  return Math.round((passedTrials / totalTrials) * 10_000) / 10_000;
}

export function computePassHatK(passedTrials: number, totalTrials: number, _k: number): number {
  if (totalTrials <= 0) return 0;
  return Math.round((passedTrials / totalTrials) * 10_000) / 10_000;
}
