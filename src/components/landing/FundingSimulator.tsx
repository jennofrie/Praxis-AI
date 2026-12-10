'use client';

import { useMemo, useState } from 'react';
import { BUDGET_STATUS_LABEL, forecastBudget, sessionsAffordable } from '@/domain/funding';
import { daysBetween, formatDisplayDate } from '@/domain/dates';
import { cn } from '@/lib/cn';

const RATES = [
  { id: 'ot', label: 'Occupational therapy', cents: 19399 },
  { id: 'psych', label: 'Psychology', cents: 22257 },
  { id: 'physio', label: 'Physiotherapy', cents: 16699 },
  { id: 'speech', label: 'Speech pathology', cents: 19399 },
] as const;

// A fixed, illustrative plan year keeps server and client renders identical.
const PLAN_START = '2027-02-01';
const PLAN_END = '2028-01-31';

const money = (cents: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(cents / 100);

export function FundingSimulator() {
  const [budget, setBudget] = useState(18000);
  const [rateId, setRateId] = useState<(typeof RATES)[number]['id']>('ot');
  const [perFortnight, setPerFortnight] = useState(2);
  const [minutes, setMinutes] = useState(60);

  const rate = RATES.find((r) => r.id === rateId)!;
  const sessionCost = Math.round((rate.cents * minutes) / 60);
  const f = useMemo(
    () =>
      forecastBudget({
        budgetCents: budget * 100,
        spentCents: 0,
        planStart: PLAN_START,
        planEnd: PLAN_END,
        asOf: PLAN_START,
        weeklyBurnCents: (sessionCost * perFortnight) / 2,
      }),
    [budget, sessionCost, perFortnight],
  );
  const total = daysBetween(PLAN_START, PLAN_END);
  const coveredPct = f.projectedExhaustion ? (daysBetween(PLAN_START, f.projectedExhaustion) / total) * 100 : 100;
  const usedPct = Math.min(100, (f.projectedSpendCents / (budget * 100)) * 100);
  // A what-if from day one: the engine needs time elapsed to call under-use, so the projection judges it here.
  const uiStatus = f.status === 'on-track' && usedPct < 80 ? 'under-utilised' : f.status;
  const tone = uiStatus === 'over-burn' || uiStatus === 'exhausted' ? 'danger' : uiStatus === 'on-track' ? 'positive' : 'caution';
  // Motionsites restraint: results read in ink; only a shortfall turns red.
  const toneText = { danger: 'text-danger', positive: 'text-ink-display', caution: 'text-ink-display' }[tone];
  // Budget used evenly across the year: the ideal schedule.
  const idealPerFortnight = (budget * 100) / (sessionCost * (total / 14));

  return (
    <div className="grid gap-8 rounded-2xl border border-hair bg-white/[0.03] p-6 md:grid-cols-[1fr_1.15fr] md:p-8">
      <div className="space-y-6">
        <Slider label="Therapy budget (CB Daily Activity)" value={money(budget * 100)} min={4000} max={40000} step={500} v={budget} onChange={setBudget} />
        <div>
          <div className="mb-2 flex items-baseline justify-between text-[13px]">
            <span className="font-medium text-ink-2">Discipline</span>
            <span className="numeric text-ink-3">{money(rate.cents)}/h price limit*</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {RATES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRateId(r.id)}
                aria-pressed={r.id === rateId}
                className={cn(
                  'rounded-xl border px-3 py-2 text-left text-[12.5px] transition-colors',
                  r.id === rateId ? 'glass-active border-transparent text-white' : 'border-hair-strong text-ink-2 hover:bg-white/[0.05]',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <Slider label="Sessions per fortnight" value={String(perFortnight)} min={0.5} max={6} step={0.5} v={perFortnight} onChange={setPerFortnight} />
        <Slider label="Session length (incl. notes)" value={`${minutes} min`} min={30} max={120} step={15} v={minutes} onChange={setMinutes} />
        <p className="text-[11.5px] leading-relaxed text-ink-3">
          *Illustrative 2025–26 national price limits. Praxis keeps an editable catalogue per practice. Verify against the current NDIS Pricing Arrangements.
        </p>
      </div>

      <div className="flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">Projected outcome</div>
            <div className={cn('display mt-2 text-[40px] font-light leading-[1.05]', toneText)} aria-live="polite">
              {f.projectedExhaustion ? `Runs out ${formatDisplayDate(f.projectedExhaustion, { day: 'numeric', month: 'long' })}` : 'Lasts the plan year'}
            </div>
            <p className="mt-2 text-[13.5px] text-ink-2">
              {f.projectedExhaustion
                ? `${Math.round(f.weeksUncovered)} weeks of the plan would have no therapy funding.`
                : `${money(budget * 100 - f.projectedSpendCents)} would remain unspent at plan end.`}
            </p>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium',
              tone === 'danger' && 'bg-danger-soft text-danger',
              tone === 'positive' && 'bg-positive-soft text-positive',
              tone === 'caution' && 'bg-caution-soft text-caution',
            )}
          >
            {BUDGET_STATUS_LABEL[uiStatus]}
          </span>
        </div>

        <div className="mt-7">
          <div className="mb-2 flex justify-between text-[11px] text-ink-3">
            <span className="numeric">{formatDisplayDate(PLAN_START, { month: 'short', year: 'numeric' })}</span>
            <span>Plan year</span>
            <span className="numeric">{formatDisplayDate(PLAN_END, { month: 'short', year: 'numeric' })}</span>
          </div>
          <div className="relative h-10 overflow-hidden rounded-full border border-hair bg-white/[0.03]">
            <div
              className={cn('absolute inset-y-0 left-0 transition-[width] duration-500', tone === 'danger' ? 'bg-danger/18' : 'bg-positive/18')}
              style={{ width: `${coveredPct}%` }}
            />
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} className="absolute inset-y-0 w-px bg-line" style={{ left: `${((i + 1) / 12) * 100}%` }} />
            ))}
            {f.projectedExhaustion ? (
              <span className="absolute inset-y-0 w-0.5 bg-danger transition-[left] duration-500" style={{ left: `${coveredPct}%` }}>
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 whitespace-nowrap text-[10.5px] font-medium text-danger">funding ends</span>
              </span>
            ) : null}
          </div>
        </div>

        <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-hair pt-5">
          <Metric label="Projected spend" value={money(f.projectedSpendCents)} />
          <Metric label="Sessions funded" value={String(sessionsAffordable(budget * 100, sessionCost))} />
          <Metric label="Even pace" value={`${idealPerFortnight.toFixed(1)}/fn`} />
        </dl>
        <p className="mt-auto pt-6 text-[12.5px] text-ink-3">
          The same <span className="numeric text-ink-2">forecastBudget()</span> engine runs on every real plan in Praxis, using delivered sessions and the plan dates.
        </p>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, v, onChange }: { label: string; value: string; min: number; max: number; step: number; v: number; onChange: (n: number) => void }) {
  const id = `sim-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[13px]">
        <label htmlFor={id} className="font-medium text-ink-2">
          {label}
        </label>
        <span className="numeric text-ink">{value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[var(--accent)]"
      />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11.5px] text-ink-3">{label}</dt>
      <dd className="numeric mt-1 text-[17px] text-ink">{value}</dd>
    </div>
  );
}
