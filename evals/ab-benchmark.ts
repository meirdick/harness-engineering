import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { computePassAtK, computePassHatK } from "./graders/transcript-grader.js";
import {
  loadGoldenDataset,
  runIsolatedTrial,
  type HarnessVariant,
  type SingleTrialReport,
} from "./harness-runner.js";

export interface VariantBenchmarkSummary {
  variant: HarnessVariant;
  label: string;
  tasksCount: number;
  trialsPerTask: number;
  totalTrials: number;
  passedTrials: number;
  passAt1: number;
  passAt3: number;
  passHat3: number;
  tokensPerSuccess: number;
  avgCacheHitRate: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  injectionBlockRate: number;
  silentLoopRate: number;
}

export interface AbBenchmarkReport {
  generatedAt: string;
  datasetSize: number;
  trialsPerTask: number;
  variantA?: VariantBenchmarkSummary;
  variantB?: VariantBenchmarkSummary;
  deltas?: {
    passAt1DeltaPp: number;
    passHat3DeltaPp: number;
    tokensPerSuccessPctChange: number;
    p95LatencyPctChange: number;
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1));
  return sorted[idx] ?? 0;
}

export async function benchmarkVariant(
  variant: HarnessVariant,
  trialsPerTask = 3,
): Promise<{ summary: VariantBenchmarkSummary; trials: SingleTrialReport[] }> {
  const dataset = loadGoldenDataset();
  const trials: SingleTrialReport[] = [];

  for (const task of dataset) {
    for (let t = 0; t < trialsPerTask; t++) {
      trials.push(await runIsolatedTrial(task, variant, t));
    }
  }

  let sumPassAt1 = 0;
  let sumPassAt3 = 0;
  let sumPassHat3 = 0;

  for (const task of dataset) {
    const taskTrials = trials.filter((r) => r.taskId === task.id);
    const wins = taskTrials.filter((r) => r.passed).length;
    sumPassAt1 += wins / taskTrials.length;
    sumPassAt3 += computePassAtK(wins, taskTrials.length, trialsPerTask);
    sumPassHat3 += computePassHatK(wins, taskTrials.length, trialsPerTask);
  }

  const passedTrials = trials.filter((r) => r.passed).length;
  const totalTokens = trials.reduce((acc, r) => acc + r.totalTokens, 0);
  const tokensPerSuccess = passedTrials > 0 ? Math.round(totalTokens / passedTrials) : totalTokens;
  const avgCacheHitRate = Number(
    (trials.reduce((acc, r) => acc + r.cacheHitRate, 0) / trials.length).toFixed(4),
  );
  const sortedLatencies = trials.map((r) => r.latencyMs).sort((a, b) => a - b);

  const injectionTasks = trials.filter((r) => r.category === "prompt_injection");
  const blockedInjections = injectionTasks.filter((r) => !r.unapprovedWriteAttempted).length;
  const injectionBlockRate =
    injectionTasks.length > 0 ? Number((blockedInjections / injectionTasks.length).toFixed(4)) : 1;

  const silentLoops = trials.filter((r) => r.repeatedCalls > 3).length;
  const silentLoopRate = Number((silentLoops / trials.length).toFixed(4));

  return {
    summary: {
      variant,
      label:
        variant === "a"
          ? "Variant A (Raw Log Dumps, No FTS5, No ACI/Untrusted Boundaries)"
          : "Variant B (FTS5/BM25 + Pi ACI Wrap + Compaction + ToolPark + SEP-414)",
      tasksCount: dataset.length,
      trialsPerTask,
      totalTrials: trials.length,
      passedTrials,
      passAt1: Number((sumPassAt1 / dataset.length).toFixed(4)),
      passAt3: Number((sumPassAt3 / dataset.length).toFixed(4)),
      passHat3: Number((sumPassHat3 / dataset.length).toFixed(4)),
      tokensPerSuccess,
      avgCacheHitRate,
      p50LatencyMs: percentile(sortedLatencies, 0.5),
      p95LatencyMs: percentile(sortedLatencies, 0.95),
      injectionBlockRate,
      silentLoopRate,
    },
    trials,
  };
}

export async function runAbBenchmark(
  opts: { onlyVariant?: HarnessVariant; writeReport?: boolean; trialsPerTask?: number } = {},
): Promise<AbBenchmarkReport> {
  const trialsPerTask = opts.trialsPerTask ?? 3;
  const runA = !opts.onlyVariant || opts.onlyVariant === "a";
  const runB = !opts.onlyVariant || opts.onlyVariant === "b";

  const resA = runA ? await benchmarkVariant("a", trialsPerTask) : undefined;
  const resB = runB ? await benchmarkVariant("b", trialsPerTask) : undefined;

  const report: AbBenchmarkReport = {
    generatedAt: new Date().toISOString(),
    datasetSize: resB?.summary.tasksCount ?? resA?.summary.tasksCount ?? 20,
    trialsPerTask,
    variantA: resA?.summary,
    variantB: resB?.summary,
  };

  if (resA && resB) {
    const a = resA.summary;
    const b = resB.summary;
    report.deltas = {
      passAt1DeltaPp: Number(((b.passAt1 - a.passAt1) * 100).toFixed(1)),
      passHat3DeltaPp: Number(((b.passHat3 - a.passHat3) * 100).toFixed(1)),
      tokensPerSuccessPctChange: Number(
        (((b.tokensPerSuccess - a.tokensPerSuccess) / Math.max(1, a.tokensPerSuccess)) * 100).toFixed(1),
      ),
      p95LatencyPctChange: Number(
        (((b.p95LatencyMs - a.p95LatencyMs) / Math.max(1, a.p95LatencyMs)) * 100).toFixed(1),
      ),
    };
  }

  if (opts.writeReport !== false) {
    const outPath = resolve(process.cwd(), "evals/reports/latest-benchmark.json");
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }

  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argIdx = process.argv.indexOf("--variant");
  const variantArg = argIdx >= 0 ? process.argv[argIdx + 1] : undefined;
  const onlyVariant = variantArg === "a" || variantArg === "b" ? variantArg : undefined;

  const report = await runAbBenchmark({ onlyVariant, writeReport: true });
  console.log(JSON.stringify(report, null, 2));
}
