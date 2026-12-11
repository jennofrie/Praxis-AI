import 'server-only';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import type { SessionMode } from '@/domain/ndis';

export interface SessionListItem {
  id: string;
  participantId: string;
  participantName: string;
  clinicianId: string;
  clinicianName: string;
  sessionDate: string;
  startTime: string | null;
  durationMinutes: number;
  mode: SessionMode;
  status: 'draft' | 'signed';
  signedAt: Date | null;
  createdAt: Date;
  amountCents: number | null;
  billable: boolean;
  excerpt: string;
  amendments: number;
  goalCount: number;
}

export async function listSessions(
  ctx: TenantContext,
  opts: { participantId?: string; mine?: boolean; status?: 'draft' | 'signed'; limit?: number } = {},
): Promise<SessionListItem[]> {
  return withTenant(ctx, (tx) => listSessionsTx(tx, ctx, opts));
}

export async function listSessionsTx(
  tx: Tx,
  ctx: TenantContext,
  opts: { participantId?: string; mine?: boolean; status?: 'draft' | 'signed'; limit?: number } = {},
): Promise<SessionListItem[]> {
  return tx<SessionListItem[]>`
    select s.id, s.participant_id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name,
           s.clinician_id, u.full_name as clinician_name, s.session_date, to_char(s.start_time, 'HH24:MI') as start_time,
           s.duration_minutes, s.mode, s.status, s.signed_at, s.created_at, s.amount_cents, s.billable,
           left(regexp_replace(coalesce(s.soap ->> 's', '') || ' ' || s.note, '\\s+', ' ', 'g'), 180) as excerpt,
           (select count(*) from session_amendments a where a.session_id = s.id) as amendments,
           (select count(*) from session_goals g where g.session_id = s.id) as goal_count
    from sessions s
    join participants p on p.id = s.participant_id
    join app_users u on u.id = s.clinician_id
    where s.org_id = ${ctx.orgId}
      ${opts.participantId ? tx`and s.participant_id = ${opts.participantId}` : tx``}
      ${opts.mine ? tx`and s.clinician_id = ${ctx.userId}` : tx``}
      ${opts.status ? tx`and s.status = ${opts.status}` : tx``}
    order by s.session_date desc, s.start_time desc nulls last, s.created_at desc
    limit ${opts.limit ?? 200}`;
}

export interface Soap {
  s: string;
  o: string;
  a: string;
  p: string;
}

export interface Amendment {
  id: string;
  authorName: string;
  reason: string;
  body: string;
  createdAt: Date;
}

export interface SessionDetail extends SessionListItem {
  location: string | null;
  note: string;
  soap: Soap | null;
  aiStructured: boolean;
  supportItemCode: string | null;
  supportItemName: string | null;
  rateCents: number | null;
  signedByName: string | null;
  goalIds: string[];
  amendmentList: Amendment[];
}

export async function getSessionTx(tx: Tx, ctx: TenantContext, id: string): Promise<SessionDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await tx<Omit<SessionDetail, 'amendmentList'>[]>`
    select s.id, s.participant_id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name,
           s.clinician_id, u.full_name as clinician_name, s.session_date, to_char(s.start_time, 'HH24:MI') as start_time,
           s.duration_minutes, s.mode, s.status, s.signed_at, s.created_at, s.amount_cents, s.billable, '' as excerpt,
           s.location, s.note, s.soap, s.ai_structured, s.support_item_code, si.name as support_item_name, s.rate_cents,
           su.full_name as signed_by_name,
           coalesce((select array_agg(g.goal_id) from session_goals g where g.session_id = s.id), '{}') as goal_ids,
           (select count(*) from session_amendments a where a.session_id = s.id) as amendments,
           (select count(*) from session_goals g where g.session_id = s.id) as goal_count
    from sessions s
    join participants p on p.id = s.participant_id
    join app_users u on u.id = s.clinician_id
    left join app_users su on su.id = s.signed_by
    left join support_items si on si.code = s.support_item_code and si.org_id = s.org_id
    where s.id = ${id} and s.org_id = ${ctx.orgId}`;
  if (!row) return null;
  const amendmentList = await tx<Amendment[]>`
    select a.id, u.full_name as author_name, a.reason, a.body, a.created_at
    from session_amendments a join app_users u on u.id = a.author_id
    where a.session_id = ${id} order by a.created_at`;
  return { ...row, amendmentList };
}

export async function getSession(ctx: TenantContext, id: string): Promise<SessionDetail | null> {
  return withTenant(ctx, (tx) => getSessionTx(tx, ctx, id));
}
