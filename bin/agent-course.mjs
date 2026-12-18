#!/usr/bin/env node
import { register } from "node:module";
import { tsImport } from "tsx/esm/api";

register("../cli/cf-shim-hooks.mjs", import.meta.url);

const mod = await tsImport("../cli/src/index.ts", import.meta.url);
const exitCode = await mod.runCli(process.argv.slice(2));
if (typeof exitCode === "number" && exitCode !== 0) {
  process.exitCode = exitCode;
}
