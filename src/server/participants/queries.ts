import 'server-only';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';

export type ParticipantStatus = 'active' | 'paused' | 'discharged';

export interface ParticipantListItem {
  id: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  ndisNumber: string | null;
  status: ParticipantStatus;
  primaryDisability: string | null;
  primaryClinician: string | null;
  planEnd: string | null;
  openRisks: number;
  highestRisk: 'low' | 'medium' | 'high' | 'critical' | null;
  lastSession: string | null;
  aiConsent: boolean;
}

function likeEscape(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listParticipants(ctx: TenantContext, opts: { q?: string; status?: ParticipantStatus | 'all'; mine?: boolean } = {}): Promise<ParticipantListItem[]> {
  const q = opts.q?.trim();
  const status = opts.status ?? 'active';
  return withTenant(ctx, (tx) => tx<ParticipantListItem[]>`
    select p.id, p.first_name, p.last_name, p.preferred_name, p.ndis_number, p.status, p.primary_disability,
           u.full_name as primary_clinician,
           pl.end_date as plan_end,
           coalesce(r.open_risks, 0) as open_risks,
           r.highest_risk,
           (select max(s.session_date) from sessions s where s.participant_id = p.id) as last_session,
           has_active_consent(p.id, 'ai_processing') as ai_consent
    from participants p
    left join app_users u on u.id = p.primary_clinician_id
    left join lateral (
      select end_date from ndis_plans where participant_id = p.id and status <> 'ended' order by start_date desc limit 1
    ) pl on true
    left join lateral (
      select count(*) as open_risks,
             (array['low','medium','high','critical'])[max(case severity when 'low' then 1 when 'medium' then 2 when 'high' then 3 else 4 end)] as highest_risk
      from risk_flags where participant_id = p.id and status <> 'resolved'
    ) r on true
    where p.org_id = ${ctx.orgId}
      ${status !== 'all' ? tx`and p.status = ${status}` : tx``}
      ${opts.mine ? tx`and (p.primary_clinician_id = ${ctx.userId} or exists (select 1 from care_team c where c.participant_id = p.id and c.user_id = ${ctx.userId} and c.active))` : tx``}
      ${
        q
          ? tx`and ((p.first_name || ' ' || p.last_name) ilike ${'%' + likeEscape(q) + '%'}
                    or coalesce(p.preferred_name, '') ilike ${'%' + likeEscape(q) + '%'}
                    or p.ndis_number like ${likeEscape(q.replace(/\s/g, '')) + '%'})`
          : tx``
      }
    order by lower(p.last_name), lower(p.first_name)
    limit 500`);
}

export interface ParticipantDetail {
  id: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  pronouns: string | null;
  ndisNumber: string | null;
  dateOfBirth: string | null;
  primaryDisability: string | null;
  secondaryDisabilities: string[];
  communicationNeeds: string | null;
  suburb: string | null;
  state: string | null;
  remoteness: 'national' | 'remote' | 'very_remote';
  phone: string | null;
  email: string | null;
  nominee: string | null;
  status: ParticipantStatus;
  primaryClinicianId: string | null;
  primaryClinician: string | null;
  aiConsent: boolean;
  createdAt: Date;
}

export async function getParticipantTx(tx: Tx, ctx: TenantContext, id: string): Promise<ParticipantDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await tx<ParticipantDetail[]>`
    select p.id, p.first_name, p.last_name, p.preferred_name, p.pronouns, p.ndis_number, p.date_of_birth, p.primary_disability,
           p.secondary_disabilities, p.communication_needs, p.suburb, p.state, p.remoteness, p.phone, p.email, p.nominee, p.status,
           p.primary_clinician_id, u.full_name as primary_clinician, has_active_consent(p.id, 'ai_processing') as ai_consent, p.created_at
    from participants p left join app_users u on u.id = p.primary_clinician_id
    where p.id = ${id} and p.org_id = ${ctx.orgId}`;
  return row ?? null;
}

export async function getParticipant(ctx: TenantContext, id: string): Promise<ParticipantDetail | null> {
  return withTenant(ctx, (tx) => getParticipantTx(tx, ctx, id));
}

export interface Clinician {
  id: string;
  fullName: string;
  discipline: string;
  role: string;
}

export async function listClinicians(ctx: TenantContext): Promise<Clinician[]> {
  return withTenant(ctx, (tx) => tx<Clinician[]>`
    select id, full_name, discipline, role from app_users where org_id = ${ctx.orgId} and is_active order by full_name`);
}

export function displayName(p: { firstName: string; lastName: string; preferredName?: string | null }): string {
  return p.preferredName ? `${p.preferredName} ${p.lastName}` : `${p.firstName} ${p.lastName}`;
}

export function ageFrom(dob: string | null, today: string): number | null {
  if (!dob) return null;
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}
