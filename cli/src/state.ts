import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type ObservabilityTrack = "braintrust" | "langfuse" | "local";
export type AgentCliName = "claude" | "opencode" | "pi" | "codex" | "gemini" | "ide";

export interface CourseProfile {
  handle: string;
  observabilityTrack: ObservabilityTrack;
  preferredAgent?: AgentCliName;
  journalOptIn: boolean;
  initializedAt: string;
  updatedAt: string;
}

export interface ModuleCheckRecord {
  moduleId: 1 | 2 | 3 | 4;
  title: string;
  passed: boolean;
  checkedAt: string;
  durationMs: number;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
  metrics?: Record<string, string | number | boolean>;
}

export interface CourseProgress {
  updatedAt: string;
  modules: Partial<Record<"1" | "2" | "3" | "4", ModuleCheckRecord>>;
  completedSteps?: Record<string, string>;
}

export interface JourneyMilestone {
  timestamp: string;
  event: string;
  moduleId?: number;
  summary: string;
  metrics?: Record<string, string | number | boolean>;
}

export interface JourneyLog {
  handle: string;
  startedAt: string;
  milestones: JourneyMilestone[];
}

export function courseDir(cwd = process.cwd()): string {
  return resolve(cwd, ".course");
}

function readJsonOrNull<T>(filePath: string): T | null {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function writeJson(filePath: string, value: unknown): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function hasProfile(cwd = process.cwd()): boolean {
  return existsSync(resolve(courseDir(cwd), "profile.json"));
}

export function readProfile(cwd = process.cwd()): CourseProfile {
  const existing = readJsonOrNull<CourseProfile>(resolve(courseDir(cwd), "profile.json"));
  if (existing) return existing;
  return {
    handle: process.env.USER ?? "engineer",
    observabilityTrack: "braintrust",
    journalOptIn: true,
    initializedAt: "",
    updatedAt: "",
  };
}

export function saveProfile(profile: CourseProfile, cwd = process.cwd()): void {
  writeJson(resolve(courseDir(cwd), "profile.json"), profile);
}

export function readProgress(cwd = process.cwd()): CourseProgress {
  const existing = readJsonOrNull<CourseProgress>(resolve(courseDir(cwd), "progress.json"));
  if (existing) return existing;
  return {
    updatedAt: "",
    modules: {},
  };
}

export function saveProgress(progress: CourseProgress, cwd = process.cwd()): void {
  writeJson(resolve(courseDir(cwd), "progress.json"), progress);
}

export function setStepCompleted(
  stepId: string,
  completed: boolean,
  cwd = process.cwd(),
): CourseProgress {
  const progress = readProgress(cwd);
  const steps = { ...(progress.completedSteps ?? {}) };
  const now = new Date().toISOString();
  if (completed) {
    steps[stepId] = now;
  } else {
    delete steps[stepId];
  }
  const updated: CourseProgress = {
    ...progress,
    updatedAt: now,
    completedSteps: steps,
  };
  saveProgress(updated, cwd);
  return updated;
}

export function readJourney(cwd = process.cwd()): JourneyLog | null {
  return readJsonOrNull<JourneyLog>(resolve(courseDir(cwd), "journey.json"));
}

export function appendJourneyMilestone(
  milestone: JourneyMilestone,
  cwd = process.cwd(),
): JourneyLog | null {
  const profile = readProfile(cwd);
  if (!profile.journalOptIn) return null;

  const path = resolve(courseDir(cwd), "journey.json");
  const current =
    readJourney(cwd) ?? {
      handle: profile.handle,
      startedAt: profile.initializedAt,
      milestones: [],
    };
  current.handle = profile.handle;
  current.milestones.push(milestone);
  writeJson(path, current);
  return current;
}
