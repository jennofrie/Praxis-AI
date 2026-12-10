import { describe, expect, it } from 'vitest';
import { assessChange, assessSubscaleChange, summariseSeries } from '@/domain/measures/change';
import { getInstrument } from '@/domain/measures/registry';

const phq9 = getInstrument('phq9');

describe('assessChange', () => {
  it('PHQ-9 18 → 11 is reliable improvement (Δ −7 ≥ 6)', () => {
    const c = assessChange(phq9, { total: 18 }, { total: 11 });
    expect(c).toMatchObject({ delta: -7, reliable: true, direction: 'improved', crossedCutoff: false, clinicallySignificant: false });
  });
  it('PHQ-9 18 → 14 is not reliable', () => {
    expect(assessChange(phq9, { total: 18 }, { total: 14 }).direction).toBe('no-reliable-change');
  });
  it('counts a change exactly at the threshold as reliable', () => {
    expect(assessChange(phq9, { total: 16 }, { total: 10 }).reliable).toBe(true);
  });
  it('detects clinically significant recovery across the cutoff', () => {
    const c = assessChange(phq9, { total: 15 }, { total: 7 });
    expect(c.clinicallySignificant).toBe(true);
    expect(c.summary).toMatch(/below the clinical cutoff/);
  });
  it('detects reliable deterioration', () => {
    expect(assessChange(phq9, { total: 6 }, { total: 14 }).direction).toBe('deteriorated');
  });
  it('handles higher-better instruments (Barthel) and timed tests (TUG, lower is better)', () => {
    expect(assessChange(getInstrument('barthel'), { total: 55 }, { total: 70 }).direction).toBe('improved');
    expect(assessChange(getInstrument('barthel'), { total: 70 }, { total: 60 }).direction).toBe('deteriorated');
    const tug = assessChange(getInstrument('tug'), { total: 18.4 }, { total: 12.1 });
    expect(tug).toMatchObject({ direction: 'improved', crossedCutoff: true, clinicallySignificant: true });
  });
  it('assesses DASS-21 subscales with their own threshold', () => {
    expect(assessSubscaleChange(getInstrument('dass21'), 'depression', 28, 18)?.direction).toBe('improved');
    expect(assessSubscaleChange(phq9, 'depression', 1, 2)).toBeNull();
  });
});

describe('summariseSeries', () => {
  it('uses the earliest point as baseline regardless of input order', () => {
    const s = summariseSeries(phq9, [
      { date: '2026-10-01', total: 12 },
      { date: '2026-08-01', total: 19 },
      { date: '2026-11-15', total: 8 },
    ]);
    expect(s?.baseline.total).toBe(19);
    expect(s?.latest.total).toBe(8);
    expect(s?.sinceBaseline.direction).toBe('improved');
    expect(s?.sincePrevious?.direction).toBe('no-reliable-change');
  });
  it('returns null for an empty series', () => {
    expect(summariseSeries(phq9, [])).toBeNull();
  });
});
