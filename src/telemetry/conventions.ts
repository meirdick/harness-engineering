/**
 * Centralized OpenTelemetry GenAI, Anthropic, Cloudflare, and Course Eval span conventions.
 * Isolates beta attribute names in one module so schema updates take a single edit.
 */
export const OTEL_CONVENTIONS = {
  genAi: {
    operationName: "gen_ai.operation.name",
    agentName: "gen_ai.agent.name",
    agentId: "gen_ai.agent.id",
    conversationId: "gen_ai.conversation.id",
    requestModel: "gen_ai.request.model",
    responseModel: "gen_ai.response.model",
    toolName: "gen_ai.tool.name",
    toolCallArguments: "gen_ai.tool.call.arguments",
    toolCallResult: "gen_ai.tool.call.result",
    inputMessages: "gen_ai.input.messages",
    outputMessages: "gen_ai.output.messages",
    systemInstructions: "gen_ai.system_instructions",
    usageInputTokens: "gen_ai.usage.input_tokens",
    usageOutputTokens: "gen_ai.usage.output_tokens",
    usageCacheReadTokens: "gen_ai.usage.cache_read.input_tokens",
    usageCacheWriteTokens: "gen_ai.usage.cache_write.input_tokens",
  },
  anthropic: {
    platformServiceName: "claude-platform",
    spans: {
      messagesCreate: "anthropic.messages.create",
      modelRequest: "anthropic.model_request",
      toolUsePrefix: "anthropic.tool_use",
      mcpToolUsePrefix: "anthropic.mcp_tool_use",
      customToolUsePrefix: "anthropic.custom_tool_use",
      compaction: "anthropic.compaction",
      sessionTurn: "anthropic.session.turn",
      outcomeEvaluation: "anthropic.session.outcome_evaluation",
    },
    attributes: {
      compactionInputTokens: "anthropic.usage.compaction.input_tokens",
      compactionOutputTokens: "anthropic.usage.compaction.output_tokens",
      sessionId: "anthropic.session.id",
      turnStopReason: "anthropic.session.turn.stop_reason",
      contentTruncated: "anthropic.content.truncated",
    },
  },
  course: {
    retrievalQuery: "retrieval.query",
    retrievalHits: "retrieval.hits",
    compactionTriggered: "compaction.triggered",
    untrustedBoundaryApplied: "security.untrusted_boundary_applied",
    evalTaskId: "eval.task_id",
  },
} as const;
