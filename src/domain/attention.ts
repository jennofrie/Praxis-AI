/**
 * The attention engine: a deterministic, explainable to-do list for a caseload.
 * Each rule produces items with a priority from 0 to 100 and a plain-language reason.
 * There is no model here: a clinician can always see why something is on the list.
 */
import { daysBetween, formatDisplayDate } from './dates';

const human = (d: string) => formatDisplayDate(d, { day: 'numeric', month: 'short' });
import { forecastBudget } from './funding';
import { noteTimeliness } from './compliance/timeliness';

export type AttentionKind =
  | 'risk-open'
  | 'reportable-deadline'
  | 'note-overdue'
  | 'note-due'
  | 'consent-missing'
  | 'consent-expiring'
  | 'consent-expired'
  | 'plan-ending'
  | 'budget-over-burn'
  | 'budget-exhausted'
  | 'budget-under-utilised'
  | 'measure-due'
  | 'report-awaiting-signoff';

export interface AttentionItem {
  id: string;
  kind: AttentionKind;
  priority: number;
  participantId: string;
  participantName: string;
  ownerIds: string[];
  title: string;
  detail: string;
  href: string;
  tone: 'danger' | 'caution' | 'info';
}

export interface AttentionSettings {
  noteDueHours: number;
  noteOverdueHours: number;
  measureReviewDays: number;
  planEndingDays: number;
  consentExpiringDays: number;
}

export const DEFAULT_SETTINGS: AttentionSettings = {
  noteDueHours: 24,
  noteOverdueHours: 48,
  measureReviewDays: 90,
  planEndingDays: 60,
  consentExpiringDays: 30,
};

export interface AttentionInput {
  today: string;
  now: Date;
  settings: AttentionSettings;
  participants: { id: string; name: string; ownerIds: string[]; status: 'active' | 'paused' | 'discharged' }[];
  risks: { id: string; participantId: string; severity: 'low' | 'medium' | 'high' | 'critical'; title: string; reportable: boolean; notifyBy: Date | null; status: 'open' | 'monitoring' | 'resolved' }[];
  drafts: { id: string; participantId: string; sessionDate: string; clinicianId: string }[];
  consents: { participantId: string; kind: string; expiresOn: string | null; revokedAt: Date | null }[];
  plans: { participantId: string; startDate: string; endDate: string; budgets: { category: string; label: string; allocatedCents: number; spentCents: number }[]; hasReassessmentReport: boolean }[];
  measures: { participantId: string; lastDate: string | null; hasActiveGoals: boolean }[];
  draftReports: { id: string; participantId: string; title: string; createdAt: Date; authorId: string }[];
}

// An overdue Commission notification (100) outranks even a critical clinical risk (97): it is a legal deadline with a fixed clock.
const SEVERITY_PRIORITY = { critical: 97, high: 90, medium: 62, low: 38 } as const;

export function buildAttention(input: AttentionInput): AttentionItem[] {
  const { today, now, settings } = input;
  const items: AttentionItem[] = [];
  const active = new Map(input.participants.filter((p) => p.status === 'active').map((p) => [p.id, p]));
  const anyStatus = new Map(input.participants.map((p) => [p.id, p]));
  const who = (pid: string) => anyStatus.get(pid);

  // Safety first. Open or monitored risks; reportable incidents with a Commission deadline.
  for (const r of input.risks) {
    if (r.status === 'resolved') continue;
    const p = who(r.participantId);
    if (!p) continue;
    if (r.reportable && r.notifyBy) {
      const hoursLeft = (r.notifyBy.getTime() - now.getTime()) / 3_600_000;
      items.push({
        id: `reportable:${r.id}`,
        kind: 'reportable-deadline',
        priority: hoursLeft <= 0 ? 100 : 98,
        participantId: p.id,
        participantName: p.name,
        ownerIds: p.ownerIds,
        title: hoursLeft <= 0 ? 'Reportable incident notification overdue' : 'Notify the NDIS Commission',
        detail: `${r.title}. ${hoursLeft <= 0 ? `Deadline passed ${Math.ceil(-hoursLeft)} h ago.` : `Due in ${Math.max(1, Math.floor(hoursLeft))} h.`}`,
        href: `/app/participants/${p.id}/safety`,
        tone: 'danger',
      });
      continue;
    }
    items.push({
      id: `risk:${r.id}`,
      kind: 'risk-open',
      priority: SEVERITY_PRIORITY[r.severity] - (r.status === 'monitoring' ? 20 : 0),
      participantId: p.id,
      participantName: p.name,
      ownerIds: p.ownerIds,
      title: r.status === 'monitoring' ? `Monitoring ${r.severity} risk` : `Open ${r.severity} risk`,
      detail: r.title,
      href: `/app/participants/${p.id}/safety`,
      tone: r.severity === 'critical' || r.severity === 'high' ? 'danger' : 'caution',
    });
  }

  // Record keeping: unsigned notes.
  for (const d of input.drafts) {
    const p = who(d.participantId);
    if (!p) continue;
    const t = noteTimeliness({ sessionDate: d.sessionDate, signedAt: null }, now, { dueHours: settings.noteDueHours, overdueHours: settings.noteOverdueHours });
    if (t === 'ok' || t === 'signed') continue;
    const age = daysBetween(d.sessionDate, today);
    items.push({
      id: `note:${d.id}`,
      kind: t === 'overdue' ? 'note-overdue' : 'note-due',
      priority: t === 'overdue' ? Math.min(85, 75 + age) : 55,
      participantId: p.id,
      participantName: p.name,
      ownerIds: [d.clinicianId],
      title: t === 'overdue' ? 'Session note overdue' : 'Sign session note today',
      detail: `Session on ${human(d.sessionDate)} is unsigned (${age} day${age === 1 ? '' : 's'} ago).`,
      href: `/app/sessions/${d.id}`,
      tone: t === 'overdue' ? 'danger' : 'caution',
    });
  }

  // Consent: service agreement and AI processing.
  for (const p of active.values()) {
    for (const kind of ['service_agreement', 'ai_processing'] as const) {
      const c = input.consents.find((x) => x.participantId === p.id && x.kind === kind);
      const label = kind === 'service_agreement' ? 'Service agreement' : 'AI-processing consent';
      if (!c || c.revokedAt) {
        if (kind === 'service_agreement') {
          items.push({ id: `consent-missing:${kind}:${p.id}`, kind: 'consent-missing', priority: 58, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${label} missing`, detail: 'No current service agreement is recorded.', href: `/app/participants/${p.id}/safety`, tone: 'caution' });
        } else {
          items.push({ id: `consent-missing:${kind}:${p.id}`, kind: 'consent-missing', priority: 22, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: 'No AI-processing consent', detail: 'AI drafting will use the offline engine only for this participant.', href: `/app/participants/${p.id}/safety`, tone: 'info' });
        }
        continue;
      }
      if (c.expiresOn && c.expiresOn < today) {
        items.push({ id: `consent-expired:${kind}:${p.id}`, kind: 'consent-expired', priority: kind === 'service_agreement' ? 64 : 40, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${label} expired`, detail: `Expired ${human(c.expiresOn)}. Renew it with the participant.`, href: `/app/participants/${p.id}/safety`, tone: 'caution' });
      } else if (c.expiresOn && daysBetween(today, c.expiresOn) <= settings.consentExpiringDays) {
        const days = daysBetween(today, c.expiresOn);
        items.push({ id: `consent-expiring:${kind}:${p.id}`, kind: 'consent-expiring', priority: 46 - Math.min(10, Math.floor(days / 3)), participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${label} expires in ${days} day${days === 1 ? '' : 's'}`, detail: `Renew before ${human(c.expiresOn)}.`, href: `/app/participants/${p.id}/safety`, tone: 'caution' });
      }
    }
  }

  // Plans and funding.
  for (const plan of input.plans) {
    const p = active.get(plan.participantId);
    if (!p || plan.endDate < today) continue;
    const daysLeft = daysBetween(today, plan.endDate);
    if (daysLeft <= settings.planEndingDays) {
      items.push({
        id: `plan-ending:${p.id}`,
        kind: 'plan-ending',
        priority: daysLeft <= 30 ? 72 : 52,
        participantId: p.id,
        participantName: p.name,
        ownerIds: p.ownerIds,
        title: `Plan ends in ${daysLeft} days`,
        detail: plan.hasReassessmentReport ? 'A plan reassessment report is in progress.' : 'No plan reassessment report drafted yet.',
        href: plan.hasReassessmentReport ? `/app/participants/${p.id}/reports` : `/app/reports/new?participant=${p.id}&type=plan_reassessment`,
        tone: daysLeft <= 30 ? 'danger' : 'caution',
      });
    }
    for (const b of plan.budgets) {
      if (b.allocatedCents <= 0) continue;
      // Capital budgets (AT, home modifications) are spent in lumps, not burned down weekly: only exhaustion is meaningful.
      const lumpy = b.category.startsWith('CAPITAL');
      const f = forecastBudget({ budgetCents: b.allocatedCents, spentCents: b.spentCents, planStart: plan.startDate, planEnd: plan.endDate, asOf: today });
      if (f.status === 'exhausted') {
        items.push({ id: `budget:${p.id}:${b.category}`, kind: 'budget-exhausted', priority: 76, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${b.label} exhausted`, detail: `Spent ${Math.round(f.utilisation * 100)}% with ${Math.round((1 - f.elapsedFraction) * 100)}% of the plan left. Further sessions may be unfunded.`, href: `/app/participants/${p.id}/funding`, tone: 'danger' });
      } else if (lumpy) {
        continue;
      } else if (f.status === 'over-burn') {
        items.push({ id: `budget:${p.id}:${b.category}`, kind: 'budget-over-burn', priority: 66, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${b.label} on track to run out`, detail: `Projected to run out ${human(f.projectedExhaustion!)}, about ${Math.round(f.weeksUncovered)} weeks before plan end.`, href: `/app/participants/${p.id}/funding`, tone: 'danger' });
      } else if (f.status === 'under-utilised' && f.elapsedFraction >= 0.5) {
        items.push({ id: `budget:${p.id}:${b.category}`, kind: 'budget-under-utilised', priority: 44, participantId: p.id, participantName: p.name, ownerIds: p.ownerIds, title: `${b.label} under-used`, detail: `${Math.round(f.utilisation * 100)}% used at ${Math.round(f.elapsedFraction * 100)}% of the plan. Projected ${Math.round((f.projectedSpendCents / f.budgetCents) * 100)}% by plan end.`, href: `/app/participants/${p.id}/funding`, tone: 'caution' });
      }
    }
  }

  // Outcome measurement cadence.
  for (const m of input.measures) {
    const p = active.get(m.participantId);
    if (!p || !m.hasActiveGoals) continue;
    const since = m.lastDate ? daysBetween(m.lastDate, today) : null;
    if (since === null || since > settings.measureReviewDays) {
      items.push({
        id: `measure-due:${p.id}`,
        kind: 'measure-due',
        priority: since === null ? 36 : 32,
        participantId: p.id,
        participantName: p.name,
        ownerIds: p.ownerIds,
        title: since === null ? 'No outcome measure on record' : 'Outcome measure due',
        detail: since === null ? 'Administer a baseline to evidence progress.' : `Last measured ${since} days ago (review every ${settings.measureReviewDays}).`,
        href: `/app/measures/new?participant=${p.id}`,
        tone: 'info',
      });
    }
  }

  // Report drafts waiting for review and signature.
  for (const r of input.draftReports) {
    const p = who(r.participantId);
    if (!p) continue;
    const age = Math.floor((now.getTime() - r.createdAt.getTime()) / 86_400_000);
    if (age < 3) continue;
    items.push({
      id: `report:${r.id}`,
      kind: 'report-awaiting-signoff',
      priority: Math.min(50, 38 + age),
      participantId: p.id,
      participantName: p.name,
      ownerIds: [r.authorId],
      title: 'Report draft awaiting sign-off',
      detail: `${r.title}, drafted ${age} days ago.`,
      href: `/app/reports/${r.id}`,
      tone: 'caution',
    });
  }

  return items.sort((a, b) => b.priority - a.priority || a.participantName.localeCompare(b.participantName));
}

/** The items for one clinician: their own participants, plus anything assigned to them. */
export function forClinician(items: AttentionItem[], userId: string): AttentionItem[] {
  return items.filter((i) => i.ownerIds.includes(userId));
}

export function summarise(items: AttentionItem[]): { danger: number; caution: number; info: number } {
  return items.reduce((a, i) => ({ ...a, [i.tone]: a[i.tone] + 1 }), { danger: 0, caution: 0, info: 0 });
}

