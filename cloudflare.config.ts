import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "incident-triage-agent",
    entrypoint,
    compatibilityDate: "2026-12-17",
    env: {
      OTLP: bindings.otlp(),
    },
  },
});
