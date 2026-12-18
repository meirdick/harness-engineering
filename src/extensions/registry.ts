import { createRegistry, type Registry } from "@earendil-works/pi-durable";
import { createToolSearchExtension } from "@earendil-works/pi-durable/tool-search";
import { createAciHygieneExtension } from "./aci-hygiene.ext.js";
import {
  createIncidentCoreExtension,
  createIncidentTools,
  type IncidentRuntimeEnv,
} from "./incident-tools.ext.js";

/**
 * Assemble a fresh per-instance Pi Registry from orthogonal plugins:
 * 1. `incident-core`: positional system prompt section + domain tools (including `deferred: true` metrics tool)
 * 2. `aci-hygiene`: `wrapTool` decorator applying ANSI stripping, steering truncation & `<untrusted_log_data>` fences
 * 3. `tool_search`: Pi's built-in deferred tool discovery plugin
 *
 * IMPORTANT: Always invoke per Durable Object / session instance — never share one Registry at module global scope.
 */
export function buildIncidentRegistry(
  env: IncidentRuntimeEnv,
  opts: { maxChars?: number } = {},
): Registry {
  const registry = createRegistry();
  const core = createIncidentCoreExtension(env);
  const tools = createIncidentTools(env);

  registry.install(core);
  registry.install(
    createAciHygieneExtension([tools.searchIncidentLogs, tools.getDeploymentDiff], {
      maxChars: opts.maxChars,
    }),
  );
  registry.install(createToolSearchExtension());
  return registry;
}
