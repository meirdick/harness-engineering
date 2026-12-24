import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createNodeSqliteAdapter } from "../../../src/core/node-sqlite.js";
import { searchLogsBM25, seedIncidentCorpus } from "../../../src/core/fts-index.js";
import { setStepCompleted } from "../state.js";
import { table, type Ui } from "../ui.js";

export type DoctorStatus = "PASS" | "FAIL" | "WARN" | "SKIP" | "INFO";

export interface DoctorCheck {
  name: string;
  status: DoctorStatus;
  detail: string;
  fix?: string;
}

export interface DoctorReport {
  ok: boolean;
  checkedAt: string;
  summary: Record<DoctorStatus, number>;
  checks: DoctorCheck[];
}

function which(bin: string): boolean {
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

export async function runDoctor(ui: Ui, cwd = process.cwd()): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];

  // 1. Node.js >= 22
  const major = Number(process.versions.node.split(".")[0] ?? 0);
  checks.push(
    major >= 22
      ? { name: "node-runtime", status: "PASS", detail: `Node v${process.versions.node} (>= 22)` }
      : {
          name: "node-runtime",
          status: "FAIL",
          detail: `Node v${process.versions.node} is below v22`,
          fix: "Install Node.js 22+ for built-in node:sqlite FTS5 support",
        },
  );

  // 2. Live node:sqlite FTS5 + BM25 + snippet() check
  try {
    const db = createNodeSqliteAdapter(":memory:");
    const seeded = seedIncidentCorpus(db);
    const hits = searchLogsBM25(db, "ERR_504_UPSTREAM_RESET", 3);
    db.close();
    checks.push(
      hits.length > 0
        ? {
            name: "node-sqlite-fts5",
            status: "PASS",
            detail: `FTS5 + BM25 live query returned ${hits.length} hit(s) across ${seeded} seeded logs`,
          }
        : {
            name: "node-sqlite-fts5",
            status: "FAIL",
            detail: "FTS5 seeded corpus returned 0 hits for ERR_504_UPSTREAM_RESET",
            fix: "Inspect src/core/fts-index.ts tokenizer and seedIncidentCorpus()",
          },
    );
  } catch (err) {
    checks.push({
      name: "node-sqlite-fts5",
      status: "FAIL",
      detail: err instanceof Error ? err.message : String(err),
      fix: "Ensure Node 22+ is active so built-in node:sqlite FTS5 is enabled",
    });
  }

  // 3. Required course packages installed
  const requiredPkgs = [
    "@earendil-works/pi-durable",
    "agents",
    "@anthropic-ai/sdk",
    "braintrust",
    "@braintrust/otel",
    "promptfoo",
    "wrangler",
  ];
  const missingPkgs = requiredPkgs.filter(
    (pkg) => !existsSync(resolve(cwd, "node_modules", ...pkg.split("/"), "package.json")),
  );
  checks.push(
    missingPkgs.length === 0
      ? {
          name: "course-packages",
          status: "PASS",
          detail: `All ${requiredPkgs.length} flagship packages installed in node_modules`,
        }
      : {
          name: "course-packages",
          status: "FAIL",
          detail: `Missing packages: ${missingPkgs.join(", ")}`,
          fix: "Run `npm install` in the repository root",
        },
  );

  // 4. Wrangler Dec 2026 OTLP binding & migration hygiene
  const wranglerPath = resolve(cwd, "wrangler.jsonc");
  if (!existsSync(wranglerPath)) {
    checks.push({
      name: "wrangler-otlp",
      status: "FAIL",
      detail: "wrangler.jsonc not found",
      fix: "Restore wrangler.jsonc with otlp: { binding: 'OTLP' }",
    });
  } else {
    try {
      const cfg = JSON.parse(stripJsonComments(readFileSync(wranglerPath, "utf8"))) as {
        otlp?: { binding?: string };
        observability?: { agents?: unknown };
      };
      if (cfg.observability && "agents" in cfg.observability) {
        checks.push({
          name: "wrangler-otlp",
          status: "FAIL",
          detail: "Deprecated observability.agents found in wrangler.jsonc (broken after Dec 17, 2026)",
          fix: "Remove observability.agents and use top-level otlp: { binding: 'OTLP' }",
        });
      } else if (cfg.otlp?.binding) {
        checks.push({
          name: "wrangler-otlp",
          status: "PASS",
          detail: `Dec 2026 OTLP binding '${cfg.otlp.binding}' configured cleanly`,
        });
      } else {
        checks.push({
          name: "wrangler-otlp",
          status: "FAIL",
          detail: "Missing top-level otlp.binding in wrangler.jsonc",
          fix: "Add `\"otlp\": { \"binding\": \"OTLP\" }` to wrangler.jsonc",
        });
      }
    } catch (err) {
      checks.push({
        name: "wrangler-otlp",
        status: "FAIL",
        detail: `Invalid wrangler.jsonc: ${err instanceof Error ? err.message : String(err)}`,
        fix: "Fix JSON syntax in wrangler.jsonc",
      });
    }
  }

  // 5. Optional live API keys (never print values; offline labs remain 100% runnable)
  const allLiveKeys = [
    "ANTHROPIC_API_KEY",
    "CLOUDFLARE_API_TOKEN",
    "BRAINTRUST_API_KEY",
    "LANGFUSE_PUBLIC_KEY",
  ];
  const presentKeys = allLiveKeys.filter((k) => Boolean(process.env[k]));
  const missingKeys = allLiveKeys.filter((k) => !process.env[k]);
  const hasCoreLiveKeys =
    Boolean(process.env.ANTHROPIC_API_KEY) && Boolean(process.env.CLOUDFLARE_API_TOKEN);
  checks.push({
    name: "live-api-keys",
    status: hasCoreLiveKeys ? "PASS" : "INFO",
    detail:
      presentKeys.length > 0
        ? `Set: ${presentKeys.join(", ")} | Missing: ${missingKeys.length > 0 ? missingKeys.join(", ") : "none"} (offline labs run without them)`
        : "No live cloud API keys set in env (all offline labs, FTS5, Pi MemoryStorage & fixture replays run offline)",
    fix: "Copy .dev.vars.example to .dev.vars and set missing keys when running live Cloudflare, Claude, or Braintrust/Langfuse labs",
  });

  // 6. Local AI Coding Agent CLI detection (claude, opencode, pi, codex, gemini)
  const agentBins = ["claude", "opencode", "pi", "codex", "gemini"].filter((b) => which(b));
  const hasCoachSkill = existsSync(resolve(cwd, ".agents/skills/agent-course-coach/SKILL.md"));
  checks.push({
    name: "ai-coach-agent",
    status: hasCoachSkill ? "PASS" : "WARN",
    detail:
      agentBins.length > 0
        ? `Detected local agent CLI(s): ${agentBins.join(", ")} (launch anytime with \`npm run coach\`)`
        : "No standalone agent CLI on PATH — open repo in Cursor/Antigravity/IDE or install claude/opencode/pi/codex",
    fix: hasCoachSkill ? undefined : "Restore .agents/skills/agent-course-coach/SKILL.md",
  });

  // 7. Git & GitHub CLI
  const hasGit = which("git");
  const hasGh = which("gh");
  checks.push({
    name: "git-and-gh",
    status: hasGit ? "PASS" : "WARN",
    detail: `git=${hasGit ? "available" : "missing"}, gh=${hasGh ? "available" : "missing"}`,
    fix: hasGit ? undefined : "Install git to record commits and broadcast portfolio artifacts",
  });

  // 7. Course profile opt-in status
  const hasProfile = existsSync(resolve(cwd, ".course/profile.json"));
  checks.push({
    name: "course-profile",
    status: hasProfile ? "PASS" : "INFO",
    detail: hasProfile
      ? ".course/profile.json found"
      : "Not initialized yet (run `npm run init` to set handle, observability track & journal opt-in)",
  });

  const summary: Record<DoctorStatus, number> = { PASS: 0, FAIL: 0, WARN: 0, SKIP: 0, INFO: 0 };
  for (const c of checks) summary[c.status]++;

  const report: DoctorReport = {
    ok: summary.FAIL === 0,
    checkedAt: new Date().toISOString(),
    summary,
    checks,
  };

  if (report.ok) {
    setStepCompleted("s0-doctor", true, cwd);
  }

  if (ui.json) {
    ui.result(report);
  } else {
    ui.out("\nAgent Course Doctor Report");
    ui.out(
      table(
        ["Status", "Check", "Detail"],
        checks.map((c) => [c.status, c.name, c.fix && c.status !== "PASS" ? `${c.detail} (fix: ${c.fix})` : c.detail]),
      ),
    );
    ui.out(
      `\nSummary: ${summary.PASS} PASS, ${summary.INFO} INFO, ${summary.WARN} WARN, ${summary.FAIL} FAIL`,
    );
  }

  return report;
}
