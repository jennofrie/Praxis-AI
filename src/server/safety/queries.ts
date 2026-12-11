import 'server-only';
import type { Tx } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';
import type { ConsentKind, RiskKind, RiskSeverity } from '@/domain/ndis';

export interface Consent {
  id: string;
  kind: ConsentKind;
  method: 'written' | 'verbal' | 'digital';
  grantedOn: string;
  expiresOn: string | null;
  revokedAt: Date | null;
  notes: string | null;
  recordedBy: string | null;
}

export type ConsentState = 'active' | 'expiring' | 'expired' | 'revoked' | 'missing';

export function consentState(c: Consent | undefined, today: string, expiringDays = 30): ConsentState {
  if (!c) return 'missing';
  if (c.revokedAt) return 'revoked';
  if (c.expiresOn && c.expiresOn < today) return 'expired';
  if (c.expiresOn) {
    const days = (Date.parse(c.expiresOn) - Date.parse(today)) / 86_400_000;
    if (days <= expiringDays) return 'expiring';
  }
  return 'active';
}

export async function listConsentsTx(tx: Tx, ctx: TenantContext, participantId: string): Promise<Consent[]> {
  return tx<Consent[]>`
    select c.id, c.kind, c.method, c.granted_on, c.expires_on, c.revoked_at, c.notes, u.full_name as recorded_by
    from consents c left join app_users u on u.id = c.recorded_by
    where c.participant_id = ${participantId} and c.org_id = ${ctx.orgId}
    order by c.granted_on desc, c.created_at desc`;
}

/** The newest consent record of each kind decides that kind's current state. */
export function latestByKind(consents: Consent[]): Partial<Record<ConsentKind, Consent>> {
  const out: Partial<Record<ConsentKind, Consent>> = {};
  for (const c of consents) if (!out[c.kind]) out[c.kind] = c;
  return out;
}

export interface RiskFlag {
  id: string;
  kind: RiskKind;
  severity: RiskSeverity;
  title: string;
  detail: string | null;
  source: 'measure' | 'manual' | 'ai_cue';
  sourceId: string | null;
  status: 'open' | 'monitoring' | 'resolved';
  reportable: boolean;
  notifyBy: Date | null;
  raisedBy: string | null;
  raisedAt: Date;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  resolutionNote: string | null;
}

export async function listRisksTx(tx: Tx, ctx: TenantContext, participantId: string): Promise<RiskFlag[]> {
  return tx<RiskFlag[]>`
    select r.id, r.kind, r.severity, r.title, r.detail, r.source, r.source_id, r.status, r.reportable, r.notify_by,
           ru.full_name as raised_by, r.raised_at, r.resolved_at, xu.full_name as resolved_by, r.resolution_note
    from risk_flags r
    left join app_users ru on ru.id = r.raised_by
    left join app_users xu on xu.id = r.resolved_by
    where r.participant_id = ${participantId} and r.org_id = ${ctx.orgId}
    order by (r.status = 'resolved'), case r.severity when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end, r.raised_at desc`;
}

export interface CareTeamMember {
  id: string;
  userId: string | null;
  name: string;
  organisation: string | null;
  email: string | null;
  discipline: string;
  roleLabel: string;
  active: boolean;
  internal: boolean;
}

export async function listCareTeamTx(tx: Tx, ctx: TenantContext, participantId: string): Promise<CareTeamMember[]> {
  return tx<CareTeamMember[]>`
    select c.id, c.user_id, coalesce(u.full_name, c.external_name) as name,
           case when c.user_id is not null then o.name else c.external_org end as organisation,
           coalesce(u.email, c.external_email) as email, c.discipline, c.role_label, c.active, c.user_id is not null as internal
    from care_team c
    left join app_users u on u.id = c.user_id
    left join organisations o on o.id = c.org_id
    where c.participant_id = ${participantId} and c.org_id = ${ctx.orgId}
    order by c.active desc, c.user_id is null, c.created_at`;
}
