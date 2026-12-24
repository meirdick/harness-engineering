import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import {
  appendJourneyMilestone,
  readProfile,
  saveProfile,
  type AgentCliName,
  type CourseProfile,
  type ObservabilityTrack,
} from "../state.js";
import { ask, confirm, makeUi, table, type Ui } from "../ui.js";
import { startUiServer } from "../ui-server.js";
import { detectInstalledAgentClis, runCoach } from "./coach.js";
import { runDoctor, type DoctorReport } from "./doctor.js";

export interface InitOptions {
  handle?: string;
  track?: ObservabilityTrack;
  agent?: AgentCliName;
  journal?: boolean;
  yes?: boolean;
  launchUi?: boolean;
  noUi?: boolean;
  port?: number;
}

function commandExists(bin: string): boolean {
  try {
    execFileSync("which", [bin], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function stripJsonComments(raw: string): string {
  return raw.replace(/^\s*\/\/.*$/gm, "");
}

function tryFixWranglerOtlp(cwd: string): boolean {
  const wranglerPath = resolve(cwd, "wrangler.jsonc");
  if (!existsSync(wranglerPath)) return false;
  try {
    const parsed = JSON.parse(stripJsonComments(readFileSync(wranglerPath, "utf8"))) as Record<string, unknown>;
    if (parsed.observability && typeof parsed.observability === "object" && "agents" in parsed.observability) {
      delete (parsed.observability as Record<string, unknown>).agents;
    }
    if (!parsed.otlp || typeof parsed.otlp !== "object" || !("binding" in parsed.otlp)) {
      parsed.otlp = { binding: "OTLP" };
    }
    writeFileSync(wranglerPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
    return true;
  } catch {
    return false;
  }
}

async function runSilentDoctor(cwd: string): Promise<DoctorReport> {
  const silent = makeUi({ json: true, nonInteractive: true });
  silent.result = () => {};
  return runDoctor(silent, cwd);
}

function printDoctorTable(ui: Ui, report: DoctorReport): void {
  ui.out("\nEnvironment Check (doctor):");
  ui.out(
    table(
      ["Status", "Check", "Detail"],
      report.checks.map((c) => [
        c.status,
        c.name,
        c.fix && c.status !== "PASS" ? `${c.detail} (fix: ${c.fix})` : c.detail,
      ]),
    ),
  );
  ui.out(
    `Summary: ${report.summary.PASS} PASS, ${report.summary.INFO} INFO, ${report.summary.WARN} WARN, ${report.summary.FAIL} FAIL`,
  );
}

export async function runInit(ui: Ui, opts: InitOptions = {}, cwd = process.cwd()): Promise<CourseProfile> {
  const existing = readProfile(cwd);
  const detectedAgents = detectInstalledAgentClis();
  let handle = opts.handle ?? existing.handle;
  let track: ObservabilityTrack = opts.track ?? existing.observabilityTrack;
  let preferredAgent: AgentCliName =
    opts.agent ?? existing.preferredAgent ?? detectedAgents[0] ?? "claude";
  let journalOptIn = opts.journal ?? existing.journalOptIn;
  const interactive = !ui.nonInteractive && !ui.json && process.stdin.isTTY;

  if (interactive && !opts.yes) {
    ui.step("Configuring AI-First Harness Engineering setup (Stage 0)...");
    handle = await ask("GitHub / builder handle for showcase attribution", handle);
    const detectedHint =
      detectedAgents.length > 0 ? ` [detected: ${detectedAgents.join(", ")}]` : "";
    const agentAnswer = (
      await ask(
        `Default AI coding agent coach (claude / opencode / pi / codex / gemini / ide)${detectedHint}`,
        preferredAgent,
      )
    ).toLowerCase();
    if (
      agentAnswer === "claude" ||
      agentAnswer === "opencode" ||
      agentAnswer === "pi" ||
      agentAnswer === "codex" ||
      agentAnswer === "gemini" ||
      agentAnswer === "ide"
    ) {
      preferredAgent = agentAnswer;
    }
    const trackAnswer = (
      await ask("Observability backend track (braintrust / langfuse / local)", track)
    ).toLowerCase();
    if (trackAnswer === "braintrust" || trackAnswer === "langfuse" || trackAnswer === "local") {
      track = trackAnswer;
    }
    journalOptIn = await confirm(
      "Opt in to local Build-in-Public milestone journaling (.course/journey.json)?",
      journalOptIn,
    );
  }

  const now = new Date().toISOString();
  const profile: CourseProfile = {
    handle,
    observabilityTrack: track,
    preferredAgent,
    journalOptIn,
    initializedAt: existing.initializedAt || now,
    updatedAt: now,
  };
  saveProfile(profile, cwd);

  const devVarsExample = resolve(cwd, ".dev.vars.example");
  const devVars = resolve(cwd, ".dev.vars");
  let createdDevVars = false;
  if (existsSync(devVarsExample) && !existsSync(devVars)) {
    copyFileSync(devVarsExample, devVars);
    createdDevVars = true;
  }

  // Run environment doctor and attempt safe automatic fixes for common setup issues.
  if (!ui.json) {
    ui.step("Running environment checks (doctor)...");
  }
  let doctorReport = await runSilentDoctor(cwd);
  const autoFixes: string[] = [];

  if (!doctorReport.ok && interactive) {
    const failedPackages = doctorReport.checks.find(
      (c) => c.name === "course-packages" && c.status === "FAIL",
    );
    if (failedPackages && existsSync(resolve(cwd, "package.json"))) {
      const shouldInstall = opts.yes
        ? true
        : await confirm("Missing npm packages detected. Run `npm install` now?", true);
      if (shouldInstall) {
        ui.step("Installing dependencies with `npm install`...");
        try {
          execFileSync("npm", ["install"], { cwd, stdio: "inherit" });
          autoFixes.push("Installed missing npm packages via `npm install`");
        } catch (err) {
          ui.warn(`npm install failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    const failedWrangler = doctorReport.checks.find(
      (c) => c.name === "wrangler-otlp" && c.status === "FAIL",
    );
    if (failedWrangler && existsSync(resolve(cwd, "wrangler.jsonc"))) {
      const shouldFixWrangler = opts.yes
        ? true
        : await confirm(
            "wrangler.jsonc failed OTLP binding validation. Patch it to use top-level `otlp: { binding: \"OTLP\" }`?",
            true,
          );
      if (shouldFixWrangler && tryFixWranglerOtlp(cwd)) {
        autoFixes.push("Patched wrangler.jsonc with top-level OTLP binding");
      }
    }

    if (autoFixes.length > 0) {
      ui.step("Re-running environment checks after fixes...");
      doctorReport = await runSilentDoctor(cwd);
    }
  }

  if (journalOptIn) {
    appendJourneyMilestone(
      {
        timestamp: now,
        event: "course.init",
        summary: `Initialized course workspace on '${track}' observability track (doctor=${doctorReport.ok ? "PASS" : "FAIL"}).`,
        metrics: {
          node: process.versions.node,
          doctorPassed: doctorReport.ok,
          gitAvailable: commandExists("git"),
          ghAvailable: commandExists("gh"),
        },
      },
      cwd,
    );
  }

  const summary = {
    ok: true,
    profile,
    createdDevVars,
    autoFixes,
    doctor: doctorReport,
    toolchain: {
      node: process.versions.node,
      git: commandExists("git"),
      gh: commandExists("gh"),
      wrangler: existsSync(resolve(cwd, "node_modules/.bin/wrangler")) || commandExists("wrangler"),
      cf: commandExists("cf"),
    },
  };

  if (ui.json) {
    ui.result(summary);
    return profile;
  }

  ui.out("\nInitialized .course/profile.json");
  ui.out(
    table(
      ["Setting", "Value"],
      [
        ["Handle", profile.handle],
        ["Default AI Coach Agent", `${profile.preferredAgent ?? "claude"}${detectedAgents.length > 0 ? ` (detected: ${detectedAgents.join(", ")})` : ""}`],
        ["Observability Track", profile.observabilityTrack],
        ["Build-in-Public Journal", profile.journalOptIn ? "enabled (.course/journey.json)" : "disabled"],
        [".dev.vars scaffold", createdDevVars ? "created from .dev.vars.example" : "already exists"],
      ],
    ),
  );

  if (autoFixes.length > 0) {
    ui.out("\nAuto-fixes applied:");
    for (const fix of autoFixes) {
      ui.out(`  - ${fix}`);
    }
  }

  printDoctorTable(ui, doctorReport);

  const remainingFails = doctorReport.checks.filter((c) => c.status === "FAIL");
  if (remainingFails.length > 0) {
    ui.out("\nAction required before starting Module 1:");
    for (const c of remainingFails) {
      ui.out(`  - [${c.name}] ${c.detail}${c.fix ? ` -> ${c.fix}` : ""}`);
    }
  }

  // Offer to launch the local Web UI (default: yes in interactive TTY sessions).
  const port = opts.port ?? 4310;
  let shouldStartUi = false;
  if (opts.noUi) {
    shouldStartUi = false;
  } else if (opts.launchUi) {
    shouldStartUi = true;
  } else if (interactive) {
    ui.out("");
    shouldStartUi = await confirm(
      `Start the local course guide UI at http://localhost:${port} now?`,
      true,
    );
  }

  if (shouldStartUi) {
    const srv = await startUiServer({ port, cwd });
    ui.out(`\nCourse guide running at http://${srv.host}:${srv.port}`);
    ui.out("Press Ctrl+C to stop.");
    await new Promise<void>((resolveStop) => {
      const stop = () => {
        void srv.close().then(() => resolveStop());
      };
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
  } else {
    if (
      interactive &&
      !opts.noUi &&
      preferredAgent !== "ide" &&
      detectedAgents.includes(preferredAgent)
    ) {
      const launchCoachNow = await confirm(
        `Launch '${preferredAgent}' as your interactive AI Course Coach right now?`,
        false,
      );
      if (launchCoachNow) {
        runCoach(ui, { agent: preferredAgent, mode: "guide" }, cwd);
        return profile;
      }
    }
    ui.out("\nSetup complete. Your AI-first workflow commands:");
    ui.out(`  - \`npm run coach\` -> Launch '${preferredAgent}' (or print prompt) to guide you through Module 1`);
    ui.out("  - `npm run demo`  -> Run the working-but-flawed live agent right now");
    ui.out("  - `npm run ui`    -> Open the Guided Path & Live Agent Lab (http://localhost:4310)");
  }

  return profile;
}
