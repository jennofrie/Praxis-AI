import 'server-only';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import type { CriticalFlag, InstrumentId, SubscaleResult } from '@/domain/measures/types';

export interface MeasureRow {
  id: string;
  participantId: string;
  participantName: string;
  instrument: InstrumentId;
  administeredOn: string;
  administeredBy: string;
  responses: number[];
  total: number;
  subscales: Record<string, SubscaleResult> | null;
  band: string;
  bandLevel: number;
  critical: CriticalFlag[];
  notes: string | null;
  voidedAt: Date | null;
  voidedReason: string | null;
  createdAt: Date;
}

const SELECT = (tx: Tx) => tx`
  select m.id, m.participant_id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name,
         m.instrument, m.administered_on, u.full_name as administered_by, m.responses, m.total, m.subscales, m.band, m.band_level,
         m.critical, m.notes, m.voided_at, m.voided_reason, m.created_at
  from measure_administrations m
  join participants p on p.id = m.participant_id
  join app_users u on u.id = m.administered_by`;

export async function listParticipantMeasuresTx(tx: Tx, ctx: TenantContext, participantId: string, opts: { includeVoided?: boolean } = {}): Promise<MeasureRow[]> {
  return tx<MeasureRow[]>`${SELECT(tx)}
    where m.participant_id = ${participantId} and m.org_id = ${ctx.orgId} ${opts.includeVoided ? tx`` : tx`and m.voided_at is null`}
    order by m.administered_on, m.created_at`;
}

export async function getMeasureTx(tx: Tx, ctx: TenantContext, id: string): Promise<MeasureRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await tx<MeasureRow[]>`${SELECT(tx)} where m.id = ${id} and m.org_id = ${ctx.orgId}`;
  return row ?? null;
}

export async function listRecentMeasures(ctx: TenantContext, limit = 60): Promise<MeasureRow[]> {
  return withTenant(ctx, (tx) => tx<MeasureRow[]>`${SELECT(tx)}
    where m.org_id = ${ctx.orgId} and m.voided_at is null
    order by m.administered_on desc, m.created_at desc limit ${limit}`);
}

/** Groups by instrument, preserving date order within each series. */
export function groupByInstrument(rows: MeasureRow[]): Map<InstrumentId, MeasureRow[]> {
  const out = new Map<InstrumentId, MeasureRow[]>();
  for (const r of rows) out.set(r.instrument, [...(out.get(r.instrument) ?? []), r]);
  return out;
}
