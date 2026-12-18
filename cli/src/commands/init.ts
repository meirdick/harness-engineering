import { copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import {
  appendJourneyMilestone,
  readProfile,
  saveProfile,
  type CourseProfile,
  type ObservabilityTrack,
} from "../state.js";
import { ask, confirm, table, type Ui } from "../ui.js";

export interface InitOptions {
  handle?: string;
  track?: ObservabilityTrack;
  journal?: boolean;
  yes?: boolean;
}

function commandExists(bin: string): boolean {
  try {
    execFileSync("which", [bin], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export async function runInit(ui: Ui, opts: InitOptions = {}, cwd = process.cwd()): Promise<CourseProfile> {
  const existing = readProfile(cwd);
  let handle = opts.handle ?? existing.handle;
  let track: ObservabilityTrack = opts.track ?? existing.observabilityTrack;
  let journalOptIn = opts.journal ?? existing.journalOptIn;

  if (!ui.nonInteractive && !opts.yes && process.stdin.isTTY) {
    ui.step("Configuring Production AI Agent Engineering course workspace...");
    handle = await ask("GitHub / builder handle for showcase attribution", handle);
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

  if (journalOptIn) {
    appendJourneyMilestone(
      {
        timestamp: now,
        event: "course.init",
        summary: `Initialized course workspace on '${track}' observability track.`,
        metrics: {
          node: process.versions.node,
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
  } else {
    ui.out("\nInitialized .course/profile.json");
    ui.out(
      table(
        ["Setting", "Value"],
        [
          ["Handle", profile.handle],
          ["Observability Track", profile.observabilityTrack],
          ["Build-in-Public Journal", profile.journalOptIn ? "enabled (.course/journey.json)" : "disabled"],
          [".dev.vars scaffold", createdDevVars ? "created from .dev.vars.example" : "already exists"],
        ],
      ),
    );
    ui.out("\nNext steps:");
    ui.out("  1. Run `npm run doctor` to verify SQLite FTS5, OTLP Wrangler bindings & packages.");
    ui.out("  2. Run `npm run check` to verify Module 1-4 workproducts.");
    ui.out("  3. Run `npm run ui` to open the Course Reader & Workbench on http://localhost:4310");
  }

  return profile;
}
