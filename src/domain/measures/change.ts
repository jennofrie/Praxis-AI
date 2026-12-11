import type { Instrument, ScoreResult, ThresholdSource } from './types';

export type ChangeDirection = 'improved' | 'deteriorated' | 'no-reliable-change';

export interface ChangeAssessment {
  delta: number;
  threshold: number;
  reliable: boolean;
  direction: ChangeDirection;
  /** Moved from the clinical range to the non-clinical range across the cutoff. */
  crossedCutoff: boolean;
  /** Jacobson–Truax "recovered": a reliable improvement that also crossed the cutoff. */
  clinicallySignificant: boolean;
  summary: string;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function judge(
  inst: Pick<Instrument, 'direction' | 'shortName' | 'unit'>,
  prev: number,
  curr: number,
  rc: ThresholdSource,
  cutoff?: ThresholdSource,
): ChangeAssessment {
  const delta = Math.round((curr - prev) * 100) / 100;
  const improvement = inst.direction === 'higher-worse' ? -delta : delta;
  // Small epsilon so exact-threshold values (for example Δ = 6.0 on PHQ-9) count as reliable.
  const reliable = Math.abs(delta) + 1e-9 >= rc.value;
  const direction: ChangeDirection = !reliable ? 'no-reliable-change' : improvement > 0 ? 'improved' : 'deteriorated';
  let crossedCutoff = false;
  if (cutoff) {
    crossedCutoff =
      inst.direction === 'higher-worse' ? prev >= cutoff.value && curr < cutoff.value : prev < cutoff.value && curr >= cutoff.value;
  }
  const clinicallySignificant = direction === 'improved' && crossedCutoff;
  const unit = inst.unit ?? '';
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  const summary =
    direction === 'no-reliable-change'
      ? `${fmt(prev)} → ${fmt(curr)}${unit}: change of ${sign}${fmt(Math.abs(delta))}${unit} is within measurement error (threshold ${fmt(rc.value)}${unit}).`
      : `${fmt(prev)} → ${fmt(curr)}${unit}: reliable ${direction === 'improved' ? 'improvement' : 'deterioration'} (${sign}${fmt(Math.abs(delta))}${unit} ≥ ${fmt(rc.value)}${unit})${clinicallySignificant ? ', now below the clinical cutoff' : ''}.`;
  return { delta, threshold: rc.value, reliable, direction, crossedCutoff, clinicallySignificant, summary };
}

/** Compares two administrations of the same instrument with the reliable change threshold. */
export function assessChange(inst: Instrument, prev: Pick<ScoreResult, 'total'>, curr: Pick<ScoreResult, 'total'>): ChangeAssessment {
  return judge(inst, prev.total, curr.total, inst.reliableChange, inst.clinicalCutoff);
}

export function assessSubscaleChange(inst: Instrument, key: string, prev: number, curr: number): ChangeAssessment | null {
  const rc = inst.subscaleReliableChange?.[key];
  return rc ? judge(inst, prev, curr, rc) : null;
}

export interface SeriesPoint {
  date: string;
  total: number;
}

export interface SeriesSummary {
  count: number;
  baseline: SeriesPoint;
  latest: SeriesPoint;
  sinceBaseline: ChangeAssessment;
  sincePrevious: ChangeAssessment | null;
}

/** Baseline is the earliest administration. `points` may arrive in any order. */
export function summariseSeries(inst: Instrument, points: readonly SeriesPoint[]): SeriesSummary | null {
  if (points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const baseline = sorted[0]!;
  const latest = sorted[sorted.length - 1]!;
  const previous = sorted.length > 1 ? sorted[sorted.length - 2]! : null;
  return {
    count: sorted.length,
    baseline,
    latest,
    sinceBaseline: assessChange(inst, baseline, latest),
    sincePrevious: previous ? assessChange(inst, previous, latest) : null,
  };
}
