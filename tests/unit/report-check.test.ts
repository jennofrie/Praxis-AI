import { describe, expect, it } from 'vitest';
import { checkReport } from '@/domain/report-check';
import type { EvidenceItem } from '@/domain/evidence';

const pack: EvidenceItem[] = [
  { key: 'P1', kind: 'participant', date: null, title: 'Tom Nguyen, 34 years', text: 'Primary disability: ABI.', ref: null },
  { key: 'M1', kind: 'measure', date: '2026-12-09', title: 'GAD-7 series', text: '2026-06-01: 15 (Severe); 2026-12-09: 9 (Mild).', ref: null },
];

describe('checkReport', () => {
  it('allows sign-off for a clean, cited, complete report', () => {
    const c = checkReport('progress', [{ id: 'm', heading: 'Measures', body: 'GAD-7 fell from 15 to 9 [M1].' }], pack);
    expect(c.blockers).toEqual([]);
    expect(c.canSign).toBe(true);
  });

  it('blocks on placeholders, unknown citations, unsupported figures and blocking language', () => {
    const c = checkReport(
      'progress',
      [
        { id: 'a', heading: 'A', body: 'Tom is wheelchair-bound. GAD-7 fell to 4 [M1]. See also [S7].' },
        { id: 'b', heading: 'B', body: '[Clinician to complete: recommendations.]' },
      ],
      pack,
    );
    expect(c.canSign).toBe(false);
    expect(c.blockers).toHaveLength(4);
  });

  it('reports §34 coverage only for justifications, as a warning', () => {
    expect(checkReport('progress', [{ id: 'x', heading: 'X', body: 'Text.' }], pack).s34).toBeNull();
    const c = checkReport('section34_justification', [{ id: 'a_goals', heading: '(a)', body: 'Supports the goal of cooking [P1].' }], pack);
    expect(c.s34?.find((x) => x.criterion === 'a')?.covered).toBe(true);
    expect(c.warnings.some((w) => w.startsWith('§34(1)('))).toBe(true);
  });

  it('refuses an empty report', () => {
    expect(checkReport('progress', [{ id: 'x', heading: 'X', body: '   ' }], pack).blockers).toContain('the report is empty');
  });
});
