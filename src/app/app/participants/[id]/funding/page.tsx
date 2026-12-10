import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BudgetForecastRow, forecastFor } from '@/components/funding/BudgetForecast';
import { BudgetEditForm, NewPlanForm } from '@/components/record/PlanForms';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { currentPlan, listPlansTx } from '@/server/plans/queries';
import { listSupportItemsTx } from '@/server/catalogue';
import { getParticipantTx } from '@/server/participants/queries';
import { todayISO, addDays } from '@/domain/dates';
import { sessionsAffordable } from '@/domain/funding';
import { formatMoney, priceLimitFor } from '@/domain/pricing';
import { PLAN_MANAGEMENT } from '@/domain/ndis';
import { fmtDate } from '@/lib/format';

export default async function FundingTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const today = todayISO();
  const { plans, items, participant, usual } = await withTenant(ctx, async (tx) => ({
    plans: await listPlansTx(tx, ctx, id),
    items: await listSupportItemsTx(tx, ctx, { activeOnly: true }),
    participant: await getParticipantTx(tx, ctx, id),
    // The item this participant is most often billed under drives the "hours left" estimate.
    usual: (await tx<{ code: string }[]>`
      select support_item_code as code from sessions where participant_id = ${id} and support_item_code is not null
      group by support_item_code order by count(*) desc limit 1`)[0]?.code,
  }));
  const plan = currentPlan(plans, today);
  const myItem = items.find((i) => i.code === usual) ?? items.find((i) => i.discipline === user.discipline) ?? items[0];
  const myRate = myItem && participant ? priceLimitFor(myItem, participant.remoteness) : null;

  return (
    <div className="space-y-6">
      {plan ? (
        <Card>
          <CardHeader
            eyebrow="Current plan"
            title={`${fmtDate(plan.startDate)} – ${fmtDate(plan.endDate)}`}
            description={`${PLAN_MANAGEMENT[plan.management]}${plan.reassessmentDate ? ` · reassessment ${fmtDate(plan.reassessmentDate)}` : ''}`}
            action={<Badge tone={plan.status === 'active' ? 'positive' : 'caution'}>{plan.status.replace('_', ' ')}</Badge>}
          />
          <CardBody className="divide-y divide-line py-0">
            {plan.budgets.map((b) => {
              const f = forecastFor(b, plan, today);
              return (
                <div key={b.id} className="py-2">
                  <BudgetForecastRow budget={b} plan={plan} asOf={today} />
                  <div className="grid gap-4 rounded-2xl bg-surface-2/60 p-4 text-[12.5px] sm:grid-cols-4">
                    <Metric label="This practice" value={`${formatMoney(b.practiceSpentCents, { cents: false })} · ${b.practiceSessions} sessions`} />
                    <Metric label="Burn per week" value={formatMoney(f.burnPerWeekCents, { cents: false })} />
                    <Metric label="Remaining" value={formatMoney(Math.max(0, f.remainingCents), { cents: false })} />
                    <Metric
                      label={myItem ? `Hours left at ${formatMoney(myRate ?? 0)}` : 'Hours left'}
                      value={myRate ? String(sessionsAffordable(Math.max(0, f.remainingCents), myRate)) : '—'}
                    />
                  </div>
                  <details className="group mt-3">
                    <summary className="cursor-pointer list-none text-[12.5px] text-ink-3 hover:text-ink">Edit allocation and other-provider spend</summary>
                    <div className="mt-3">
                      <BudgetEditForm participantId={id} budgetId={b.id} allocated={b.allocatedCents} external={b.externalSpentCents} externalAsOf={b.externalSpentAsOf} />
                    </div>
                  </details>
                </div>
              );
            })}
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          eyebrow={plan ? 'New plan' : 'Add NDIS plan'}
          title={plan ? 'Record a new or reassessed plan' : 'Record the participant’s NDIS plan'}
          description="Earlier active plans end automatically when a new plan starts. Spend is calculated from billable sessions."
        />
        <CardBody>
          <NewPlanForm participantId={id} defaultStart={plan ? addDays(plan.endDate, 1) : today} />
        </CardBody>
      </Card>

      {plans.filter((p) => p.id !== plan?.id).length ? (
        <Card>
          <CardHeader eyebrow="History" title="Previous plans" />
          <CardBody className="space-y-2 text-[13px]">
            {plans
              .filter((p) => p.id !== plan?.id)
              .map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span className="text-ink-2">
                    {fmtDate(p.startDate)} – {fmtDate(p.endDate)}
                  </span>
                  <span className="numeric text-ink-3">{formatMoney(p.budgets.reduce((a, b) => a + b.allocatedCents, 0), { cents: false })}</span>
                </div>
              ))}
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-ink-3">{label}</div>
      <div className="numeric mt-0.5 text-[13.5px] text-ink">{value}</div>
    </div>
  );
}
