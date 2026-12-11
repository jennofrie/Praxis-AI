import 'server-only';
import { db, type Tx } from './client';

export interface TenantContext {
  orgId: string;
  userId: string;
}

/**
 * Runs `fn` in one transaction with the tenant context set. Row-level security
 * policies read `app.org_id`, so every query inside sees and writes only this
 * organisation's rows, even if a WHERE clause is missing.
 */
export async function withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const result = await db().begin(async (tx) => {
    await tx`select set_config('app.org_id', ${ctx.orgId}, true), set_config('app.user_id', ${ctx.userId}, true)`;
    return fn(tx as Tx);
  });
  return result as T;
}

/** Writes an application-level audit event (reads, exports, AI runs) inside a tenant transaction. */
export async function audit(
  tx: Tx,
  ctx: TenantContext,
  event: { action: string; entity: string; entityId?: string | null; summary?: string; detail?: Record<string, unknown> },
): Promise<void> {
  await tx`insert into audit_log (org_id, actor_id, action, entity, entity_id, summary, detail)
    values (${ctx.orgId}, ${ctx.userId}, ${event.action}, ${event.entity}, ${event.entityId ?? null},
            ${event.summary ?? null}, ${event.detail ? tx.json(event.detail as never) : null})`;
}
