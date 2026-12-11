import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader, Stat } from '@/components/ui/misc';
import { displayStatus } from '@/components/funding/BudgetForecast';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { loadAttentionInputTx } from '@/server/attention';
import { BUDGET_STATUS_LABEL, forecastBudget, type BudgetStatus } from '@/domain/funding';
import { formatMoney } from '@/domain/pricing';
import { fmtDate } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Funding' };

const ORDER: Record<BudgetStatus, number> = { exhausted: 0, 'over-burn': 1, 'under-utilised': 2, 'on-track': 3, 'not-started': 4 };

export default async function FundingPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const { status } = await searchParams;
  const input = await withTenant(ctx, (tx) => loadAttentionInputTx(tx, ctx));
  const names = new Map(input.participants.map((p) => [p.id, p.name]));
  const rows = input.plans
    .filter((p) => input.participants.find((x) => x.id === p.participantId)?.status === 'active')
    .flatMap((plan) =>
      plan.budgets.map((b) => ({
        participantId: plan.participantId,
        name: names.get(plan.participantId) ?? '—',
        plan,
        b,
        f: forecastBudget({ budgetCents: b.allocatedCents, spentCents: b.spentCents, planStart: plan.startDate, planEnd: plan.endDate, asOf: input.today }),
      })),
    )
    .sort((a, b) => ORDER[a.f.status] - ORDER[b.f.status] || b.f.varianceCents - a.f.varianceCents);
  const shown = status ? rows.filter((r) => r.f.status === status && (status === 'exhausted' || !r.b.category.startsWith('CAPITAL'))) : rows;
  const total = rows.reduce((a, r) => a + r.b.allocatedCents, 0);
  const spent = rows.reduce((a, r) => a + r.b.spentCents, 0);
  const count = (s: BudgetStatus) => rows.filter((r) => r.f.status === s && (s === 'exhausted' || !r.b.category.startsWith('CAPITAL'))).length;

  return (
    <>
      <PageHeader eyebrow="Funding forecaster" title="Funding across the caseload" description="Every active plan category, projected to plan end at its current burn rate. Spend combines this practice’s billable sessions with spend recorded for other providers." />
      <Card className="mb-6 grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Allocated (active plans)" value={formatMoney(total, { cents: false })} sub={`${rows.length} budget categories`} />
        <Stat label="Spent to date" value={formatMoney(spent, { cents: false })} sub={total ? `${Math.round((spent / total) * 100)}% utilised` : '—'} />
        <Stat label="At risk of running out" value={count('over-burn') + count('exhausted')} sub={`${count('exhausted')} already exhausted`} tone={count('over-burn') + count('exhausted') ? 'danger' : undefined} />
        <Stat label="Under-utilised" value={count('under-utilised')} sub="Participants may be missing supports" tone={count('under-utilised') ? 'caution' : undefined} />
      </Card>
      <Card className="overflow-hidden">
        <CardHeader
          title="Plan categories"
          action={
            <nav className="flex flex-wrap gap-1 text-[12.5px]">
              {(['', 'exhausted', 'over-burn', 'under-utilised', 'on-track'] as const).map((s) => (
                <Link key={s || 'all'} href={s ? `?status=${s}` : '/app/funding'} className={cn('rounded-full px-2.5 py-1', (status ?? '') === s ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05]')}>
                  {s ? BUDGET_STATUS_LABEL[s] : 'All'}
                </Link>
              ))}
            </nav>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-hair text-xs uppercase tracking-wide text-ink-3">
                <th className="px-5 py-3 font-medium">Participant</th>
                <th className="px-3 py-3 font-medium">Category</th>
                <th className="px-3 py-3 font-medium">Used vs time</th>
                <th className="px-3 py-3 text-right font-medium">Spent / allocated</th>
                <th className="px-3 py-3 font-medium">Projection</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={`${r.participantId}-${r.b.category}`} className="border-b border-hair last:border-0 hover:bg-white/[0.05]">
                  <td className="px-5 py-3">
                    <Link href={`/app/participants/${r.participantId}/funding`} className="font-medium text-ink hover:underline">
                      {r.name}
                    </Link>
                    <div className="text-[12px] text-ink-3">Plan ends {fmtDate(r.plan.endDate)}</div>
                  </td>
                  <td className="px-3 py-3 text-ink-2">{r.b.label}</td>
                  <td className="w-44 px-3 py-3">
                    <div className="relative h-1.5 rounded-full bg-white/[0.06]">
                      <div className={cn('h-full rounded-full', r.f.status === 'over-burn' || r.f.status === 'exhausted' ? 'bg-danger' : r.f.status === 'under-utilised' ? 'bg-caution' : 'bg-positive')} style={{ width: `${Math.min(100, r.f.utilisation * 100)}%` }} />
                      <span className="absolute -top-1 h-3.5 w-0.5 bg-white" style={{ left: `${r.f.elapsedFraction * 100}%` }} />
                    </div>
                    <div className="mt-1 text-[11.5px] text-ink-3">
                      {Math.round(r.f.utilisation * 100)}% used · {Math.round(r.f.elapsedFraction * 100)}% time
                    </div>
                  </td>
                  <td className="numeric whitespace-nowrap px-3 py-3 text-right text-ink-2">
                    {formatMoney(r.b.spentCents, { cents: false })} / {formatMoney(r.b.allocatedCents, { cents: false })}
                  </td>
                  <td className="px-3 py-3 text-[12.5px]">
                    {r.f.projectedExhaustion ? (
                      <span className="text-danger">Runs out {fmtDate(r.f.projectedExhaustion)}</span>
                    ) : (
                      <span className="text-ink-2">
                        {formatMoney(r.b.allocatedCents - r.f.projectedSpendCents, { cents: false })} {r.b.allocatedCents - r.f.projectedSpendCents >= 0 ? 'left at end' : 'over'}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <Badge tone={displayStatus(r.b.category, r.f.status).tone} dot>
                      {displayStatus(r.b.category, r.f.status).label}
                    </Badge>
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-ink-3">
                    No plan categories match.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
