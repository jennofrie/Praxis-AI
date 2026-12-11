import type { ZodType } from 'zod';
import type { ProviderId } from './status';

export type { ProviderId };
export type Effort = 'low' | 'medium' | 'high';

export interface JsonCallInput<T> {
  system: string;
  user: string;
  schema: ZodType<T>;
  effort: Effort;
  maxTokens?: number;
}

export interface JsonCallOutput<T> {
  data: T;
  model: string;
  tokensIn: number | null;
  tokensOut: number | null;
  outputChars: number;
}

/** A provider declined, timed out, or returned something unusable. Callers fall back to the offline engine. */
export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly kind: 'refusal' | 'timeout' | 'format' | 'truncated' | 'api',
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}

// ── Agent loop types (provider-neutral) ─────────────────────────────────
export interface AgentToolSpec {
  name: string;
  description: string;
  /** JSON Schema for the tool input (object, additionalProperties: false). */
  inputSchema: Record<string, unknown>;
}

export interface AgentToolCall {
  tool: string;
  input: Record<string, unknown>;
}

export interface AgentRunOutput {
  answer: string;
  calls: (AgentToolCall & { summary: string })[];
  model: string;
  tokensIn: number | null;
  tokensOut: number | null;
}

export type ToolExecutor = (call: AgentToolCall) => Promise<{ content: string; summary: string }>;
