import { describe, expect, it } from 'vitest';
import { buildAttention, DEFAULT_SETTINGS, forClinician, summarise, type AttentionInput } from '@/domain/attention';

const now = new Date('2026-12-10T10:00:00+10:00');
const base = (): AttentionInput => ({
  today: '2026-12-10',
  now,
  settings: DEFAULT_SETTINGS,
  participants: [
    { id: 'p1', name: 'Ava Alpha', ownerIds: ['u1'], status: 'active' },
    { id: 'p2', name: 'Ben Bravo', ownerIds: ['u2'], status: 'active' },
    { id: 'p3', name: 'Cal Paused', ownerIds: ['u1'], status: 'paused' },
  ],
  risks: [],
  drafts: [],
  consents: [
    { participantId: 'p1', kind: 'service_agreement', expiresOn: null, revokedAt: null },
    { participantId: 'p1', kind: 'ai_processing', expiresOn: null, revokedAt: null },
    { participantId: 'p2', kind: 'service_agreement', expiresOn: null, revokedAt: null },
    { participantId: 'p2', kind: 'ai_processing', expiresOn: null, revokedAt: null },
  ],
  plans: [],
  measures: [],
  draftReports: [],
});

describe('buildAttention', () => {
  it('returns nothing for a tidy caseload', () => {
    expect(buildAttention(base())).toEqual([]);
  });

  it('ranks an overdue reportable incident first (100), then critical risk (97)', () => {
    const i = base();
    i.risks = [
      { id: 'r1', participantId: 'p1', severity: 'medium', title: 'Falls', reportable: false, notifyBy: null, status: 'open' },
      { id: 'r2', participantId: 'p2', severity: 'critical', title: 'Self-harm', reportable: false, notifyBy: null, status: 'open' },
      { id: 'r3', participantId: 'p2', severity: 'high', title: 'Injury', reportable: true, notifyBy: new Date(now.getTime() - 3600_000), status: 'open' },
      { id: 'r4', participantId: 'p1', severity: 'low', title: 'Old', reportable: false, notifyBy: null, status: 'resolved' },
    ];
    const out = buildAttention(i);
    expect(out.map((x) => [x.kind, x.priority])).toEqual([
      ['reportable-deadline', 100],
      ['risk-open', 97],
      ['risk-open', 62],
    ]);
  });

  it('flags notes due after 24 h and overdue after 48 h, owned by the author', () => {
    const i = base();
    i.drafts = [
      { id: 'd1', participantId: 'p1', sessionDate: '2026-12-10', clinicianId: 'u1' },
      { id: 'd2', participantId: 'p1', sessionDate: '2026-12-08', clinicianId: 'u1' },
      { id: 'd3', participantId: 'p2', sessionDate: '2026-12-06', clinicianId: 'u2' },
    ];
    const out = buildAttention(i);
    expect(out.map((x) => x.kind)).toEqual(['note-overdue', 'note-due']);
    expect(out[0]!.ownerIds).toEqual(['u2']);
  });

  it('reports missing service agreement, expiring and expired consent, but ignores paused participants', () => {
    const i = base();
    i.consents = [
      { participantId: 'p1', kind: 'ai_processing', expiresOn: '2026-12-20', revokedAt: null },
      { participantId: 'p2', kind: 'service_agreement', expiresOn: '2026-11-01', revokedAt: null },
      { participantId: 'p2', kind: 'ai_processing', expiresOn: null, revokedAt: new Date() },
    ];
    const kinds = buildAttention(i).map((x) => `${x.kind}:${x.participantId}`);
    expect(kinds).toContain('consent-missing:p1'); // service agreement
    expect(kinds).toContain('consent-expiring:p1');
    expect(kinds).toContain('consent-expired:p2');
    expect(kinds).toContain('consent-missing:p2'); // AI revoked → info
    expect(kinds.some((k) => k.endsWith(':p3'))).toBe(false);
  });

  it('expiring boundary: exactly 30 days is expiring, 31 is not', () => {
    const i = base();
    i.consents[1] = { participantId: 'p1', kind: 'ai_processing', expiresOn: '2027-01-09', revokedAt: null };
    expect(buildAttention(i).some((x) => x.kind === 'consent-expiring')).toBe(true);
    i.consents[1] = { participantId: 'p1', kind: 'ai_processing', expiresOn: '2027-01-10', revokedAt: null };
    expect(buildAttention(i).some((x) => x.kind === 'consent-expiring')).toBe(false);
  });

  it('flags plans ending within 60 days and links to a reassessment report when none exists', () => {
    const i = base();
    i.plans = [{ participantId: 'p1', startDate: '2026-01-01', endDate: '2027-01-05', budgets: [], hasReassessmentReport: false }];
    const [item] = buildAttention(i);
    expect(item).toMatchObject({ kind: 'plan-ending', priority: 72, href: '/app/reports/new?participant=p1&type=plan_reassessment' });
    i.plans[0]!.endDate = '2027-02-08'; // exactly 60 days
    expect(buildAttention(i)[0]!.kind).toBe('plan-ending');
    i.plans[0]!.endDate = '2027-02-09'; // 61 days
    expect(buildAttention(i)).toEqual([]);
  });

  it('flags over-burn, exhaustion and late under-use from the funding engine', () => {
    const i = base();
    i.plans = [
      { participantId: 'p1', startDate: '2026-06-10', endDate: '2027-06-09', budgets: [{ category: 'CB', label: 'CB Daily', allocatedCents: 10_000_00, spentCents: 8_000_00 }], hasReassessmentReport: false },
      { participantId: 'p2', startDate: '2026-03-10', endDate: '2027-03-09', budgets: [{ category: 'CB', label: 'CB Daily', allocatedCents: 10_000_00, spentCents: 2_000_00 }], hasReassessmentReport: false },
    ];
    const kinds = buildAttention(i).map((x) => x.kind);
    expect(kinds).toContain('budget-over-burn');
    expect(kinds).toContain('budget-under-utilised');
    i.plans[0]!.budgets[0]!.spentCents = 10_000_00;
    expect(buildAttention(i).map((x) => x.kind)).toContain('budget-exhausted');
  });

  it('ignores burn-rate alerts for lumpy capital budgets but still flags exhaustion', () => {
    const i = base();
    i.plans = [{ participantId: 'p1', startDate: '2026-03-10', endDate: '2027-03-09', budgets: [{ category: 'CAPITAL_AT', label: 'Capital AT', allocatedCents: 5_000_00, spentCents: 0 }], hasReassessmentReport: false }];
    expect(buildAttention(i)).toEqual([]);
    i.plans[0]!.budgets[0]!.spentCents = 5_000_00;
    expect(buildAttention(i).map((x) => x.kind)).toEqual(['budget-exhausted']);
  });

  it('flags missing or stale outcome measures only for participants with active goals', () => {
    const i = base();
    i.measures = [
      { participantId: 'p1', lastDate: null, hasActiveGoals: true },
      { participantId: 'p2', lastDate: '2026-08-01', hasActiveGoals: true },
    ];
    expect(buildAttention(i).map((x) => x.title)).toEqual(['No outcome measure on record', 'Outcome measure due']);
    i.measures[1]!.lastDate = '2026-10-01';
    i.measures[0]!.hasActiveGoals = false;
    expect(buildAttention(i)).toEqual([]);
  });

  it('flags report drafts older than three days', () => {
    const i = base();
    i.draftReports = [
      { id: 'r1', participantId: 'p1', title: 'Progress report', createdAt: new Date(now.getTime() - 5 * 86_400_000), authorId: 'u1' },
      { id: 'r2', participantId: 'p1', title: 'Fresh', createdAt: new Date(now.getTime() - 86_400_000), authorId: 'u1' },
    ];
    expect(buildAttention(i).map((x) => x.id)).toEqual(['report:r1']);
  });

  it('filters by clinician and summarises by tone', () => {
    const i = base();
    i.risks = [{ id: 'r', participantId: 'p2', severity: 'high', title: 'x', reportable: false, notifyBy: null, status: 'open' }];
    i.measures = [{ participantId: 'p1', lastDate: null, hasActiveGoals: true }];
    const all = buildAttention(i);
    expect(forClinician(all, 'u1').map((x) => x.participantId)).toEqual(['p1']);
    expect(summarise(all)).toEqual({ danger: 1, caution: 0, info: 1 });
  });
});
