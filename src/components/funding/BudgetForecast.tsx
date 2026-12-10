import { BUDGET_STATUS_LABEL, forecastBudget, type Forecast } from '@/domain/funding';
import { formatMoney } from '@/domain/pricing';
import { fmtDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Badge, type Tone } from '@/components/ui/badge';
import type { PlanBudget } from '@/server/plans/queries';

export function statusTone(status: Forecast['status']): Tone {
  return status === 'over-burn' || status === 'exhausted' ? 'danger' : status === 'under-utilised' ? 'caution' : status === 'on-track' ? 'positive' : 'neutral';
}

/** Capital categories are spent in lumps, so burn-rate statuses do not apply to them. */
export function displayStatus(category: string, status: Forecast['status']): { label: string; tone: Tone } {
  if (category.startsWith('CAPITAL') && status !== 'exhausted') return { label: 'Capital · lump sum', tone: 'neutral' };
  return { label: BUDGET_STATUS_LABEL[status], tone: statusTone(status) };
}

export function forecastFor(b: PlanBudget, plan: { startDate: string; endDate: string }, asOf: string): Forecast {
  return forecastBudget({
    budgetCents: b.allocatedCents,
    spentCents: b.practiceSpentCents + b.externalSpentCents,
    planStart: plan.startDate,
    planEnd: plan.endDate,
    asOf,
  });
}

/** One plan category: utilisation against time elapsed, status and projection. */
export function BudgetForecastRow({ budget, plan, asOf, compact }: { budget: PlanBudget; plan: { startDate: string; endDate: string }; asOf: string; compact?: boolean }) {
  const f = forecastFor(budget, plan, asOf);
  const usedPct = Math.min(100, f.utilisation * 100);
  const elapsedPct = f.elapsedFraction * 100;
  return (
    <div className={cn('py-3', !compact && 'py-4')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-medium text-ink">{budget.label}</div>
          <div className="text-[12px] text-ink-3">
            <span className="numeric text-ink-2">{formatMoney(f.spentCents, { cents: false })}</span> of{' '}
            <span className="numeric">{formatMoney(f.budgetCents, { cents: false })}</span>
            {budget.externalSpentCents > 0 ? <> · includes {formatMoney(budget.externalSpentCents, { cents: false })} other providers</> : null}
          </div>
        </div>
        <Badge tone={displayStatus(budget.category, f.status).tone} dot>
          {displayStatus(budget.category, f.status).label}
        </Badge>
      </div>
      <div className="relative mt-2.5 h-2 rounded-full bg-white/[0.06]" role="img" aria-label={`${Math.round(usedPct)}% used, ${Math.round(elapsedPct)}% of plan elapsed`}>
        <div
          className={cn('h-full rounded-full', f.status === 'over-burn' || f.status === 'exhausted' ? 'bg-danger' : f.status === 'under-utilised' ? 'bg-caution' : 'bg-positive')}
          style={{ width: `${usedPct}%` }}
        />
        <span className="absolute -top-1 h-4 w-0.5 rounded bg-white" style={{ left: `${elapsedPct}%` }} title="Today in the plan year" />
      </div>
      {!compact ? (
        <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-[12px] text-ink-3">
          <span>
            {Math.round(usedPct)}% used · {Math.round(elapsedPct)}% of plan elapsed
          </span>
          <span>
            {f.projectedExhaustion ? (
              <span className="text-danger">Projected to run out {fmtDate(f.projectedExhaustion)}</span>
            ) : (
              <>
                Projected spend <span className="numeric text-ink-2">{formatMoney(f.projectedSpendCents, { cents: false })}</span>
              </>
            )}
          </span>
        </div>
      ) : null}
    </div>
  );
}
