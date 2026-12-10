import 'server-only';
import type { Tx } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';

export interface PlanBudget {
  id: string;
  category: string;
  label: string;
  allocatedCents: number;
  externalSpentCents: number;
  externalSpentAsOf: string | null;
  /** Billable sessions delivered by this practice that map to this category. */
  practiceSpentCents: number;
  practiceSessions: number;
}

export interface Plan {
  id: string;
  participantId: string;
  startDate: string;
  endDate: string;
  management: 'agency' | 'plan' | 'self' | 'combination';
  status: 'active' | 'ended' | 'under_review';
  reassessmentDate: string | null;
  notes: string | null;
  budgets: PlanBudget[];
}

export async function listPlansTx(tx: Tx, ctx: TenantContext, participantId: string): Promise<Plan[]> {
  const plans = await tx<Omit<Plan, 'budgets'>[]>`
    select id, participant_id, start_date, end_date, management, status, reassessment_date, notes
    from ndis_plans where participant_id = ${participantId} and org_id = ${ctx.orgId}
    order by start_date desc`;
  if (plans.length === 0) return [];
  const budgets = await tx<(PlanBudget & { planId: string })[]>`
    select b.id, b.plan_id, b.category, b.label, b.allocated_cents, b.external_spent_cents, b.external_spent_as_of,
           coalesce(s.spent, 0) as practice_spent_cents, coalesce(s.n, 0) as practice_sessions
    from plan_budgets b
    join ndis_plans pl on pl.id = b.plan_id
    left join lateral (
      select sum(se.amount_cents) as spent, count(*) as n
      from sessions se join support_items si on si.code = se.support_item_code and si.org_id = se.org_id
      where se.participant_id = pl.participant_id and se.billable and se.amount_cents is not null
        and se.session_date between pl.start_date and pl.end_date and si.category = b.category
    ) s on true
    where b.plan_id in ${tx(plans.map((p) => p.id))}
    order by b.category`;
  return plans.map((p) => ({ ...p, budgets: budgets.filter((b) => b.planId === p.id) }));
}

export function currentPlan(plans: Plan[], today: string): Plan | null {
  return plans.find((p) => p.status !== 'ended' && p.startDate <= today && p.endDate >= today) ?? plans.find((p) => p.status !== 'ended') ?? null;
}
