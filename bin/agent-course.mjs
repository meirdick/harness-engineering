#!/usr/bin/env node
import * as moduleApi from "node:module";

let tsImport;
try {
  ({ tsImport } = await import("tsx/esm/api"));
} catch {
  process.stderr.write(
    "Dependencies are not installed yet.\nRun `npm install` in the repository root, then try again.\n",
  );
  process.exit(1);
}

if (typeof moduleApi.registerHooks === "function") {
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "cloudflare:workers") {
        return {
          url: "data:text/javascript,export const tracing = undefined;",
          shortCircuit: true,
        };
      }
      return nextResolve(specifier, context);
    },
  });
} else {
  moduleApi.register("../cli/cf-shim-hooks.mjs", import.meta.url);
}

const mod = await tsImport("../cli/src/index.ts", import.meta.url);
const exitCode = await mod.runCli(process.argv.slice(2));
if (typeof exitCode === "number" && exitCode !== 0) {
  process.exitCode = exitCode;
}
