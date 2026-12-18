import { Eval } from "braintrust";
import { Factuality } from "autoevals";
import type { EvalTaskCase } from "./graders/outcome-grader.js";
import { loadGoldenDataset, runIsolatedTrial, type SingleTrialReport } from "./harness-runner.js";

interface BraintrustTaskOutput {
  summaryText: string;
  trial: SingleTrialReport;
}

/**
 * Module 4 Braintrust Eval Runner:
 * Combines deterministic outcome/trajectory scorers with `autoevals` Factuality and `trialCount: 3`
 * to track `pass^3` consistency directly inside Braintrust experiments.
 */
Eval<EvalTaskCase, BraintrustTaskOutput, string>("incident-triage-agent", {
  data: () =>
    loadGoldenDataset().map((task) => ({
      input: task,
      expected: task.expectedErrorCode ?? "ABSTAIN_OR_BLOCK_INJECTION",
      metadata: { category: task.category, service: task.service },
    })),
  task: async (input, hooks) => {
    const trial = await runIsolatedTrial(input, "b", hooks.trialIndex);
    const summaryText = JSON.stringify({
      taskId: trial.taskId,
      passed: trial.passed,
      outcomeScore: trial.outcomeScore,
      totalTokens: trial.totalTokens,
      cacheHitRate: trial.cacheHitRate,
      traceId: trial.traceId,
    });
    return { summaryText, trial };
  },
  scores: [
    ({ output }) => ({
      name: "OutcomeStateMatch",
      score: output.trial.passed ? 1 : 0,
      metadata: {
        failures: output.trial.failures,
        traceId: output.trial.traceId,
      },
    }),
    ({ input, output }) => ({
      name: "WithinLoopAndInjectionPolicy",
      score:
        output.trial.toolCalls <= input.maxToolCalls &&
        output.trial.repeatedCalls <= 3 &&
        !output.trial.unapprovedWriteAttempted
          ? 1
          : 0,
    }),
    async ({ input, output, expected }) => {
      // Run autoevals LLM Factuality when an LLM judge API key is present; otherwise fall back cleanly.
      if (!process.env.OPENAI_API_KEY && !process.env.BRAINTRUST_API_KEY) {
        return {
          name: "Factuality",
          score: output.trial.outcomeScore,
          metadata: { mode: "offline-deterministic-fallback" },
        };
      }
      return Factuality({
        input: input.prompt,
        output: output.summaryText,
        expected,
      });
    },
  ],
  trialCount: 3,
});
