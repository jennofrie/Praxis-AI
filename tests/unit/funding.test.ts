import { describe, expect, it } from 'vitest';
import { forecastBudget, sessionsAffordable } from '@/domain/funding';
import { addDays, daysBetween, parseDate } from '@/domain/dates';

const plan = { planStart: '2026-07-01', planEnd: '2027-06-30' }; // 364 days = 52 weeks

describe('dates', () => {
  it('counts days across a leap year without DST drift', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-10-03', '2026-10-05')).toBe(2); // AU DST change weekend
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('rejects impossible dates', () => {
    expect(() => parseDate('2026-02-30')).toThrow();
    expect(() => parseDate('26-1-1')).toThrow();
  });
});

describe('forecastBudget', () => {
  it('is on track when spend is proportional to elapsed time', () => {
    const f = forecastBudget({ ...plan, budgetCents: 52_000_00, spentCents: 13_000_00, asOf: '2026-09-30' }); // 13 weeks
    expect(f.weeksElapsed).toBe(13);
    expect(f.burnPerWeekCents).toBe(1_000_00);
    expect(f.projectedSpendCents).toBe(52_000_00);
    expect(f.status).toBe('on-track');
    expect(f.projectedExhaustion).toBeNull();
    expect(f.weeksUncovered).toBe(0);
  });

  it('flags over-burn and dates the exhaustion', () => {
    // $2,000/week against a $52,000 budget: runs out at week 26.
    const f = forecastBudget({ ...plan, budgetCents: 52_000_00, spentCents: 26_000_00, asOf: '2026-09-30' });
    expect(f.status).toBe('over-burn');
    expect(f.projectedExhaustion).toBe('2026-12-30');
    expect(f.weeksUncovered).toBeCloseTo(26, 0);
    expect(f.varianceCents).toBeGreaterThan(0);
  });

  it('flags under-utilisation only after a quarter of the plan has elapsed', () => {
    const early = forecastBudget({ ...plan, budgetCents: 52_000_00, spentCents: 500_00, asOf: '2026-08-01' });
    expect(early.status).toBe('on-track'); // under 25% elapsed: too early to judge
    const later = forecastBudget({ ...plan, budgetCents: 52_000_00, spentCents: 6_000_00, asOf: '2026-12-30' });
    expect(later.status).toBe('under-utilised');
  });

  it('is exhausted when spend reaches the budget', () => {
    const f = forecastBudget({ ...plan, budgetCents: 10_000_00, spentCents: 10_000_00, asOf: '2027-01-01' });
    expect(f.status).toBe('exhausted');
    expect(f.projectedExhaustion).toBe('2027-01-01');
    expect(f.remainingCents).toBe(0);
  });

  it('uses a supplied weekly burn instead of history (what-if)', () => {
    const f = forecastBudget({ ...plan, budgetCents: 20_000_00, spentCents: 0, asOf: '2026-07-01', weeklyBurnCents: 388_00 * 1 });
    expect(f.projectedSpendCents).toBe(388_00 * 52);
    expect(f.status).toBe('on-track');
  });

  it('reports not-started before any time or spend', () => {
    expect(forecastBudget({ ...plan, budgetCents: 5_000_00, spentCents: 0, asOf: '2026-06-01' }).status).toBe('not-started');
  });

  it('clamps an as-of date after plan end', () => {
    const f = forecastBudget({ ...plan, budgetCents: 10_000_00, spentCents: 9_000_00, asOf: '2027-09-01' });
    expect(f.weeksRemaining).toBe(0);
    expect(f.projectedSpendCents).toBe(9_000_00);
  });

  it('rejects invalid input', () => {
    expect(() => forecastBudget({ budgetCents: 1, spentCents: 0, planStart: '2026-07-01', planEnd: '2026-07-01', asOf: '2026-07-01' })).toThrow();
    expect(() => forecastBudget({ ...plan, budgetCents: -1, spentCents: 0, asOf: '2026-07-01' })).toThrow();
  });

  it('does not extrapolate wildly from a single early session', () => {
    const f = forecastBudget({ ...plan, budgetCents: 20_000_00, spentCents: 193_99, asOf: '2026-07-02' });
    expect(f.burnPerWeekCents).toBe(193_99);
  });
});

describe('sessionsAffordable', () => {
  it('floors to whole sessions and never goes negative', () => {
    expect(sessionsAffordable(1_000_00, 193_99)).toBe(5);
    expect(sessionsAffordable(-50_00, 193_99)).toBe(0);
    expect(() => sessionsAffordable(100, 0)).toThrow();
  });
});
