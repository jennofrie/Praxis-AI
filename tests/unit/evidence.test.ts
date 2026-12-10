import { describe, expect, it } from 'vitest';
import { buildEvidencePack, sentences, verifyDraft, type EvidenceItem, type RecordForPack } from '@/domain/evidence';

const record: RecordForPack = {
  participant: { id: 'p', name: 'Tom Nguyen', age: 34, primaryDisability: 'Acquired brain injury', ndisNumber: '430118275', communicationNeeds: null },
  plan: { id: 'pl', startDate: '2026-02-13', endDate: '2027-02-12', management: 'plan' },
  funding: [{ id: 'b', label: 'CB Daily Activity', allocatedCents: 544_600, spentCents: 331_000, utilisationPct: 61, elapsedPct: 82, status: 'under-utilised', projectedExhaustion: null }],
  goals: [{ id: 'g', title: 'Prepares a simple hot meal', participantWords: 'Cook for Mum', baseline: 'Needs 5+ prompts', status: 'active', latestLevel: 1, latestLevelText: 'Needs 1 verbal prompt', reviewDate: '2026-11-21', history: [-2, -1, 0, 1] }],
  sessions: [
    { id: 's1', date: '2026-08-12', minutes: 60, clinician: 'Alex', discipline: 'OT', summary: 'Completed the task with five verbal prompts.' },
    { id: 's2', date: '2026-11-25', minutes: 60, clinician: 'Alex', discipline: 'OT', summary: 'Completed the task with 2 verbal prompts and no physical assistance.' },
  ],
  measures: [{ id: 'm', instrument: 'GAD-7', series: [{ date: '2026-06-01', total: 15, band: 'Severe' }, { date: '2026-12-09', total: 9, band: 'Mild' }], changeSummary: '15 → 9: reliable improvement (−6 ≥ 4).' }],
  risks: [],
};

describe('buildEvidencePack', () => {
  it('numbers items by kind in a stable order', () => {
    const pack = buildEvidencePack(record);
    expect(pack.map((p) => p.key)).toEqual(['P1', 'F1', 'G1', 'S0', 'S1', 'S2', 'M1']);
    expect(pack.find((p) => p.key === 'M1')?.text).toContain('2026-12-09: 9 (Mild)');
    expect(pack.find((p) => p.key === 'F1')?.text).toContain('$3,310 of $5,446');
  });
});

describe('sentences', () => {
  it('keeps trailing citations with their sentence', () => {
    expect(sentences('Practised the kettle pour with 5 prompts… [S1] On 2026-11-28: used 1 prompt. [S2]')).toEqual([
      'Practised the kettle pour with 5 prompts… [S1]',
      'On 2026-11-28: used 1 prompt. [S2]',
    ]);
    expect(sentences('Tom cooks with 2 prompts [S2]. Anxiety improved [M1]. Next step.')).toEqual([
      'Tom cooks with 2 prompts [S2].',
      'Anxiety improved [M1].',
      'Next step.',
    ]);
  });
});

describe('verifyDraft', () => {
  const pack: EvidenceItem[] = buildEvidencePack(record);

  it('passes a fully cited, numerically faithful draft', () => {
    const v = verifyDraft(
      [
        { id: 'progress', heading: 'Progress', body: 'Tom now completes the meal task with 2 verbal prompts [S2], compared with five at baseline [S1]. His goal is rated +1 [G1].' },
        { id: 'measures', heading: 'Measures', body: 'GAD-7 fell from 15 to 9, a reliable improvement [M1]. 61% of the budget is used [F1].' },
      ],
      pack,
    );
    expect(v.unknownCitations).toEqual([]);
    expect(v.unsupportedNumbers).toEqual([]);
    expect(v.uncitedClaims).toEqual([]);
    expect(v.coverage).toBe(1);
    expect(v.passed).toBe(true);
    expect(v.usedKeys).toEqual(['F1', 'G1', 'S1', 'S2', 'M1']);
  });

  it('flags citations to keys that do not exist', () => {
    const v = verifyDraft([{ id: 'x', heading: 'X', body: 'Tom improved markedly [S9].' }], pack);
    expect(v.unknownCitations).toEqual([{ section: 'x', key: 'S9' }]);
    expect(v.passed).toBe(false);
  });

  it('flags numbers that the cited evidence does not contain (hallucinated figures)', () => {
    const v = verifyDraft([{ id: 'x', heading: 'X', body: 'GAD-7 fell from 15 to 7 [M1].' }], pack);
    expect(v.unsupportedNumbers).toEqual([{ section: 'x', sentence: 'GAD-7 fell from 15 to 7 [M1].', numbers: ['7'] }]);
    expect(v.passed).toBe(false);
  });

  it('accepts a number cited from the right item but rejects the same number from the wrong one', () => {
    expect(verifyDraft([{ id: 'x', heading: 'X', body: 'Tom used 2 prompts [S2].' }], pack).unsupportedNumbers).toEqual([]);
    expect(verifyDraft([{ id: 'x', heading: 'X', body: 'Tom used 2 prompts [M1].' }], pack).unsupportedNumbers).toHaveLength(1);
  });

  it('lists uncited claims without failing verification, and ignores plain prose', () => {
    const v = verifyDraft([{ id: 'x', heading: 'X', body: 'Tom requires ongoing support. We thank the planner for their time.' }], pack);
    expect(v.uncitedClaims.map((c) => c.sentence)).toEqual(['Tom requires ongoing support.']);
    expect(v.coverage).toBe(0);
    expect(v.passed).toBe(true);
  });

  it('ignores calendar years and handles empty sections', () => {
    const v = verifyDraft([{ id: 'x', heading: 'X', body: 'In 2026 the GAD-7 score was 9 [M1].' }, { id: 'y', heading: 'Y', body: '' }], pack);
    expect(v.unsupportedNumbers).toEqual([]);
  });
});

import { countPlaceholders, draftOffline, REPORT_TYPES, type ReportType } from '@/domain/report-drafting';

describe('offline drafting', () => {
  const pack = buildEvidencePack({ ...record, gasSummary: { tScore: 60, interpretation: 'Goals exceeded overall', rated: 1 } });

  it.each(Object.keys(REPORT_TYPES) as ReportType[])('%s drafts verify cleanly against their own evidence pack', (type) => {
    const sections = draftOffline(type, pack);
    expect(sections.map((s) => s.id)).toEqual(REPORT_TYPES[type].sections.map((s) => s.id));
    const v = verifyDraft(sections, pack);
    expect(v.unknownCitations).toEqual([]);
    expect(v.unsupportedNumbers).toEqual([]);
    expect(v.passed).toBe(true);
  });

  it('leaves placeholders where clinical judgement is required', () => {
    expect(countPlaceholders(draftOffline('progress', pack))).toBeGreaterThanOrEqual(1);
    expect(countPlaceholders(draftOffline('section34_justification', pack))).toBeGreaterThanOrEqual(4);
  });

  it('writes the progress summary from the S0 supports summary', () => {
    const summary = draftOffline('progress', pack).find((s) => s.id === 'summary')!.body;
    expect(summary).toContain('2 signed sessions totalling 2 hours');
    expect(summary).toContain('[S0]');
  });
});

describe('offline drafting citation density', () => {
  it('cites every factual sentence it writes (no uncited claims)', () => {
    const pack = buildEvidencePack({
      ...record,
      sessions: [
        { id: 's1', date: '2026-08-12', minutes: 60, clinician: 'A', discipline: 'OT', summary: 'Maya reported doing exercises on 6 of 7 days with no falls since the last visit. Sit-to-stand x10 in 25 seconds. Walked 150 m.' },
        { id: 's2', date: '2026-11-28', minutes: 45, clinician: 'A', discipline: 'OT', summary: 'Planned the route using the travel app with 1 prompts. Tapped on independently.' },
      ],
      risks: [{ id: 'r', title: 'TUG: falls risk', severity: 'medium', status: 'open', date: '2026-12-01' }],
    });
    for (const type of Object.keys(REPORT_TYPES) as ReportType[]) {
      const v = verifyDraft(draftOffline(type, pack), pack);
      expect({ type, uncited: v.uncitedClaims, unsupported: v.unsupportedNumbers }).toEqual({ type, uncited: [], unsupported: [] });
    }
  });
});
