// Node-only shim: `agents/observability/pi` imports `cloudflare:workers` (Workers runtime only).
// Resolving it to an empty module makes Workers' native tracing a no-op in Node, which is what we want
// for local checks and tests. Never used in the deployed Worker.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "cloudflare:workers") {
    return { url: "data:text/javascript,export const tracing = undefined;", shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
