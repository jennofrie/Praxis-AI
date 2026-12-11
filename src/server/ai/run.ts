import 'server-only';
import { createHash } from 'node:crypto';
import type { ZodType } from 'zod';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import { routeTask } from './gate';
import { detectInjection, UNTRUSTED_DATA_RULES } from './prompt-safety';
import { anthropicJSON } from './providers/anthropic';
import { geminiJSON } from './providers/gemini';
import { modelFor, type ProviderId } from './status';
import { AIProviderError, type Effort, type JsonCallOutput } from './types';

export interface JsonTask<T> {
  feature: string;
  participantId: string | null;
  /** null when the request carries no participant data. */
  consent: boolean | null;
  system: string;
  user: string;
  schema: ZodType<T>;
  effort: Effort;
  maxTokens?: number;
  /** Raw record text, scanned for injection attempts (it is contained either way). */
  recordText?: string;
  /** The deterministic offline implementation. It is also the fallback when a cloud call fails. */
  offline: () => T;
}

export interface AIOutcome<T> {
  data: T;
  provider: ProviderId;
  model: string;
  runId: string;
  routing: string;
  fallbackReason: string | null;
  injectionFlags: string[];
}

interface RunRecord {
  feature: string;
  participantId: string | null;
  provider: ProviderId;
  model: string;
  status: 'ok' | 'error';
  routingReason: string;
  inputHash: string;
  inputChars: number;
  outputChars: number;
  latencyMs: number;
  tokensIn: number | null;
  tokensOut: number | null;
  error: string | null;
}

export async function logRun(ctx: TenantContext, r: RunRecord): Promise<string> {
  return withTenant(ctx, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into ai_runs (org_id, user_id, participant_id, feature, provider, model, status, routing_reason, input_hash, input_chars,
                           output_chars, latency_ms, tokens_in, tokens_out, error)
      values (${ctx.orgId}, ${ctx.userId}, ${r.participantId}, ${r.feature}, ${r.provider}, ${r.model}, ${r.status}, ${r.routingReason},
              ${r.inputHash}, ${r.inputChars}, ${r.outputChars}, ${r.latencyMs}, ${r.tokensIn}, ${r.tokensOut}, ${r.error})
      returning id`;
    await tx`insert into audit_log (org_id, actor_id, action, entity, entity_id, summary, detail)
      values (${ctx.orgId}, ${ctx.userId}, 'ai_run', 'ai_runs', ${row!.id}, ${`${r.feature} via ${r.provider} (${r.status})`},
              ${tx.json({ participantId: r.participantId, model: r.model, latencyMs: r.latencyMs } as never)})`;
    return row!.id;
  });
}

async function callProvider<T>(provider: Exclude<ProviderId, 'offline'>, system: string, user: string, task: JsonTask<T>): Promise<JsonCallOutput<T>> {
  const input = { system, user, schema: task.schema, effort: task.effort, maxTokens: task.maxTokens };
  return provider === 'anthropic' ? anthropicJSON(input) : geminiJSON(input);
}

/**
 * Runs a structured-output task through the consent gate. It always returns a usable
 * result: if the cloud provider fails (refusal, timeout, malformed output after one
 * repair attempt), the failure is logged and the offline engine drafts instead.
 */
export async function runJsonTask<T>(ctx: TenantContext, task: JsonTask<T>): Promise<AIOutcome<T>> {
  const route = routeTask({ carriesParticipantData: task.participantId !== null, consent: task.consent });
  const system = `${task.system}\n\n${UNTRUSTED_DATA_RULES}`;
  const inputHash = createHash('sha256').update(system).update('\u0000').update(task.user).digest('hex');
  const injectionFlags = detectInjection(task.recordText ?? task.user);
  const base = { feature: task.feature, participantId: task.participantId, inputHash, inputChars: system.length + task.user.length };

  const runOffline = async (reason: string, fallbackReason: string | null): Promise<AIOutcome<T>> => {
    const t0 = performance.now();
    const data = task.offline();
    const runId = await logRun(ctx, {
      ...base,
      provider: 'offline',
      model: modelFor('offline'),
      status: 'ok',
      routingReason: reason,
      outputChars: JSON.stringify(data).length,
      latencyMs: Math.round(performance.now() - t0),
      tokensIn: null,
      tokensOut: null,
      error: null,
    });
    return { data, provider: 'offline', model: modelFor('offline'), runId, routing: reason, fallbackReason, injectionFlags };
  };

  if (route.provider === 'offline') return runOffline(route.reason, null);

  const t0 = performance.now();
  let lastError: AIProviderError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const user =
      attempt === 0 || !lastError
        ? task.user
        : `${task.user}\n\nYour previous response could not be used (${lastError.message}). Return a corrected response that matches the required structure exactly.`;
    try {
      const out = await callProvider(route.provider, system, user, task);
      const runId = await logRun(ctx, {
        ...base,
        provider: route.provider,
        model: out.model,
        status: 'ok',
        routingReason: route.reason,
        outputChars: out.outputChars,
        latencyMs: Math.round(performance.now() - t0),
        tokensIn: out.tokensIn,
        tokensOut: out.tokensOut,
        error: null,
      });
      return { data: out.data, provider: route.provider, model: out.model, runId, routing: route.reason, fallbackReason: null, injectionFlags };
    } catch (err) {
      lastError = err instanceof AIProviderError ? err : new AIProviderError(String(err), 'api');
      // Only malformed output is worth one repair attempt. Refusals, timeouts and API errors fall through.
      if (lastError.kind !== 'format') break;
    }
  }
  await logRun(ctx, {
    ...base,
    provider: route.provider,
    model: modelFor(route.provider),
    status: 'error',
    routingReason: route.reason,
    outputChars: 0,
    latencyMs: Math.round(performance.now() - t0),
    tokensIn: null,
    tokensOut: null,
    error: lastError?.message ?? 'unknown error',
  });
  return runOffline(`Cloud drafting failed (${lastError?.kind ?? 'error'}); the offline engine drafted instead.`, lastError?.message ?? null);
}
