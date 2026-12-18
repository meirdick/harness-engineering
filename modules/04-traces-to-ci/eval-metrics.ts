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
 * TODO (Module 4): Grade an agent transcript for tool ceilings, silent retry loops (> 3 repeated calls),
 * and deduplicated token budgets (using `summarizeTraceTokens` when `input.spans` is provided).
 *
 * See: modules/04-traces-to-ci/LAB.md
 * Compare reference: git show solution:modules/04-traces-to-ci/eval-metrics.ts
 */
export function gradeTranscript(_input: TranscriptGradeInput): TranscriptGradeResult {
  // TODO: Enforce toolCallCount <= maxToolCalls, repeatedSameToolCalls <= 3, and maxTokenBudget.
  return {
    passed: false,
    withinToolCeiling: false,
    noSilentRetryLoop: false,
    withinTokenBudget: false,
    deduplicatedTokens: 0,
    cacheHitRate: 0,
    warnings: ["TODO: Implement gradeTranscript() in modules/04-traces-to-ci/eval-metrics.ts"],
  };
}

/**
 * TODO (Module 4): Probability that at least 1 of k trials succeeds (`pass@k`):
 * 1 - comb(n - c, k) / comb(n, k), rounded to 4 decimal places.
 */
export function computePassAtK(_passedTrials: number, _totalTrials: number, _k: number): number {
  // TODO: Implement pass@k without factorial overflow.
  return 0;
}

/**
 * TODO (Module 4): Probability that ALL k independent trials succeed (`pass^k` = (c / n)^k),
 * rounded to 4 decimal places.
 */
export function computePassHatK(_passedTrials: number, _totalTrials: number, _k: number): number {
  // TODO: Implement pass^k.
  return 0;
}
