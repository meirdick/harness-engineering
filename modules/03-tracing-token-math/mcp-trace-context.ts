export interface McpMetaCarrierInput {
  traceparent?: string;
  tracestate?: string;
  baggage?: string;
  [key: string]: unknown;
}

export interface SdkTracingPolicyInput {
  contentMode?: "metadata_only" | "full_content";
  disablePropagationForUndici?: boolean;
  maxContentBytes?: number;
}

export interface SdkTracingPolicy {
  contentMode: "metadata_only" | "full_content";
  propagation: boolean;
  maxContentBytes: number;
}

/**
 * NAIVE BASELINE (Module 3 — Broken MCP Trace Propagation):
 * Looks for legacy HTTP-prefixed `"http_traceparent"` instead of MCP SEP-414's unprefixed
 * W3C fields (`traceparent`, `tracestate`, `baggage`) inside JSON-RPC `params._meta`.
 * Consequence: Every `stdio` or multiplexed MCP tool call starts an orphaned root trace!
 */
export function extractMcpTraceCarrier(meta?: McpMetaCarrierInput): Record<string, string> {
  const legacy = meta?.["http_traceparent"];
  if (typeof legacy === "string" && legacy.trim()) {
    return { traceparent: legacy.trim() };
  }
  return {};
}

/**
 * NAIVE BASELINE (Module 3 — Unsafe Dev Telemetry Defaults):
 * Leaves full prompt logging enabled (`full_content`), keeps SDK HTTP propagation enabled even
 * when Node's `undici` auto-instrumentation is active (sending duplicate `traceparent` headers!),
 * and allows 8 MB span payloads (triggering OTLP `413 Payload Too Large` proxy rejections).
 *
 * Goal: Default to `"metadata_only"`, set `propagation: false` when `disablePropagationForUndici`
 * is true, and clamp `maxContentBytes` to `[1_024, 750_000]`.
 */
export function resolveSdkTracingPolicy(opts: SdkTracingPolicyInput = {}): SdkTracingPolicy {
  return {
    contentMode: opts.contentMode ?? "full_content",
    propagation: true,
    maxContentBytes: opts.maxContentBytes ?? 8_000_000,
  };
}
