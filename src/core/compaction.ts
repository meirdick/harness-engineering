export interface ContextMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolName?: string;
}

export interface CompactionOptions {
  maxTokensBudget: number;
  preserveRecentTurns?: number;
  triggerRatio?: number;
}

export interface CompactionResult {
  messages: ContextMessage[];
  triggered: boolean;
  estimatedTokensBefore: number;
  estimatedTokensAfter: number;
  tokensSaved: number;
  preservedIdentifiers: string[];
}

const IDENTIFIER_REGEX =
  /\b(?:ERR_[A-Z0-9_]+|req_[a-zA-Z0-9]+|sha_[a-f0-9]{6,40}|[a-f0-9]{7,40}|inc_[a-zA-Z0-9_-]+|v\d+\.\d+\.\d+)\b/g;

export function estimateTokens(messages: readonly ContextMessage[]): number {
  let chars = 0;
  for (const m of messages) {
    chars += m.content.length + 16;
  }
  return Math.ceil(chars / 4);
}

export function extractPinnedIdentifiers(messages: readonly ContextMessage[]): string[] {
  const seen = new Set<string>();
  for (const m of messages) {
    const matches = m.content.match(IDENTIFIER_REGEX);
    if (matches) {
      for (const id of matches) {
        seen.add(id);
      }
    }
  }
  return [...seen].sort();
}

/**
 * Prefix-preserving working-memory compactor:
 * - Never mutates leading system messages (`role === "system"` at index 0..k) so prompt caching stays warm.
 * - Compacts middle history once estimated tokens reach `triggerRatio * maxTokensBudget` (default 70%).
 * - Preserves exact identifiers (error codes, request IDs, commit SHAs) so compaction never causes amnesia.
 */
export function compactWorkingContext(
  messages: readonly ContextMessage[],
  opts: CompactionOptions,
): CompactionResult {
  const estimatedTokensBefore = estimateTokens(messages);
  const triggerRatio = opts.triggerRatio ?? 0.7;
  const preserveRecent = Math.max(2, opts.preserveRecentTurns ?? 4);

  if (estimatedTokensBefore < Math.floor(opts.maxTokensBudget * triggerRatio)) {
    return {
      messages: [...messages],
      triggered: false,
      estimatedTokensBefore,
      estimatedTokensAfter: estimatedTokensBefore,
      tokensSaved: 0,
      preservedIdentifiers: extractPinnedIdentifiers(messages),
    };
  }

  let prefixEnd = 0;
  while (prefixEnd < messages.length && messages[prefixEnd]?.role === "system") {
    prefixEnd++;
  }

  const tailStart = Math.max(prefixEnd, messages.length - preserveRecent);
  if (tailStart <= prefixEnd) {
    return {
      messages: [...messages],
      triggered: false,
      estimatedTokensBefore,
      estimatedTokensAfter: estimatedTokensBefore,
      tokensSaved: 0,
      preservedIdentifiers: extractPinnedIdentifiers(messages),
    };
  }

  const prefix = messages.slice(0, prefixEnd);
  const middle = messages.slice(prefixEnd, tailStart);
  const tail = messages.slice(tailStart);

  const pinned = extractPinnedIdentifiers(middle);
  const facts: string[] = [];
  for (const msg of middle) {
    const firstLine = msg.content
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith("--- [TRUNCATED"));
    if (firstLine) {
      const prefixLabel = msg.toolName ? `${msg.role}:${msg.toolName}` : msg.role;
      facts.push(`- [${prefixLabel}] ${firstLine.slice(0, 140)}`);
    }
  }

  const summaryMessage: ContextMessage = {
    role: "assistant",
    content: [
      "<compacted_working_memory>",
      `pinned_identifiers: ${pinned.length > 0 ? pinned.join(", ") : "none"}`,
      "summarized_turns:",
      ...facts.slice(0, 12),
      "</compacted_working_memory>",
    ].join("\n"),
  };

  const compacted = [...prefix, summaryMessage, ...tail];
  const estimatedTokensAfter = estimateTokens(compacted);
  return {
    messages: compacted,
    triggered: true,
    estimatedTokensBefore,
    estimatedTokensAfter,
    tokensSaved: Math.max(0, estimatedTokensBefore - estimatedTokensAfter),
    preservedIdentifiers: pinned,
  };
}
