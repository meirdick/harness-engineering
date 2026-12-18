/**
 * Validated Cloudflare `cf sql` and Local Explorer SQL templates for diagnosing the 4 silent failures.
 *
 * Rules enforced by Cloudflare's Analytics SQL API:
 * 1. Always discover available schema-qualified datasets first via `cf sql datasets`.
 * 2. Always use a schema-qualified dataset name (e.g. `logs.workersTraces`).
 * 3. Always include an explicit lower `timestamp` bound.
 * 4. Do NOT multiply COUNT/SUM/AVG by `sampleInterval` — the SQL API applies weights automatically.
 */
export interface DiagnosticQueryTemplate {
  id: string;
  title: string;
  silentFailureMode: string;
  localExplorerSql: string;
  cfSqlCommand: string;
}

export const CLOUDFLARE_DIAGNOSTIC_QUERIES: DiagnosticQueryTemplate[] = [
  {
    id: "silent-tool-loops",
    title: "Silent Retry & Tool Thrash Loops",
    silentFailureMode: "Fast HTTP 200 tool calls repeating > 3 times in a single agent trace",
    localExplorerSql: `SELECT trace_id, span_name, COUNT(*) AS calls, AVG(duration_ms) AS avg_ms
FROM spans
WHERE span_name LIKE 'execute_tool%'
GROUP BY trace_id, span_name
HAVING calls > 3
ORDER BY calls DESC
LIMIT 20`,
    cfSqlCommand: `cf sql query "
  SELECT traceId, spanName, COUNT(*) AS callCount, AVG(durationMs) AS avgMs
  FROM logs.workersTraces
  WHERE timestamp >= NOW() - INTERVAL '24' HOUR
    AND spanName LIKE 'execute_tool%'
  GROUP BY traceId, spanName
  HAVING callCount > 3
  ORDER BY callCount DESC
  LIMIT 20
"`,
  },
  {
    id: "context-creep",
    title: "Context Creep & Token Spike per Conversation",
    silentFailureMode: "Uncompacted tool outputs causing quadratic input token growth across turns",
    localExplorerSql: `SELECT trace_id, MAX(CAST(json_extract(attributes, '$.\"gen_ai.usage.input_tokens\"') AS INTEGER)) AS peak_input_tokens
FROM spans
WHERE span_name LIKE 'chat%'
GROUP BY trace_id
HAVING peak_input_tokens > 15000
ORDER BY peak_input_tokens DESC
LIMIT 20`,
    cfSqlCommand: `cf sql query "
  SELECT traceId, spanName, COUNT(*) AS modelTurns, SUM(durationMs) AS totalModelMs
  FROM logs.workersTraces
  WHERE timestamp >= NOW() - INTERVAL '24' HOUR
    AND spanName LIKE 'chat%'
  GROUP BY traceId, spanName
  HAVING modelTurns > 6
  ORDER BY totalModelMs DESC
  LIMIT 20
"`,
  },
  {
    id: "latency-attribution",
    title: "Model TTFT vs. Downstream Tool I/O Latency",
    silentFailureMode: "Misattributing slow MCP/DB I/O to model inference latency",
    localExplorerSql: `SELECT span_name, COUNT(*) AS runs, AVG(duration_ms) AS avg_ms, MAX(duration_ms) AS max_ms
FROM spans
WHERE span_name LIKE 'chat%' OR span_name LIKE 'execute_tool%'
GROUP BY span_name
ORDER BY avg_ms DESC`,
    cfSqlCommand: `cf sql query "
  SELECT spanName, COUNT(*) AS spans, AVG(durationMs) AS avgMs, quantileWeighted(0.95)(durationMs, sampleInterval) AS p95Ms
  FROM logs.workersTraces
  WHERE timestamp >= NOW() - INTERVAL '24' HOUR
    AND (spanName LIKE 'chat%' OR spanName LIKE 'execute_tool%')
  GROUP BY spanName
  ORDER BY p95Ms DESC
"`,
  },
];

export function buildLocalExplorerQueryUrl(baseUrl = "http://localhost:8787"): string {
  return `${baseUrl.replace(/\/+$/, "")}/cdn-cgi/local/explorer/api/local/observability/query`;
}
