import { execFileSync } from "node:child_process";
import { redact } from "../errors.js";
import { readProgress } from "../state.js";
import { ask, type Ui } from "../ui.js";

const REPO = "meirdick/production-agent-engineering";
const ISSUES_BASE = `https://github.com/${REPO}/issues/new`;

export interface FeedbackOptions {
  title?: string;
  type?: "bug" | "feedback";
  stage?: string;
  body?: string;
  submit?: boolean;
}

function detectCurrentStage(cwd: string): string {
  const progress = readProgress(cwd);
  for (const id of ["1", "2", "3", "4"] as const) {
    if (!progress.modules[id]?.passed) {
      return `Module ${id}`;
    }
  }
  return "Completed (All 4 Modules)";
}

function ghAuthenticated(): boolean {
  try {
    execFileSync("gh", ["auth", "status"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function buildFeedbackUrl(params: {
  title: string;
  type: "bug" | "feedback";
  stage: string;
  body: string;
}): string {
  const template = params.type === "bug" ? "bug_report.md" : "course_feedback.md";
  const prefix = params.type === "bug" ? "[Bug]: " : "[Feedback]: ";
  const safeTitle = redact(params.title);
  const safeBody = redact(params.body);
  const fullTitle = safeTitle.startsWith("[") ? safeTitle : `${prefix}${safeTitle}`;
  const fullBody = [
    `### Stage / Module`,
    params.stage,
    ``,
    `### Details`,
    safeBody || "(Describe what happened or what felt confusing)",
    ``,
    `### Environment`,
    `- Node: ${process.versions.node}`,
    `- OS: ${process.platform}`,
  ].join("\n");

  const query = new URLSearchParams({
    template,
    title: fullTitle,
    body: fullBody,
  });
  return `${ISSUES_BASE}?${query.toString()}`;
}

export async function runFeedback(
  ui: Ui,
  opts: FeedbackOptions = {},
  cwd = process.cwd(),
): Promise<{ ok: boolean; url: string; submitted: boolean; stage: string; warning?: string }> {
  const stage = opts.stage ?? detectCurrentStage(cwd);
  let type: "bug" | "feedback" = opts.type ?? "feedback";
  let title = opts.title ?? "";
  let body = opts.body ?? "";

  if (!ui.nonInteractive && process.stdin.isTTY && !title) {
    ui.step("Report a bug or course feedback to GitHub Issues");
    const kind = (await ask("Type (bug / feedback)", type)).toLowerCase();
    if (kind === "bug" || kind === "feedback") type = kind;
    title = await ask("Short summary", "");
    body = await ask("What happened or what was confusing?", "");
  }

  if (!title) {
    title = type === "bug" ? `Issue in ${stage}` : `Feedback on ${stage}`;
  }

  const safeTitle = redact(title);
  const safeBody = redact(body);
  const url = buildFeedbackUrl({ title: safeTitle, type, stage, body: safeBody });
  let submitted = false;
  let createdUrl = url;
  let warning: string | undefined;

  if (opts.submit) {
    if (!ghAuthenticated()) {
      warning = "GitHub CLI (`gh`) is not installed or not logged in. Run `gh auth login`, or use the pre-filled link below.";
    } else {
      const prefix = type === "bug" ? "[Bug]: " : "[Feedback]: ";
      const fullTitle = safeTitle.startsWith("[") ? safeTitle : `${prefix}${safeTitle}`;
      const fullBody = `### Stage / Module\n${stage}\n\n### Details\n${safeBody}\n\n### Environment\n- Node: ${process.versions.node}\n- OS: ${process.platform}`;
      const label = type === "bug" ? "bug" : "enhancement";
      try {
        const out = execFileSync(
          "gh",
          ["issue", "create", "--repo", REPO, "--label", label, "--title", fullTitle, "--body", fullBody],
          { encoding: "utf8" },
        ).trim();
        if (out) {
          createdUrl = out;
          submitted = true;
        }
      } catch (err) {
        warning = `Could not submit via gh (${redact(err instanceof Error ? err.message : String(err))}). Use the pre-filled link below instead.`;
      }
    }
  }

  if (ui.json) {
    ui.result({ ok: true, submitted, stage, url: createdUrl, ...(warning ? { warning } : {}) });
  } else if (submitted) {
    ui.out(`\nIssue created: ${createdUrl}`);
  } else {
    if (warning) ui.warn(warning);
    ui.out(`\nOpen this link to submit your ${type} on GitHub:`);
    ui.out(`  ${createdUrl}\n`);
    if (!opts.submit) {
      ui.out(`Tip: Pass --submit if you have \`gh\` logged in to file it directly from the terminal.`);
    }
  }

  return { ok: true, url: createdUrl, submitted, stage, ...(warning ? { warning } : {}) };
}
