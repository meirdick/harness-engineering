import { execFileSync, spawnSync } from "node:child_process";
import {
  hasProfile,
  readProfile,
  readProgress,
  type AgentCliName,
} from "../state.js";
import { table, type Ui } from "../ui.js";

export const SUPPORTED_AGENT_CLIS: readonly Exclude<AgentCliName, "ide">[] = [
  "claude",
  "opencode",
  "pi",
  "codex",
  "gemini",
];

export type CoachMode = "guide" | "stuck" | "recap";

function hasBinary(bin: string): boolean {
  try {
    execFileSync("which", [bin], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function detectInstalledAgentClis(): Exclude<AgentCliName, "ide">[] {
  return SUPPORTED_AGENT_CLIS.filter((bin) => hasBinary(bin));
}

export function resolvePreferredAgent(cwd = process.cwd()): {
  preferred: AgentCliName;
  installed: Exclude<AgentCliName, "ide">[];
} {
  const installed = detectInstalledAgentClis();
  const profile = readProfile(cwd);
  const preferred: AgentCliName = profile.preferredAgent ?? installed[0] ?? "claude";
  return { preferred, installed };
}

export interface StageCoachBrief {
  stageKey: string;
  stageTitle: string;
  referenceFile: string;
  filesToEdit: string[];
  demoCommand: string;
  checkCommand: string;
  prompts: Record<CoachMode, string>;
}

export function buildStageCoachBrief(cwd = process.cwd()): StageCoachBrief {
  const profileReady = hasProfile(cwd);
  const progress = readProgress(cwd);
  const s0Ready = profileReady && Boolean(progress.completedSteps?.["s0-doctor"]);

  if (!s0Ready) {
    return {
      stageKey: "stage-0",
      stageTitle: "Stage 0: Setup Prerequisite",
      referenceFile: ".agents/skills/agent-course-coach/references/stage-0.md",
      filesToEdit: [".course/profile.json"],
      demoCommand: "npm run demo",
      checkCommand: "npm run doctor",
      prompts: {
        guide:
          "Start the Harness Engineering course at Stage 0. Follow .agents/skills/agent-course-coach/SKILL.md and references/stage-0.md: run `node bin/agent-course.mjs doctor --json`, verify my setup, and walk me into Module 1.",
        stuck:
          "I am setting up Stage 0 of Harness Engineering. Run `node bin/agent-course.mjs doctor --json` and help me fix any failing prerequisite.",
        recap:
          "Verify Stage 0 is green, explain the 2-bucket (State + Environment) 6-pillar harness model in 4 sentences, and transition me to Module 1.",
      },
    };
  }

  const stageSpecs: Array<{
    id: "1" | "2" | "3" | "4";
    title: string;
    ref: string;
    files: string[];
    demo: string;
  }> = [
    {
      id: "1",
      title: "Module 1: Action Surface, Trust Boundaries & Traced Pi Mini-Agent",
      ref: ".agents/skills/agent-course-coach/references/module-1.md",
      files: [
        "modules/01-safe-harness/harness-guardrails.ts",
        "modules/01-safe-harness/mini-agent.ts",
      ],
      demo: "npm run demo -- prompt-injection",
    },
    {
      id: "2",
      title: "Module 2: State Substrate — Context Injection, Compaction & Edge Tracing",
      ref: ".agents/skills/agent-course-coach/references/module-2.md",
      files: [
        "modules/02-state-search-tracing/lexical-retrieval.ts",
        "modules/02-state-search-tracing/context-compactor.ts",
      ],
      demo: "npm run demo -- noisy-thrash",
    },
    {
      id: "3",
      title: "Module 3: Cross-Boundary Tracing, MCP SEP-414 & Token Math",
      ref: ".agents/skills/agent-course-coach/references/module-3.md",
      files: [
        "modules/03-tracing-token-math/token-dedup.ts",
        "modules/03-tracing-token-math/mcp-trace-context.ts",
      ],
      demo: "npm run demo -- checkout-504",
    },
    {
      id: "4",
      title: "Module 4: The Harness Ratchet — Braintrust/Langfuse Evals & CI Gates",
      ref: ".agents/skills/agent-course-coach/references/module-4.md",
      files: [
        "modules/04-traces-to-ci/eval-metrics.ts",
        "modules/04-traces-to-ci/mini-agent-eval.ts",
      ],
      demo: "npm run eval:replay",
    },
  ];

  for (const s of stageSpecs) {
    const rec = progress.modules[s.id];
    if (!rec?.passed) {
      const failingNames = rec?.checks.filter((c) => !c.passed).map((c) => c.name) ?? [];
      const failContext =
        failingNames.length > 0 ? ` Currently failing checks: ${failingNames.join(", ")}.` : "";
      return {
        stageKey: `module-${s.id}`,
        stageTitle: s.title,
        referenceFile: s.ref,
        filesToEdit: s.files,
        demoCommand: s.demo,
        checkCommand: `npm run check -- ${s.id}`,
        prompts: {
          guide: `Coach me through ${s.title}. Follow .agents/skills/agent-course-coach/SKILL.md and ${s.ref}: (1) point me to what to read in COURSE.md, (2) run \`${s.demo}\` and \`node bin/agent-course.mjs check ${s.id}\` so I see the naive working harness fail live, (3) ask me one diagnostic question and explain the target SLA in ${s.files.join(" & ")} without spoiling the full code.${failContext}`,
          stuck: `I'm stuck on ${s.title} (${s.files.join(", ")}).${failContext} Follow .agents/skills/agent-course-coach/SKILL.md: inspect my current code, run \`node bin/agent-course.mjs check ${s.id}\`, and give me a Level 1 conceptual nudge + Level 2 pointer (save Level 3 full code unless I ask).`,
          recap: `Run \`node bin/agent-course.mjs check ${s.id}\` and \`${s.demo}\` to verify my ${s.title} fix, explain what changed in my live agent and benchmark metrics, summarize 3 key takeaways I just learned, and ask one quick check question before moving on.`,
        },
      };
    }
  }

  return {
    stageKey: "capstone",
    stageTitle: "Capstone: Compile Working Demo, Verify & Defend Architecture",
    referenceFile: ".agents/skills/agent-course-coach/references/capstone.md",
    filesToEdit: ["showcase/index.html", "showcase/CASE-STUDY.md"],
    demoCommand: "npm run capstone",
    checkCommand: "npm run check",
    prompts: {
      guide:
        "Coach me through the Capstone. Follow .agents/skills/agent-course-coach/SKILL.md and references/capstone.md: run the full verification gate, guide me through the 4 reflection questions, compile `showcase/index.html` via `npm run capstone`, and test my architecture defense.",
      stuck:
        "Help me pass any remaining check in the full Capstone verification gate (`npm run typecheck && npm test && npm run eval:replay && npm run check`) and compile `showcase/index.html`.",
      recap:
        "Review my compiled `showcase/index.html` and `evals/reports/latest-benchmark.json`, and run a mock Staff Engineer architecture interview covering the 2-bucket / 6-pillar harness model and one end-to-end production trace failure.",
    },
  };
}

export function buildCliInvocation(
  agent: AgentCliName,
  prompt: string,
): { bin: string; args: string[]; displayCommand: string } | null {
  if (agent === "ide") return null;
  if (agent === "claude") {
    return { bin: "claude", args: [prompt], displayCommand: `claude ${JSON.stringify(prompt)}` };
  }
  if (agent === "opencode") {
    return {
      bin: "opencode",
      args: ["--prompt", prompt],
      displayCommand: `opencode --prompt ${JSON.stringify(prompt)}`,
    };
  }
  if (agent === "pi") {
    return { bin: "pi", args: [prompt], displayCommand: `pi ${JSON.stringify(prompt)}` };
  }
  if (agent === "codex") {
    return { bin: "codex", args: [prompt], displayCommand: `codex ${JSON.stringify(prompt)}` };
  }
  return {
    bin: "gemini",
    args: ["-i", prompt],
    displayCommand: `gemini -i ${JSON.stringify(prompt)}`,
  };
}

export interface CoachCommandResult {
  agent: AgentCliName;
  installedAgents: Exclude<AgentCliName, "ide">[];
  mode: CoachMode;
  launched: boolean;
  brief: StageCoachBrief;
  prompt: string;
  displayCommand: string | null;
}

export function runCoach(
  ui: Ui,
  opts: {
    mode?: CoachMode;
    agent?: AgentCliName;
    printOnly?: boolean;
  } = {},
  cwd = process.cwd(),
): CoachCommandResult {
  const { preferred, installed } = resolvePreferredAgent(cwd);
  const agent: AgentCliName = opts.agent ?? preferred;
  const mode: CoachMode = opts.mode ?? "guide";
  const brief = buildStageCoachBrief(cwd);
  const prompt = brief.prompts[mode];
  const invocation = buildCliInvocation(agent, prompt);
  const canSpawn =
    !opts.printOnly &&
    !ui.json &&
    !ui.nonInteractive &&
    Boolean(process.stdout.isTTY) &&
    invocation !== null &&
    installed.includes(agent as Exclude<AgentCliName, "ide">);

  if (canSpawn && invocation) {
    ui.step(`Launching '${invocation.bin}' AI Coach for ${brief.stageTitle} (mode=${mode})...`);
    spawnSync(invocation.bin, invocation.args, {
      cwd,
      stdio: "inherit",
    });
    return {
      agent,
      installedAgents: installed,
      mode,
      launched: true,
      brief,
      prompt,
      displayCommand: invocation.displayCommand,
    };
  }

  const out: CoachCommandResult = {
    agent,
    installedAgents: installed,
    mode,
    launched: false,
    brief,
    prompt,
    displayCommand: invocation?.displayCommand ?? null,
  };

  if (ui.json) {
    ui.result(out);
    return out;
  }

  ui.out(`\nAI Course Coach — ${brief.stageTitle}`);
  ui.out(
    table(
      ["Setting", "Value"],
      [
        ["Configured Agent", agent],
        ["Detected Agent CLIs", installed.length > 0 ? installed.join(", ") : "none on PATH (use IDE agent)"],
        ["Coaching Mode", `${mode} (options: guide | stuck | recap)`],
        ["Files in Focus", brief.filesToEdit.join(", ")],
        ["Live Failure / Demo", brief.demoCommand],
      ],
    ),
  );
  ui.out("\nPaste this prompt into your coding agent (Claude Code, OpenCode, Pi, Codex, Cursor, Antigravity):");
  ui.out(`\n  "${prompt}"\n`);
  if (invocation) {
    ui.out(`Or run directly in your terminal:\n  ${invocation.displayCommand}`);
  }
  ui.out("Switch default agent anytime: `npm run init -- --agent opencode` (or claude / pi / codex / gemini / ide)");

  return out;
}
