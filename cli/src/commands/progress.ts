import { hasProfile, readProfile, readProgress } from "../state.js";
import { table, type Ui } from "../ui.js";

export interface StageProgressSummary {
  stage: string;
  title: string;
  status: "DONE" | "IN PROGRESS" | "NOT STARTED";
  detail: string;
  nextCommand: string;
}

export interface ProgressReport {
  handle: string;
  observabilityTrack: string;
  percentComplete: number;
  stagesDone: number;
  stagesTotal: number;
  updatedAt: string;
  nextStep: string;
  stages: StageProgressSummary[];
}

function progressBar(pct: number, width = 20): string {
  const filled = Math.round((pct / 100) * width);
  return `[${"#".repeat(filled)}${"-".repeat(Math.max(0, width - filled))}] ${pct}%`;
}

export function runProgress(ui: Ui, cwd = process.cwd()): ProgressReport {
  const profile = readProfile(cwd);
  const profileReady = hasProfile(cwd);
  const progress = readProgress(cwd);
  const steps = progress.completedSteps ?? {};

  const s0Doctor = Boolean(steps["s0-doctor"]);
  const s0Done = profileReady && s0Doctor;
  const s0Status: StageProgressSummary["status"] = s0Done
    ? "DONE"
    : profileReady || s0Doctor
      ? "IN PROGRESS"
      : "NOT STARTED";

  const moduleMeta: Array<{ id: "1" | "2" | "3" | "4"; title: string; lab: string }> = [
    { id: "1", title: "Safe Harness Architecture and Eval-First Design", lab: "modules/01-safe-harness/LAB.md" },
    { id: "2", title: "Stateful Execution, Exact Search, and Edge Tracing", lab: "modules/02-state-search-tracing/LAB.md" },
    { id: "3", title: "Cross-Boundary Tracing, Token Accounting, and Tool Context", lab: "modules/03-tracing-token-math/LAB.md" },
    { id: "4", title: "Production Traces to Automated CI Regression Tests", lab: "modules/04-traces-to-ci/LAB.md" },
  ];

  const stages: StageProgressSummary[] = [
    {
      stage: "Stage 0",
      title: "Setup",
      status: s0Status,
      detail: `profile=${profileReady ? "ready" : "missing"}, doctor=${s0Doctor ? "passed" : "not run"}`,
      nextCommand: !profileReady ? "npm run init" : "npm run doctor",
    },
  ];

  for (const m of moduleMeta) {
    const rec = progress.modules[m.id];
    const passed = Boolean(rec?.passed);
    const passedCount = rec ? rec.checks.filter((c) => c.passed).length : 0;
    const totalCount = rec ? rec.checks.length : 0;
    const status: StageProgressSummary["status"] = passed
      ? "DONE"
      : rec
        ? "IN PROGRESS"
        : "NOT STARTED";
    stages.push({
      stage: `Module ${m.id}`,
      title: m.title,
      status,
      detail: rec
        ? `${passedCount}/${totalCount} checks passed (${rec.checkedAt.slice(0, 10)})`
        : `Not checked yet — open ${m.lab}`,
      nextCommand: `npm run check -- ${m.id}`,
    });
  }

  const allModsDone = (["1", "2", "3", "4"] as const).every((id) => progress.modules[id]?.passed);
  const broadcastDone = Boolean(steps["m4-broadcast"]);
  const capDone = allModsDone && broadcastDone;
  stages.push({
    stage: "Capstone",
    title: "Verification, Case Study, and Technical Walkthrough",
    status: capDone ? "DONE" : broadcastDone ? "IN PROGRESS" : "NOT STARTED",
    detail: capDone
      ? "All modules verified & showcase/ generated"
      : broadcastDone
        ? "showcase/ generated; finish remaining module checks"
        : "Run full gate & npm run broadcast",
    nextCommand: allModsDone ? "npm run broadcast" : "npm run check",
  });

  const stagesDone = stages.filter((s) => s.status === "DONE").length;
  const percentComplete = Math.round((stagesDone / stages.length) * 100);
  const firstIncomplete = stages.find((s) => s.status !== "DONE");
  const nextStep = firstIncomplete
    ? `${firstIncomplete.stage}: run \`${firstIncomplete.nextCommand}\``
    : "Course complete! Review docs/RUBRIC.md or run `npm run broadcast`.";

  const report: ProgressReport = {
    handle: profile.handle,
    observabilityTrack: profile.observabilityTrack,
    percentComplete,
    stagesDone,
    stagesTotal: stages.length,
    updatedAt: progress.updatedAt || "not started",
    nextStep,
    stages,
  };

  if (ui.json) {
    ui.result(report);
  } else {
    ui.out(`\nCourse Progress — @${report.handle} (${report.observabilityTrack})`);
    ui.out(`${progressBar(report.percentComplete)}  (${report.stagesDone}/${report.stagesTotal} stages complete)\n`);
    ui.out(
      table(
        ["Stage", "Status", "Title", "Detail"],
        stages.map((s) => [s.stage, s.status, s.title, s.detail]),
      ),
    );
    ui.out(`\nNext step: ${report.nextStep}`);
  }

  return report;
}
