import 'server-only';
import { withTenant, type TenantContext } from '@/server/db/tenant';

export const AI_RUNS_PER_HOUR = Number(process.env.PRAXIS_AI_RUNS_PER_HOUR ?? 60);

/** Per-clinician hourly cap on AI runs (cost control and abuse protection). */
export async function aiBudgetRemaining(ctx: TenantContext): Promise<number> {
  const [row] = await withTenant(ctx, (tx) => tx<{ n: number }[]>`
    select count(*) as n from ai_runs where user_id = ${ctx.userId} and created_at > now() - interval '1 hour'`);
  return Math.max(0, AI_RUNS_PER_HOUR - (row?.n ?? 0));
}
