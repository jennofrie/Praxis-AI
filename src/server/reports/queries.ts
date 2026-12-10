import 'server-only';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import type { EvidenceItem, ReportSection } from '@/domain/evidence';
import type { ReportCheck } from '@/domain/report-check';
import type { ReportType } from '@/domain/report-drafting';

export interface ReportListItem {
  id: string;
  participantId: string;
  participantName: string;
  reportType: ReportType;
  title: string;
  status: 'draft' | 'signed';
  periodStart: string;
  periodEnd: string;
  authorName: string;
  provider: string | null;
  createdAt: Date;
  signedAt: Date | null;
  canSign: boolean | null;
}

export async function listReports(ctx: TenantContext, opts: { participantId?: string } = {}): Promise<ReportListItem[]> {
  return withTenant(ctx, (tx) => tx<ReportListItem[]>`
    select r.id, r.participant_id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name, r.report_type, r.title,
           r.status, r.period_start, r.period_end, u.full_name as author_name, r.provider, r.created_at, r.signed_at,
           (r.verification ->> 'canSign')::boolean as can_sign
    from reports r join participants p on p.id = r.participant_id join app_users u on u.id = r.author_id
    where r.org_id = ${ctx.orgId} ${opts.participantId ? tx`and r.participant_id = ${opts.participantId}` : tx``}
    order by r.created_at desc limit 200`);
}

export interface ReportDetail extends ReportListItem {
  sections: ReportSection[];
  evidencePack: EvidenceItem[];
  verification: (ReportCheck & { routing?: string; fallbackReason?: string | null }) | null;
  model: string | null;
  authorId: string;
  signedByName: string | null;
  signedByAhpra: string | null;
  attestation: string | null;
  ndisNumber: string | null;
  orgName: string;
  versions: { version: number; reason: string; createdAt: Date; createdBy: string | null }[];
}

export async function getReportTx(tx: Tx, ctx: TenantContext, id: string): Promise<ReportDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await tx<Omit<ReportDetail, 'versions'>[]>`
    select r.id, r.participant_id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name, r.report_type, r.title,
           r.status, r.period_start, r.period_end, u.full_name as author_name, r.provider, r.created_at, r.signed_at,
           (r.verification ->> 'canSign')::boolean as can_sign, r.sections, r.evidence_pack, r.verification, r.model, r.author_id,
           su.full_name as signed_by_name, su.ahpra_number as signed_by_ahpra, r.attestation, p.ndis_number, o.name as org_name
    from reports r join participants p on p.id = r.participant_id join app_users u on u.id = r.author_id
    join organisations o on o.id = r.org_id left join app_users su on su.id = r.signed_by
    where r.id = ${id} and r.org_id = ${ctx.orgId}`;
  if (!r) return null;
  const versions = await tx<ReportDetail['versions']>`
    select v.version, v.reason, v.created_at, u.full_name as created_by
    from report_versions v left join app_users u on u.id = v.created_by where v.report_id = ${id} order by v.version`;
  return { ...r, versions };
}
