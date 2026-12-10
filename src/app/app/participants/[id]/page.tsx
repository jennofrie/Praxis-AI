import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Notice } from '@/components/ui/misc';
import { BudgetForecastRow } from '@/components/funding/BudgetForecast';
import { Timeline } from '@/components/record/Timeline';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { listPlansTx, currentPlan } from '@/server/plans/queries';
import { listGoalsTx } from '@/server/goals/queries';
import { consentState, latestByKind, listCareTeamTx, listConsentsTx, listRisksTx } from '@/server/safety/queries';
import { groupByInstrument, listParticipantMeasuresTx } from '@/server/measures/queries';
import { participantTimelineTx } from '@/server/timeline';
import { todayISO, daysBetween } from '@/domain/dates';
import { gasInterpretation, gasTScore, type GasLevel } from '@/domain/gas';
import { getInstrument } from '@/domain/measures/registry';
import { summariseSeries } from '@/domain/measures/change';
import { CARE_DISCIPLINES, CONSENT_KINDS, PLAN_MANAGEMENT, type ConsentKind } from '@/domain/ndis';
import { fmtDate } from '@/lib/format';

export default async function ParticipantOverview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; saved?: string }> }) {
  const { id } = await params;
  const { created, saved } = await searchParams;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const today = todayISO();
  const d = await withTenant(ctx, async (tx) => ({
    plans: await listPlansTx(tx, ctx, id),
    goals: await listGoalsTx(tx, ctx, id),
    consents: await listConsentsTx(tx, ctx, id),
    risks: await listRisksTx(tx, ctx, id),
    team: await listCareTeamTx(tx, ctx, id),
    measures: await listParticipantMeasuresTx(tx, ctx, id),
    timeline: await participantTimelineTx(tx, ctx, id, 25),
  }));
  const plan = currentPlan(d.plans, today);
  const activeGoals = d.goals.filter((g) => g.status === 'active' || g.status === 'achieved');
  const rated = activeGoals.filter((g) => g.reviews[0]);
  const tScore = rated.length ? gasTScore(rated.map((g) => ({ weight: g.gasWeight, level: g.reviews[0]!.gasLevel as GasLevel }))) : null;
  const consentByKind = latestByKind(d.consents);
  const openRisks = d.risks.filter((r) => r.status !== 'resolved');
  const series = [...groupByInstrument(d.measures).entries()];

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {created ? <Notice tone="positive" title="Participant created">Next: record consent, add the NDIS plan, then set goals.</Notice> : null}
        {saved ? <Notice tone="positive">Details saved.</Notice> : null}
        {openRisks.some((r) => r.severity === 'critical' || r.severity === 'high') ? (
          <Notice tone="danger" title="Open safety risk">
            {openRisks[0]!.title}.{' '}
            <Link className="underline" href={`/app/participants/${id}/safety`}>
              Review the safety plan
            </Link>
          </Notice>
        ) : null}

        <Card>
          <CardHeader
            eyebrow="NDIS plan"
            title={plan ? `${fmtDate(plan.startDate)} – ${fmtDate(plan.endDate)}` : 'No plan recorded'}
            description={plan ? `${PLAN_MANAGEMENT[plan.management]} · ${Math.max(0, daysBetween(today, plan.endDate))} days remaining` : 'Add the plan to unlock funding forecasts.'}
            action={
              <Link href={`/app/participants/${id}/funding`} className="inline-flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink">
                Funding <ArrowUpRight className="size-3.5" />
              </Link>
            }
          />
          <CardBody className="divide-y divide-line py-1">
            {plan?.budgets.length ? plan.budgets.map((b) => <BudgetForecastRow key={b.id} budget={b} plan={plan} asOf={today} compact />) : <p className="py-4 text-[13px] text-ink-3">No budget categories yet.</p>}
          </CardBody>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              eyebrow="Goal attainment"
              title={tScore !== null ? `GAS T-score ${tScore.toFixed(1)}` : 'Goals'}
              description={tScore !== null ? gasInterpretation(tScore) : `${activeGoals.length} active goal${activeGoals.length === 1 ? '' : 's'}`}
              action={
                <Link href={`/app/participants/${id}/goals`} className="inline-flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink">
                  Goals <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            <CardBody className="space-y-3">
              {activeGoals.length === 0 ? <p className="text-[13px] text-ink-3">No goals yet.</p> : null}
              {activeGoals.slice(0, 5).map((g) => {
                const lvl = g.reviews[0]?.gasLevel;
                return (
                  <div key={g.id} className="flex items-start justify-between gap-3">
                    <span className="text-[13.5px] text-ink">{g.title}</span>
                    {lvl !== undefined ? (
                      <Badge tone={lvl > 0 ? 'positive' : lvl === 0 ? 'info' : 'caution'}>
                        {lvl > 0 ? '+' : ''}
                        {lvl}
                      </Badge>
                    ) : (
                      <Badge>Not rated</Badge>
                    )}
                  </div>
                );
              })}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Outcome measures"
              title="Latest results"
              action={
                <Link href={`/app/participants/${id}/measures`} className="inline-flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink">
                  Measures <ArrowUpRight className="size-3.5" />
                </Link>
              }
            />
            <CardBody className="space-y-3">
              {series.length === 0 ? <p className="text-[13px] text-ink-3">No measures administered yet.</p> : null}
              {series.map(([instId, rows]) => {
                const inst = getInstrument(instId);
                const s = summariseSeries(inst, rows.map((r) => ({ date: r.administeredOn, total: r.total })));
                const latest = rows[rows.length - 1]!;
                return (
                  <div key={instId} className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[13.5px] font-medium text-ink">
                        {inst.shortName} <span className="numeric font-normal text-ink-2">{latest.total}</span>
                      </div>
                      <div className="text-[12px] text-ink-3">
                        {latest.band} · {fmtDate(latest.administeredOn)}
                      </div>
                    </div>
                    {s && s.count > 1 ? (
                      <Badge tone={s.sinceBaseline.direction === 'improved' ? 'positive' : s.sinceBaseline.direction === 'deteriorated' ? 'danger' : 'neutral'}>
                        {s.sinceBaseline.direction === 'no-reliable-change' ? 'No reliable change' : s.sinceBaseline.direction === 'improved' ? 'Reliable improvement' : 'Reliable deterioration'}
                      </Badge>
                    ) : null}
                  </div>
                );
              })}
            </CardBody>
          </Card>
        </div>

        <Card>
          <CardHeader eyebrow="Record" title="Timeline" description="Everything recorded for this participant, newest first." />
          <CardBody>
            <Timeline events={d.timeline} />
          </CardBody>
        </Card>
      </div>

      <aside className="space-y-6">
        <Card>
          <CardHeader eyebrow="Consent" title="Consent register" />
          <CardBody className="space-y-2.5">
            {(Object.keys(CONSENT_KINDS) as ConsentKind[]).map((k) => {
              const st = consentState(consentByKind[k], today);
              return (
                <div key={k} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-ink-2">{CONSENT_KINDS[k]}</span>
                  <Badge tone={st === 'active' ? 'positive' : st === 'expiring' ? 'caution' : st === 'missing' ? 'neutral' : 'danger'}>
                    {st === 'active' ? 'Current' : st === 'expiring' ? `Expires ${fmtDate(consentByKind[k]!.expiresOn)}` : st}
                  </Badge>
                </div>
              );
            })}
            <Link href={`/app/participants/${id}/safety`} className="block pt-1 text-[12.5px] text-ink-3 hover:text-ink">
              Manage consent →
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="People" title="Care team" />
          <CardBody className="space-y-3">
            {d.team.filter((m) => m.active).map((m) => (
              <div key={m.id} className="text-[13px]">
                <div className="font-medium text-ink">{m.name}</div>
                <div className="text-[12px] text-ink-3">
                  {m.roleLabel} · {CARE_DISCIPLINES[m.discipline as keyof typeof CARE_DISCIPLINES] ?? m.discipline}
                  {m.organisation && !m.internal ? ` · ${m.organisation}` : ''}
                </div>
              </div>
            ))}
            {d.team.length === 0 ? <p className="text-[13px] text-ink-3">No one assigned.</p> : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="Safety" title={openRisks.length ? `${openRisks.length} open risk${openRisks.length > 1 ? 's' : ''}` : 'No open risks'} />
          <CardBody className="space-y-3">
            {openRisks.slice(0, 4).map((r) => (
              <div key={r.id} className="text-[13px]">
                <div className="flex items-center gap-2">
                  <Badge tone={r.severity === 'critical' || r.severity === 'high' ? 'danger' : 'caution'}>{r.severity}</Badge>
                  <span className="font-medium text-ink">{r.title}</span>
                </div>
                {r.reportable && r.notifyBy ? <div className="mt-1 text-[12px] text-danger">Commission notification due {fmtDate(r.notifyBy.toISOString().slice(0, 10))}</div> : null}
              </div>
            ))}
            <Link href={`/app/participants/${id}/safety`} className="block text-[12.5px] text-ink-3 hover:text-ink">
              Risk register →
            </Link>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
