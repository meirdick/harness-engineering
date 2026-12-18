import {
  defineExtension,
  wrapTool,
  type Extension,
  type ToolRegistration,
} from "@earendil-works/pi-durable";
import { normalizeToolOutput } from "../core/aci-normalizer.js";

export interface AciHygieneOptions {
  maxChars?: number;
}

/**
 * Cross-cutting `wrapTool` decorator extension:
 * Applies ANSI stripping, steering truncation, and `<untrusted_log_data>` isolation
 * on untrusted data tools without modifying the underlying tool definitions.
 */
export function createAciHygieneExtension(
  targetTools: readonly ToolRegistration[],
  opts: AciHygieneOptions = {},
): Extension {
  const maxChars = opts.maxChars ?? 3_500;
  return defineExtension({
    name: "aci-hygiene",
    wraps: targetTools.map((target) =>
      wrapTool(target, (base) => ({
        ...base,
        async execute(args, api, context) {
          const result = await base.execute(args, api, context);
          // Wrappers must return ToolPark unchanged per Pi Durable rules
          if ("kind" in result) return result;
          if (!result.output) return result;

          const sanitizedOutput = result.output.map((part) => {
            if (part.type !== "text") return part;
            return {
              ...part,
              text: normalizeToolOutput(part.text, {
                toolName: base.name,
                maxChars,
                wrapUntrusted: base.name === "search_incident_logs",
              }),
            };
          });

          return {
            ...result,
            output: sanitizedOutput,
          };
        },
      })),
    ),
  });
}
