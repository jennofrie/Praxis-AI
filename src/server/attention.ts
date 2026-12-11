import 'server-only';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import type { Tx } from '@/server/db/client';
import { buildAttention, type AttentionInput, type AttentionItem, type AttentionSettings } from '@/domain/attention';
import { todayISO } from '@/domain/dates';

export async function getSettingsTx(tx: Tx, ctx: TenantContext): Promise<AttentionSettings> {
  const [s] = await tx<AttentionSettings[]>`
    select note_due_hours, note_overdue_hours, measure_review_days, plan_ending_days, consent_expiring_days
    from org_settings where org_id = ${ctx.orgId}`;
  return s ?? { noteDueHours: 24, noteOverdueHours: 48, measureReviewDays: 90, planEndingDays: 60, consentExpiringDays: 30 };
}

/** Gathers everything the attention engine needs for the whole practice, in one tenant transaction. */
export async function loadAttentionInputTx(tx: Tx, ctx: TenantContext, now = new Date()): Promise<AttentionInput> {
  const today = todayISO(now);
  const settings = await getSettingsTx(tx, ctx);
  const participants = await tx<AttentionInput['participants']>`
    select p.id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as name, p.status,
           array_remove(array_agg(distinct c.user_id) || array[p.primary_clinician_id], null) as owner_ids
    from participants p left join care_team c on c.participant_id = p.id and c.active and c.user_id is not null
    where p.org_id = ${ctx.orgId} and p.status <> 'discharged'
    group by p.id`;
  const risks = await tx<AttentionInput['risks']>`
    select id, participant_id, severity, title, reportable, notify_by, status from risk_flags
    where org_id = ${ctx.orgId} and status <> 'resolved'`;
  const drafts = await tx<AttentionInput['drafts']>`
    select id, participant_id, session_date, clinician_id from sessions where org_id = ${ctx.orgId} and status = 'draft'`;
  const consents = await tx<AttentionInput['consents']>`
    select distinct on (participant_id, kind) participant_id, kind, expires_on, revoked_at
    from consents where org_id = ${ctx.orgId} order by participant_id, kind, granted_on desc, created_at desc`;
  const planRows = await tx<{ participantId: string; planId: string; startDate: string; endDate: string; hasReassessmentReport: boolean }[]>`
    select distinct on (pl.participant_id) pl.participant_id, pl.id as plan_id, pl.start_date, pl.end_date,
           exists (select 1 from reports r where r.participant_id = pl.participant_id and r.report_type = 'plan_reassessment'
                   and r.created_at >= pl.start_date) as has_reassessment_report
    from ndis_plans pl where pl.org_id = ${ctx.orgId} and pl.status <> 'ended'
    order by pl.participant_id, pl.start_date desc`;
  const budgetRows = planRows.length
    ? await tx<{ planId: string; category: string; label: string; allocatedCents: number; spentCents: number }[]>`
        select b.plan_id, b.category, b.label, b.allocated_cents,
               b.external_spent_cents + coalesce((
                 select sum(se.amount_cents) from sessions se
                 join support_items si on si.code = se.support_item_code and si.org_id = se.org_id
                 where se.participant_id = pl.participant_id and se.billable and se.session_date between pl.start_date and pl.end_date
                   and si.category = b.category), 0) as spent_cents
        from plan_budgets b join ndis_plans pl on pl.id = b.plan_id
        where b.plan_id = any(${planRows.map((p) => p.planId)})`
    : [];
  const plans = planRows.map((p) => ({
    participantId: p.participantId,
    startDate: p.startDate,
    endDate: p.endDate,
    hasReassessmentReport: p.hasReassessmentReport,
    budgets: budgetRows.filter((b) => b.planId === p.planId).map(({ category, label, allocatedCents, spentCents }) => ({ category, label, allocatedCents, spentCents })),
  }));
  const measures = await tx<AttentionInput['measures']>`
    select p.id as participant_id,
           (select max(m.administered_on) from measure_administrations m where m.participant_id = p.id and m.voided_at is null) as last_date,
           exists (select 1 from goals g where g.participant_id = p.id and g.status = 'active') as has_active_goals
    from participants p where p.org_id = ${ctx.orgId} and p.status = 'active'`;
  const draftReports = await tx<AttentionInput['draftReports']>`
    select id, participant_id, title, created_at, author_id from reports where org_id = ${ctx.orgId} and status = 'draft'`;
  return { today, now, settings, participants, risks, drafts, consents, plans, measures, draftReports };
}

export async function loadAttention(ctx: TenantContext): Promise<AttentionItem[]> {
  return withTenant(ctx, async (tx) => buildAttention(await loadAttentionInputTx(tx, ctx)));
}
