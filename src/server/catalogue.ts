import 'server-only';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';

export interface SupportItem {
  id: string;
  code: string;
  name: string;
  discipline: string;
  category: string;
  unit: 'H' | 'E';
  priceLimitNationalCents: number;
  priceLimitRemoteCents: number;
  priceLimitVeryRemoteCents: number;
  effectiveFrom: string;
  sourceNote: string;
  active: boolean;
}

export async function listSupportItemsTx(tx: Tx, ctx: TenantContext, opts: { activeOnly?: boolean } = {}): Promise<SupportItem[]> {
  return tx<SupportItem[]>`
    select id, code, name, discipline, category, unit, price_limit_national_cents, price_limit_remote_cents,
           price_limit_very_remote_cents, effective_from, source_note, active
    from support_items where org_id = ${ctx.orgId} ${opts.activeOnly ? tx`and active` : tx``}
    order by discipline, code`;
}

export async function listSupportItems(ctx: TenantContext, opts: { activeOnly?: boolean } = {}): Promise<SupportItem[]> {
  return withTenant(ctx, (tx) => listSupportItemsTx(tx, ctx, opts));
}
