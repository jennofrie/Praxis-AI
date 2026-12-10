import 'server-only';
import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { z } from 'zod';
import { modelFor } from '../status';
import { AIProviderError, type AgentRunOutput, type AgentToolSpec, type JsonCallInput, type JsonCallOutput, type ToolExecutor } from '../types';

function client(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AIProviderError('GEMINI_API_KEY is not set', 'api');
  return new GoogleGenAI({ apiKey });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new AIProviderError('Gemini request timed out', 'timeout')), ms))]);
}

function jsonSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const s = z.toJSONSchema(schema) as Record<string, unknown>;
  delete s.$schema;
  return s;
}

export async function geminiJSON<T>(input: JsonCallInput<T>): Promise<JsonCallOutput<T>> {
  const model = modelFor('gemini');
  let text: string | undefined;
  let usage: { promptTokenCount?: number; candidatesTokenCount?: number } | undefined;
  try {
    const res = await withTimeout(
      client().models.generateContent({
        model,
        contents: input.user,
        config: {
          systemInstruction: input.system,
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchemaOf(input.schema),
          maxOutputTokens: input.maxTokens ?? 16000,
        },
      }),
      90_000,
    );
    text = res.text;
    usage = res.usageMetadata;
    if (res.candidates?.[0]?.finishReason === 'SAFETY') throw new AIProviderError('Declined by the model (safety)', 'refusal');
    if (res.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw new AIProviderError('Response was truncated at the token limit', 'truncated');
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    throw new AIProviderError(`Gemini API error: ${err instanceof Error ? err.message : String(err)}`, 'api');
  }
  if (!text) throw new AIProviderError('Empty response', 'format');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AIProviderError('Response was not valid JSON', 'format');
  }
  const result = input.schema.safeParse(parsed);
  if (!result.success) throw new AIProviderError(`Response did not match the expected structure: ${result.error.issues[0]?.message ?? ''}`, 'format');
  return { data: result.data, model, tokensIn: usage?.promptTokenCount ?? null, tokensOut: usage?.candidatesTokenCount ?? null, outputChars: text.length };
}

export async function geminiAgent(opts: { system: string; history: { role: 'user' | 'assistant'; content: string }[]; tools: AgentToolSpec[]; execute: ToolExecutor; maxSteps: number }): Promise<AgentRunOutput> {
  const model = modelFor('gemini');
  const contents: Content[] = opts.history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const calls: AgentRunOutput['calls'] = [];
  let tokensIn = 0;
  let tokensOut = 0;
  try {
    for (let step = 0; step < opts.maxSteps; step++) {
      const res = await withTimeout(
        client().models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: opts.system,
            tools: [{ functionDeclarations: opts.tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.inputSchema })) }],
          },
        }),
        90_000,
      );
      tokensIn += res.usageMetadata?.promptTokenCount ?? 0;
      tokensOut += res.usageMetadata?.candidatesTokenCount ?? 0;
      const modelContent = res.candidates?.[0]?.content;
      if (modelContent) contents.push(modelContent);
      const fcs = res.functionCalls ?? [];
      if (fcs.length === 0) return { answer: (res.text ?? '').trim(), calls, model, tokensIn, tokensOut };
      const parts: Part[] = [];
      for (const fc of fcs) {
        const name = fc.name ?? '';
        const input = (fc.args ?? {}) as Record<string, unknown>;
        try {
          const out = await opts.execute({ tool: name, input });
          calls.push({ tool: name, input, summary: out.summary });
          parts.push({ functionResponse: { id: fc.id, name, response: { result: out.content } } });
        } catch (e) {
          parts.push({ functionResponse: { id: fc.id, name, response: { error: e instanceof Error ? e.message : 'Tool failed' } } });
        }
      }
      contents.push({ role: 'user', parts });
    }
    return { answer: 'I stopped after the maximum number of steps. Try a narrower question.', calls, model, tokensIn, tokensOut };
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    throw new AIProviderError(`Gemini API error: ${err instanceof Error ? err.message : String(err)}`, 'api');
  }
}
