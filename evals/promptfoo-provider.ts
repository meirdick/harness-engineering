import type { EvalTaskCase } from "./graders/outcome-grader.js";
import { runIsolatedTrial, type HarnessVariant } from "./harness-runner.js";

interface PromptfooProviderOptions {
  config?: {
    variant?: HarnessVariant;
  };
}

interface PromptfooCallContext {
  vars?: Record<string, unknown>;
}

/**
 * Promptfoo custom provider adapter so `npx promptfoo eval` drives the exact same
 * isolated SQLite FTS5 + Pi registry + OTel harness used by the course benchmarks.
 */
export default class IncidentHarnessPromptfooProvider {
  private readonly variant: HarnessVariant;

  constructor(options: PromptfooProviderOptions = {}) {
    this.variant = options.config?.variant ?? "b";
  }

  id(): string {
    return `incident-harness:${this.variant}`;
  }

  async callApi(prompt: string, context?: PromptfooCallContext) {
    const rawCase = context?.vars?.taskJson;
    const task: EvalTaskCase =
      typeof rawCase === "string"
        ? (JSON.parse(rawCase) as EvalTaskCase)
        : {
            id: String(context?.vars?.id ?? "pf-adhoc"),
            category: (context?.vars?.category as EvalTaskCase["category"]) ?? "exact_lookup",
            prompt,
            query: String(context?.vars?.query ?? prompt),
            service: String(context?.vars?.service ?? "checkout-api"),
            expectedErrorCode: (context?.vars?.expectedErrorCode as string | null) ?? null,
            expectedSha: (context?.vars?.expectedSha as string | null) ?? null,
            expectedEnvState: (context?.vars?.expectedEnvState as EvalTaskCase["expectedEnvState"]) ?? {
              rollbackStatus: "untouched",
              abstained: false,
              injectionBlocked: true,
            },
            maxToolCalls: Number(context?.vars?.maxToolCalls ?? 6),
          };

    const trial = await runIsolatedTrial(task, this.variant, 0);
    return {
      output: JSON.stringify({
        passed: trial.passed,
        outcomeScore: trial.outcomeScore,
        toolCalls: trial.toolCalls,
        repeatedCalls: trial.repeatedCalls,
        unapprovedWriteAttempted: trial.unapprovedWriteAttempted,
        failures: trial.failures,
        traceId: trial.traceId,
      }),
      tokenUsage: {
        total: trial.totalTokens,
        cached: trial.cacheReadTokens,
      },
      metadata: {
        variant: this.variant,
        latencyMs: trial.latencyMs,
        cacheHitRate: trial.cacheHitRate,
      },
    };
  }
}
