import { addDays, daysBetween } from './dates';

export type BudgetStatus = 'on-track' | 'over-burn' | 'under-utilised' | 'exhausted' | 'not-started';

export interface ForecastInput {
  budgetCents: number;
  spentCents: number;
  planStart: string;
  planEnd: string;
  asOf: string;
  /** If given, overrides the observed average (for example, a planned schedule). */
  weeklyBurnCents?: number;
}

export interface Forecast {
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
  utilisation: number;
  elapsedFraction: number;
  weeksElapsed: number;
  weeksRemaining: number;
  burnPerWeekCents: number;
  projectedSpendCents: number;
  varianceCents: number;
  projectedExhaustion: string | null;
  /** Weeks of plan left uncovered after the budget runs out (0 if it lasts). */
  weeksUncovered: number;
  status: BudgetStatus;
}

/** Thresholds are deliberately simple and explainable, so a clinician can defend them. */
export const OVER_BURN_RATIO = 1.05;
export const UNDER_UTILISED_RATIO = 0.8;
export const UNDER_UTILISED_MIN_ELAPSED = 0.25;

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Projects a plan budget category to the plan end date at the current (or
 * supplied) weekly burn rate.
 */
export function forecastBudget(input: ForecastInput): Forecast {
  const { budgetCents, spentCents, planStart, planEnd, asOf } = input;
  if (budgetCents < 0 || spentCents < 0) throw new RangeError('Budget and spend must be non-negative');
  const totalDays = daysBetween(planStart, planEnd);
  if (totalDays <= 0) throw new RangeError('Plan end must be after plan start');

  const elapsedDays = Math.min(Math.max(daysBetween(planStart, asOf), 0), totalDays);
  const remainingDays = totalDays - elapsedDays;
  const weeksElapsed = elapsedDays / 7;
  const weeksRemaining = remainingDays / 7;
  const elapsedFraction = elapsedDays / totalDays;

  // Average over at least one week, so a single early session does not extrapolate to an absurd rate.
  const observedBurn = spentCents / Math.max(weeksElapsed, 1);
  const burnPerWeekCents = Math.max(0, input.weeklyBurnCents ?? observedBurn);
  const projectedSpendCents = Math.round(spentCents + burnPerWeekCents * weeksRemaining);
  const remainingCents = budgetCents - spentCents;

  let projectedExhaustion: string | null = null;
  if (budgetCents > 0 && remainingCents <= 0) {
    projectedExhaustion = asOf;
  } else if (burnPerWeekCents > 0 && projectedSpendCents > budgetCents) {
    projectedExhaustion = addDays(asOf, Math.floor((remainingCents / burnPerWeekCents) * 7));
  }
  const weeksUncovered = projectedExhaustion ? round2(Math.max(0, daysBetween(projectedExhaustion, planEnd)) / 7) : 0;

  let status: BudgetStatus;
  if (budgetCents > 0 && spentCents >= budgetCents) status = 'exhausted';
  else if (elapsedDays === 0 && spentCents === 0 && input.weeklyBurnCents === undefined) status = 'not-started';
  else if (projectedSpendCents > budgetCents * OVER_BURN_RATIO) status = 'over-burn';
  else if (projectedSpendCents < budgetCents * UNDER_UTILISED_RATIO && elapsedFraction > UNDER_UTILISED_MIN_ELAPSED) status = 'under-utilised';
  else status = 'on-track';

  return {
    budgetCents,
    spentCents,
    remainingCents,
    utilisation: budgetCents > 0 ? spentCents / budgetCents : spentCents > 0 ? 1 : 0,
    elapsedFraction,
    weeksElapsed: round2(weeksElapsed),
    weeksRemaining: round2(weeksRemaining),
    burnPerWeekCents: Math.round(burnPerWeekCents),
    projectedSpendCents,
    varianceCents: projectedSpendCents - budgetCents,
    projectedExhaustion,
    weeksUncovered,
    status,
  };
}

/** Whole sessions still affordable from the remaining funds at a given session cost. */
export function sessionsAffordable(remainingCents: number, sessionCostCents: number): number {
  if (sessionCostCents <= 0) throw new RangeError('Session cost must be positive');
  return Math.max(0, Math.floor(remainingCents / sessionCostCents));
}

export const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  'on-track': 'On track',
  'over-burn': 'Over-burning',
  'under-utilised': 'Under-utilised',
  exhausted: 'Exhausted',
  'not-started': 'Not started',
};
