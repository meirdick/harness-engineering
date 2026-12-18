import { buildLangfuseOtlpConfig } from "../src/claude-client/traced-runner.js";
import { loadGoldenDataset, runIsolatedTrial } from "./harness-runner.js";

export interface LangfuseExperimentItem {
  taskId: string;
  traceId: string;
  passed: boolean;
  outcomeScore: number;
  totalTokens: number;
  cacheHitRate: number;
  latencyMs: number;
}

export interface LangfuseExperimentSummary {
  datasetName: string;
  experimentName: string;
  otlpEndpoint: string;
  totalItems: number;
  passRate: number;
  avgTokens: number;
  items: LangfuseExperimentItem[];
}

/**
 * Self-hosted Open-Source Langfuse Alternative for Module 4:
 * Runs the identical golden + regression dataset locally and prepares OTLP trace linkage
 * (`LANGFUSE_BASE_URL/api/public/otel/v1/traces`) + optional Langfuse Dataset Run upload.
 */
export async function runLangfuseTrackExperiment(opts: {
  datasetName?: string;
  experimentName?: string;
  uploadToApi?: boolean;
} = {}): Promise<LangfuseExperimentSummary> {
  const datasetName = opts.datasetName ?? "incident-triage-regressions";
  const experimentName = opts.experimentName ?? `pi-variant-b-${Date.now()}`;
  const otlp = buildLangfuseOtlpConfig();
  const tasks = loadGoldenDataset();
  const items: LangfuseExperimentItem[] = [];

  for (const task of tasks) {
    const trial = await runIsolatedTrial(task, "b", 0);
    items.push({
      taskId: task.id,
      traceId: trial.traceId,
      passed: trial.passed,
      outcomeScore: trial.outcomeScore,
      totalTokens: trial.totalTokens,
      cacheHitRate: trial.cacheHitRate,
      latencyMs: trial.latencyMs,
    });

    if (opts.uploadToApi && process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) {
      const base = (process.env.LANGFUSE_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
      await fetch(`${base}/api/public/scores`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: otlp.headers.Authorization,
        },
        body: JSON.stringify({
          traceId: trial.traceId,
          name: "OutcomeStateMatch",
          value: trial.passed ? 1 : 0,
          comment: `${datasetName}:${experimentName}:${task.id}`,
        }),
      }).catch(() => undefined);
    }
  }

  const passedCount = items.filter((i) => i.passed).length;
  const avgTokens = Math.round(items.reduce((a, b) => a + b.totalTokens, 0) / Math.max(1, items.length));

  return {
    datasetName,
    experimentName,
    otlpEndpoint: otlp.url,
    totalItems: items.length,
    passRate: Number((passedCount / Math.max(1, items.length)).toFixed(4)),
    avgTokens,
    items,
  };
}
