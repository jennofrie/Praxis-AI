import { describe, expect, it } from 'vitest';
import { INSTRUMENT_LIST, getInstrument, isInstrumentId } from '@/domain/measures/registry';
import { MeasureValidationError } from '@/domain/measures/types';

const fill = (n: number, v: number) => Array.from({ length: n }, () => v);

describe('PHQ-9', () => {
  const phq9 = getInstrument('phq9');
  it('scores all 1s as 9, Mild, with no critical flag when item 9 is 0', () => {
    const r = phq9.score([1, 1, 1, 1, 1, 1, 1, 1, 0]);
    expect(r.total).toBe(8);
    expect(r.band.label).toBe('Mild');
    expect(r.critical).toEqual([]);
  });
  it('raises a high self-harm flag when item 9 = 1 and critical when ≥ 2', () => {
    const one = phq9.score(fill(9, 1));
    expect(one.total).toBe(9);
    expect(one.critical).toHaveLength(1);
    expect(one.critical[0]).toMatchObject({ itemId: 'phq9_9', severity: 'high', riskKind: 'self_harm' });
    expect(phq9.score([0, 0, 0, 0, 0, 0, 0, 0, 2]).critical[0]?.severity).toBe('critical');
  });
  it('maps band boundaries exactly', () => {
    const at = (t: number) => phq9.score([...fill(Math.floor(t / 3), 3), ...(t % 3 ? [t % 3] : []), ...fill(9 - Math.ceil(t / 3), 0)].slice(0, 9));
    expect(phq9.score(fill(9, 0)).band.label).toBe('Minimal');
    expect(at(4).band.label).toBe('Minimal');
    expect(at(5).band.label).toBe('Mild');
    expect(at(10).band.label).toBe('Moderate');
    expect(at(15).band.label).toBe('Moderately severe');
    expect(at(20).band.label).toBe('Severe');
    expect(phq9.score(fill(9, 3)).total).toBe(27);
  });
});

describe('GAD-7', () => {
  it('scores all 3s as 21, Severe', () => {
    const r = getInstrument('gad7').score(fill(7, 3));
    expect(r.total).toBe(21);
    expect(r.band.label).toBe('Severe');
  });
});

describe('K10', () => {
  const k10 = getInstrument('k10');
  it('scores 1–5 items: all 1s = 10 Low, all 5s = 50 Very high with an advisory flag', () => {
    expect(k10.score(fill(10, 1))).toMatchObject({ total: 10, band: { label: 'Low' }, critical: [] });
    const high = k10.score(fill(10, 5));
    expect(high.total).toBe(50);
    expect(high.band.label).toBe('Very high');
    expect(high.critical[0]?.severity).toBe('medium');
  });
  it('rejects a 0 response, which K10 does not allow', () => {
    expect(() => k10.score(fill(10, 0))).toThrow(MeasureValidationError);
  });
});

describe('DASS-21', () => {
  const dass = getInstrument('dass21');
  it('doubles subscale sums using the published item map', () => {
    // Depression items: 3,5,10,13,16,17,21 → all 2s = 14 ×2 = 28 (Extremely severe)
    const responses = fill(21, 0);
    for (const i of [3, 5, 10, 13, 16, 17, 21]) responses[i - 1] = 2;
    const r = dass.score(responses);
    expect(r.subscales?.depression).toMatchObject({ score: 28, band: { label: 'Extremely severe' } });
    expect(r.subscales?.anxiety?.score).toBe(0);
    expect(r.subscales?.stress?.score).toBe(0);
    expect(r.total).toBe(28);
    expect(r.band.level).toBe(4);
    expect(r.critical).toHaveLength(1);
  });
  it('applies the anxiety and stress cut points', () => {
    const responses = fill(21, 0);
    for (const i of [2, 4, 7, 9]) responses[i - 1] = 1; // anxiety 4 ×2 = 8 → Mild
    for (const i of [1, 6, 8, 11, 12, 14, 18]) responses[i - 1] = 2; // stress 14 ×2 = 28 → Severe
    const r = dass.score(responses);
    expect(r.subscales?.anxiety?.band.label).toBe('Mild');
    expect(r.subscales?.stress?.band.label).toBe('Severe');
    expect(r.band.level).toBe(3);
  });
});

describe('Barthel', () => {
  const b = getInstrument('barthel');
  it('scores full independence as 100', () => {
    const max = b.items.map((it) => Math.max(...it.options.map((o) => o.value)));
    expect(b.score(max)).toMatchObject({ total: 100, band: { label: 'Independent', level: 0 } });
  });
  it('rejects values that are not on the item scale', () => {
    expect(() => b.score([7, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toThrow(/Item 1/);
  });
});

describe('TUG', () => {
  const t = getInstrument('tug');
  it('flags increased falls risk at 14.2 s', () => {
    const r = t.score([14.2]);
    expect(r.band.label).toBe('Increased falls risk');
    expect(r.critical[0]).toMatchObject({ riskKind: 'falls' });
  });
  it('rounds to one decimal and validates range', () => {
    expect(t.score([9.94]).total).toBe(9.9);
    expect(() => t.score([0])).toThrow();
    expect(() => t.score([301])).toThrow();
    expect(() => t.score([Number.NaN])).toThrow();
    expect(() => t.score([])).toThrow();
  });
});

describe('every instrument', () => {
  it.each(INSTRUMENT_LIST.filter((i) => i.items.length > 0).map((i) => [i.shortName, i] as const))(
    '%s rejects incomplete, extra and out-of-range responses',
    (_name, inst) => {
      const min = inst.items.map((it) => it.options[0]!.value);
      expect(() => inst.score(min.slice(0, -1))).toThrow(MeasureValidationError);
      expect(() => inst.score([...min, min[0]!])).toThrow(MeasureValidationError);
      expect(() => inst.score(min.map(() => 99))).toThrow(MeasureValidationError);
      expect(() => inst.score(min.map(() => Number.NaN))).toThrow(MeasureValidationError);
      expect(() => inst.score(min)).not.toThrow();
    },
  );
  it('declares a sourced reliable-change threshold and a licence', () => {
    for (const i of INSTRUMENT_LIST) {
      expect(i.reliableChange.value).toBeGreaterThan(0);
      expect(i.reliableChange.source.length).toBeGreaterThan(10);
      expect(i.licence.length).toBeGreaterThan(10);
    }
  });
  it('bands cover the full range contiguously', () => {
    for (const i of INSTRUMENT_LIST.filter((x) => x.id !== 'dass21')) {
      expect(i.bands[0]!.min).toBeLessThanOrEqual(i.min);
      expect(i.bands.at(-1)!.max).toBeGreaterThanOrEqual(i.max);
    }
  });
  it('guards the registry against unknown ids', () => {
    expect(isInstrumentId('phq9')).toBe(true);
    expect(isInstrumentId('__proto__')).toBe(false);
    expect(() => getInstrument('copm')).toThrow();
  });
});
