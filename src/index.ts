import { IncidentAgent, type Env } from "./harness/incident-agent-do.js";

export { IncidentAgent };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "incident-triage-agent",
        compatibilityDate: "2026-12-17",
      });
    }

    if (request.method === "POST" && url.pathname === "/incidents/ask") {
      const body = (await request.json()) as {
        sessionId?: string;
        prompt: string;
        operationId?: string;
      };
      if (!body.prompt || typeof body.prompt !== "string") {
        return Response.json({ error: "prompt is required" }, { status: 400 });
      }
      const agent = env.INCIDENT_AGENT.getByName(body.sessionId ?? "default-incident-session");
      const result = await agent.ask(body.prompt, body.operationId);
      return Response.json(result);
    }

    if (request.method === "POST" && url.pathname === "/incidents/approve") {
      const body = (await request.json()) as {
        sessionId?: string;
        taskId: number | string;
        approved: "yes" | "no";
        reviewer: string;
      };
      const numericTaskId = Number(body.taskId);
      if (
        !Number.isFinite(numericTaskId) ||
        !body.reviewer ||
        (body.approved !== "yes" && body.approved !== "no")
      ) {
        return Response.json(
          { error: "numeric taskId, reviewer, and approved ('yes'|'no') are required" },
          { status: 400 },
        );
      }
      const agent = env.INCIDENT_AGENT.getByName(body.sessionId ?? "default-incident-session");
      const outcome = await agent.approveRollback(numericTaskId, body.approved, body.reviewer);
      return Response.json({ signalResult: outcome });
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
};
