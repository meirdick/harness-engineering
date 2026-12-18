import { DurableObject } from "cloudflare:workers";
import { createModels } from "@earendil-works/pi-ai/models";
import { Harness, type TaskId } from "@earendil-works/pi-durable";
import { PiHarness } from "agents/harness/pi";
import { Lifecycle } from "agents/lifecycle";
import { createAI } from "agents/models/pi-ai";
import type { OTLPSink } from "agents/observability/pi";
import {
  createDurableObjectSqlAdapter,
  seedIncidentCorpus,
  type DoSqlStorageLike,
} from "../core/fts-index.js";
import { RollbackApproval } from "../extensions/incident-tools.ext.js";
import { buildIncidentRegistry } from "../extensions/registry.js";

export interface Env {
  AI: Ai;
  OTLP: OTLPSink;
  INCIDENT_AGENT: DurableObjectNamespace<IncidentAgent>;
}

export interface AskResult {
  operationId: string;
  session: string;
  status: "done" | "unanswered";
  text?: string;
  reason?: string;
}

/**
 * Stateful Cloudflare Durable Object Agent running the composable Pi Harness:
 * - Keeps Pi internals in ES `#` private fields so Worker RPC types remain shallow and JSON-serializable.
 * - Stores Pi transcripts, inbox & checkpoints in `pi_*` SQLite tables beside our `incident_logs_fts` table.
 * - Uses the Dec 2026 `OTLP` binding via `tracing: { exporter: this.env.OTLP }` for full-run Agent Tracing.
 * - Parks destructive rollbacks via `ToolPark` so zero compute is billed while awaiting human approval.
 */
export class IncidentAgent extends DurableObject<Env> {
  #ai = createAI({ binding: this.env.AI });

  // Create Registry per Durable Object instance — never at module global scope.
  #registry = buildIncidentRegistry({
    getSql: () => createDurableObjectSqlAdapter(this.ctx.storage.sql as unknown as DoSqlStorageLike),
  });

  #harness = new PiHarness({
    agentName: "incident-triage-agent",
    harness: ({ storage, context, instrument }) => {
      const sqlAdapter = createDurableObjectSqlAdapter(
        this.ctx.storage.sql as unknown as DoSqlStorageLike,
      );
      seedIncidentCorpus(sqlAdapter);

      const models = createModels();
      models.setProvider(this.#ai.provider);

      return Harness.open(
        storage,
        instrument({
          models,
          registry: this.#registry,
          settings: {
            retry: { maxRetries: 2, baseDelayMs: 500 },
            afterFailedRun: "withdraw",
          },
        }),
        context,
      );
    },
    defaults: {
      model: this.#ai("@cf/deepseek-ai/deepseek-v4.1-flash-1017"),
      maxTurns: 12,
    },
    tracing: {
      exporter: this.env.OTLP,
      // Records content by default for Session Replay; set `content: false` for PII-restricted production.
    },
  });

  #lifecycle = Lifecycle.install(this).use(this.#harness);

  async ask(prompt: string, operationId?: string): Promise<AskResult> {
    void this.#lifecycle;
    const res = await this.#harness.prompt(prompt, operationId ? { operationId } : undefined);
    return {
      operationId: res.operationId,
      session: res.session,
      status: res.status,
      text: res.text,
      reason: res.reason,
    };
  }

  async approveRollback(taskId: number, approved: "yes" | "no", reviewer: string): Promise<string> {
    return this.#harness.signal(taskId as unknown as TaskId, RollbackApproval, "decision", {
      approved,
      reviewer,
    });
  }
}
