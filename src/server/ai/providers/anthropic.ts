import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { modelFor } from '../status';
import { AIProviderError, type AgentRunOutput, type AgentToolSpec, type JsonCallInput, type JsonCallOutput, type ToolExecutor } from '../types';

/**
 * Claude via the official SDK.
 * - Structured outputs (output_config.format) give schema-valid JSON.
 * - Effort is set explicitly. Claude Opus 5.5 defaults to "medium", and thinking stays adaptive (always on).
 * - Server-side refusal fallbacks (fallbacks: "default") let a declined request re-run on a fallback model in the same call.
 */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

function client(): Anthropic {
  return new Anthropic({ timeout: 90_000, maxRetries: 1 });
}

function rethrow(err: unknown): never {
  if (err instanceof AIProviderError) throw err;
  if (err instanceof Anthropic.APIConnectionTimeoutError) throw new AIProviderError('Anthropic request timed out', 'timeout');
  if (err instanceof Anthropic.APIError) throw new AIProviderError(`Anthropic API error ${err.status ?? ''}: ${err.message}`, 'api');
  throw new AIProviderError(err instanceof Error ? err.message : String(err), 'api');
}

export async function anthropicJSON<T>(input: JsonCallInput<T>): Promise<JsonCallOutput<T>> {
  const model = modelFor('anthropic');
  try {
    const res = await client().beta.messages.parse({
      model,
      max_tokens: input.maxTokens ?? 16000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      system: input.system,
      messages: [{ role: 'user', content: input.user }],
      output_config: { effort: input.effort, format: betaZodOutputFormat(input.schema) },
    });
    if (res.stop_reason === 'refusal') throw new AIProviderError(`Declined by the model (${res.stop_details?.category ?? 'unspecified'})`, 'refusal');
    if (res.stop_reason === 'max_tokens') throw new AIProviderError('Response was truncated at the token limit', 'truncated');
    if (!res.parsed_output) throw new AIProviderError('Response did not match the expected structure', 'format');
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return { data: res.parsed_output as T, model: res.model, tokensIn: res.usage.input_tokens, tokensOut: res.usage.output_tokens, outputChars: text.length };
  } catch (err) {
    rethrow(err);
  }
}

/**
 * Manual tool loop on the Messages API. The loop is ours so every tool call is
 * executed inside the clinician's tenant transaction and logged. Tools are read-only.
 */
export async function anthropicAgent(opts: { system: string; history: Anthropic.Beta.BetaMessageParam[]; tools: AgentToolSpec[]; execute: ToolExecutor; maxSteps: number }): Promise<AgentRunOutput> {
  const model = modelFor('anthropic');
  const tools: Anthropic.Beta.BetaTool[] = opts.tools.map((t) => ({
    name: t.name,
    description: t.description,
    strict: true,
    input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
  }));
  const messages: Anthropic.Beta.BetaMessageParam[] = [...opts.history];
  const calls: AgentRunOutput['calls'] = [];
  let tokensIn = 0;
  let tokensOut = 0;
  try {
    for (let step = 0; step < opts.maxSteps; step++) {
      const res = await client().beta.messages.create({
        model,
        max_tokens: 16000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        system: opts.system,
        tools,
        messages,
        output_config: { effort: 'medium' },
      });
      tokensIn += res.usage.input_tokens;
      tokensOut += res.usage.output_tokens;
      if (res.stop_reason === 'refusal') throw new AIProviderError(`Declined by the model (${res.stop_details?.category ?? 'unspecified'})`, 'refusal');
      messages.push({ role: 'assistant', content: res.content });
      const uses = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (res.stop_reason !== 'tool_use' || uses.length === 0) {
        const answer = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
        return { answer, calls, model: res.model, tokensIn, tokensOut };
      }
      // Run every requested tool and return all results in one user message.
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const use of uses) {
        const input = (use.input && typeof use.input === 'object' ? use.input : {}) as Record<string, unknown>;
        try {
          const out = await opts.execute({ tool: use.name, input });
          calls.push({ tool: use.name, input, summary: out.summary });
          results.push({ type: 'tool_result', tool_use_id: use.id, content: out.content });
        } catch (e) {
          results.push({ type: 'tool_result', tool_use_id: use.id, content: e instanceof Error ? e.message : 'Tool failed', is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
    }
    return { answer: 'I stopped after the maximum number of steps. Try a narrower question.', calls, model, tokensIn, tokensOut };
  } catch (err) {
    rethrow(err);
  }
}
