import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runBroadcast, type ReflectionAnswers } from "./commands/broadcast.js";
import { runCheck } from "./commands/check.js";
import { runDoctor } from "./commands/doctor.js";
import { runFeedback } from "./commands/feedback.js";
import { runInit } from "./commands/init.js";
import { runProgress } from "./commands/progress.js";
import { runStuck } from "./commands/stuck.js";
import { toFailedLine } from "./errors.js";
import type { ObservabilityTrack } from "./state.js";
import { makeUi } from "./ui.js";
import { startUiServer } from "./ui-server.js";

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  const prefix = `${flag}=`;
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function printHelp(): void {
  process.stdout.write(`agent-course — Harness Engineering: Building, Tracing, and Evaluating AI Agents

Commands:
  init       One-step setup: save profile, run doctor, fix common issues, and offer to start the UI
  doctor     Read-only environment, SQLite FTS5, package & OTLP binding checks
  progress   Show saved progress across setup, Modules 1-4, and Capstone (alias: status)
  check      Verify Module 1-4 workproducts ([1|2|3|4|all])
  stuck      Progressive Level 1/2/3 diagnostics ([topic|module] [--reveal])
  broadcast  Generate Build-in-Public Case Study, X Thread, LinkedIn & Interview Talk Track
  feedback   Report a bug or course feedback to GitHub Issues ([--type bug|feedback] [--title "..."] [--submit])
  ui         Launch the stage-by-stage Course Reader & Workbench (default port 4310)

Global Flags:
  --json               Emit machine-readable JSON only to stdout
  --non-interactive    Skip TTY prompts and use defaults / explicit flags
  --help, -h           Show this help message
`);
}

export async function runCli(rawArgs: string[], cwd = process.cwd()): Promise<number> {
  const json = hasFlag(rawArgs, "--json");
  const nonInteractive = hasFlag(rawArgs, "--non-interactive");
  const ui = makeUi({ json, nonInteractive });

  const positional = rawArgs.filter(
    (arg, idx) =>
      !arg.startsWith("-") &&
      !["--handle", "--track", "--port", "--answers-json", "--title", "--type", "--stage", "--body"].includes(rawArgs[idx - 1] ?? ""),
  );
  const cmd = positional[0] ?? "help";

  if (cmd === "help" || hasFlag(rawArgs, "--help") || hasFlag(rawArgs, "-h")) {
    printHelp();
    return 0;
  }

  try {
    if (cmd === "init") {
      const trackArg = getFlagValue(rawArgs, "--track");
      const track: ObservabilityTrack | undefined =
        trackArg === "braintrust" || trackArg === "langfuse" || trackArg === "local"
          ? trackArg
          : undefined;
      const journal = hasFlag(rawArgs, "--no-journal")
        ? false
        : hasFlag(rawArgs, "--journal")
          ? true
          : undefined;

      const portStr = getFlagValue(rawArgs, "--port");
      await runInit(
        ui,
        {
          handle: getFlagValue(rawArgs, "--handle"),
          track,
          journal,
          yes: hasFlag(rawArgs, "--yes"),
          launchUi: hasFlag(rawArgs, "--ui"),
          noUi: hasFlag(rawArgs, "--no-ui"),
          port: portStr ? Number(portStr) : undefined,
        },
        cwd,
      );
      return 0;
    }

    if (cmd === "doctor") {
      const report = await runDoctor(ui, cwd);
      return report.ok ? 0 : 1;
    }

    if (cmd === "progress" || cmd === "status") {
      runProgress(ui, cwd);
      return 0;
    }

    if (cmd === "check") {
      const sub = positional[1] ?? "all";
      if (sub !== "1" && sub !== "2" && sub !== "3" && sub !== "4" && sub !== "all") {
        ui.warn(`Invalid module '${sub}'. Use 1, 2, 3, 4, or all.`);
        return 1;
      }
      const out = await runCheck(ui, sub, cwd);
      return out.ok ? 0 : 1;
    }

    if (cmd === "stuck") {
      const topic = positional[1];
      runStuck(ui, { topic, reveal: hasFlag(rawArgs, "--reveal") }, cwd);
      return 0;
    }

    if (cmd === "broadcast") {
      const answersPath = getFlagValue(rawArgs, "--answers-json");
      let answers: Partial<ReflectionAnswers> | undefined;
      if (answersPath) {
        answers = JSON.parse(readFileSync(resolve(cwd, answersPath), "utf8")) as Partial<ReflectionAnswers>;
      }
      await runBroadcast(ui, { answers }, cwd);
      return 0;
    }

    if (cmd === "feedback") {
      const typeArg = getFlagValue(rawArgs, "--type");
      const type = typeArg === "bug" || typeArg === "feedback" ? typeArg : undefined;
      await runFeedback(
        ui,
        {
          title: getFlagValue(rawArgs, "--title"),
          type,
          stage: getFlagValue(rawArgs, "--stage"),
          body: getFlagValue(rawArgs, "--body"),
          submit: hasFlag(rawArgs, "--submit"),
        },
        cwd,
      );
      return 0;
    }

    if (cmd === "ui") {
      const portStr = getFlagValue(rawArgs, "--port");
      const port = portStr ? Number(portStr) : 4310;
      const srv = await startUiServer({ port, cwd });
      ui.out(`Course Companion UI running at http://${srv.host}:${srv.port}`);
      ui.out("Press Ctrl+C to stop.");
      await new Promise<void>((resolveStop) => {
        const stop = () => {
          void srv.close().then(() => resolveStop());
        };
        process.once("SIGINT", stop);
        process.once("SIGTERM", stop);
      });
      return 0;
    }

    ui.warn(`Unknown command '${cmd}'. Run with --help to see available commands.`);
    return 1;
  } catch (err) {
    if (json) {
      ui.result({ ok: false, error: toFailedLine(err) });
    } else {
      process.stderr.write(`error: ${toFailedLine(err)}\n`);
    }
    return 1;
  }
}
