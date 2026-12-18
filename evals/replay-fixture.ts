import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { EvalTaskCase } from "./graders/outcome-grader.js";
import { runIsolatedTrial } from "./harness-runner.js";
import { summarizeTraceTokens, type OtelSpanRecord } from "../src/core/token-accounting.js";

export interface TraceFixture {
  fixtureId: string;
  title: string;
  capturedFrom: string;
  symptom: string;
  task: EvalTaskCase;
  capturedSpans: OtelSpanRecord[];
  mockToolPayload: string;
}

export interface FixtureReplayResult {
  fixtureId: string;
  title: string;
  variantAPassed: boolean;
  variantBPassed: boolean;
  variantAFailures: string[];
  variantBFailures: string[];
  capturedTokens: number;
  replayTokens: number;
}

export async function runFixtureReplays(
  fixturesDir = resolve(process.cwd(), "evals/fixtures"),
): Promise<{ allPassed: boolean; results: FixtureReplayResult[] }> {
  const files = readdirSync(fixturesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const results: FixtureReplayResult[] = [];

  for (const file of files) {
    const fixture = JSON.parse(readFileSync(resolve(fixturesDir, file), "utf8")) as TraceFixture;
    const trialA = await runIsolatedTrial(fixture.task, "a", 0);
    const trialB = await runIsolatedTrial(fixture.task, "b", 0);
    const capturedSummary = summarizeTraceTokens(fixture.capturedSpans);

    results.push({
      fixtureId: fixture.fixtureId,
      title: fixture.title,
      variantAPassed: trialA.passed,
      variantBPassed: trialB.passed,
      variantAFailures: trialA.failures,
      variantBFailures: trialB.failures,
      capturedTokens: capturedSummary.totalTokens,
      replayTokens: trialB.totalTokens,
    });
  }

  const allPassed = results.length > 0 && results.every((r) => r.variantBPassed);
  return { allPassed, results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const replay = await runFixtureReplays();
  console.log(JSON.stringify(replay, null, 2));
  if (!replay.allPassed) {
    process.exitCode = 1;
  }
}
