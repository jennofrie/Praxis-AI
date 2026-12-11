import 'server-only';
import type { Tx } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';
import { ageFrom, displayName, getParticipantTx } from '@/server/participants/queries';
import { currentPlan, listPlansTx } from '@/server/plans/queries';
import { listGoalsTx } from '@/server/goals/queries';
import { listParticipantMeasuresTx, groupByInstrument } from '@/server/measures/queries';
import { listRisksTx } from '@/server/safety/queries';
import { forecastBudget } from '@/domain/funding';
import { gasInterpretation, gasTScore, type GasLevel } from '@/domain/gas';
import { getInstrument } from '@/domain/measures/registry';
import { summariseSeries } from '@/domain/measures/change';
import { buildEvidencePack, type EvidenceItem, type RecordForPack } from '@/domain/evidence';
import { BUDGET_STATUS_LABEL } from '@/domain/funding';
import { DISCIPLINE_LABELS, type Discipline } from '@/server/auth/types';

const MAX_SESSIONS = 30;

/** Gathers the participant record for a report period and turns it into a numbered evidence pack. */
export async function loadEvidencePackTx(
  tx: Tx,
  ctx: TenantContext,
  participantId: string,
  period: { start: string; end: string },
): Promise<{ pack: EvidenceItem[]; consent: boolean; participantName: string } | null> {
  const p = await getParticipantTx(tx, ctx, participantId);
  if (!p) return null;
  const plans = await listPlansTx(tx, ctx, participantId);
  const plan = currentPlan(plans, period.end) ?? plans[0] ?? null;
  const goals = (await listGoalsTx(tx, ctx, participantId)).filter((g) => g.status !== 'discontinued');
  const measures = (await listParticipantMeasuresTx(tx, ctx, participantId)).filter((m) => m.administeredOn <= period.end);
  const risks = (await listRisksTx(tx, ctx, participantId)).filter((r) => r.status !== 'resolved' || r.raisedAt.toISOString().slice(0, 10) >= period.start);
  const sessions = await tx<{ id: string; sessionDate: string; durationMinutes: number; clinician: string; discipline: Discipline; note: string; soap: Record<string, string> | null }[]>`
    select s.id, s.session_date, s.duration_minutes, u.full_name as clinician, u.discipline, s.note, s.soap
    from sessions s join app_users u on u.id = s.clinician_id
    where s.participant_id = ${participantId} and s.org_id = ${ctx.orgId} and s.status = 'signed'
      and s.session_date between ${period.start} and ${period.end}
    order by s.session_date desc limit ${MAX_SESSIONS}`;

  const rated = goals.filter((g) => g.reviews.some((r) => r.reviewDate <= period.end));
  const latestReview = (g: (typeof goals)[number]) => g.reviews.find((r) => r.reviewDate <= period.end);
  const levelText = (g: (typeof goals)[number], level: number) =>
    g.scale ? g.scale[level === -2 ? 'levelM2' : level === -1 ? 'levelM1' : level === 0 ? 'level0' : level === 1 ? 'levelP1' : 'levelP2'] : null;

  const record: RecordForPack = {
    participant: {
      id: p.id,
      name: displayName(p),
      age: ageFrom(p.dateOfBirth, period.end),
      primaryDisability: p.primaryDisability,
      ndisNumber: p.ndisNumber,
      communicationNeeds: p.communicationNeeds,
    },
    plan: plan ? { id: plan.id, startDate: plan.startDate, endDate: plan.endDate, management: plan.management } : null,
    funding: (plan?.budgets ?? []).map((b) => {
      const f = forecastBudget({ budgetCents: b.allocatedCents, spentCents: b.practiceSpentCents + b.externalSpentCents, planStart: plan!.startDate, planEnd: plan!.endDate, asOf: period.end });
      return {
        id: b.id,
        label: b.label,
        allocatedCents: b.allocatedCents,
        spentCents: f.spentCents,
        utilisationPct: Math.round(f.utilisation * 100),
        elapsedPct: Math.round(f.elapsedFraction * 100),
        status: b.category.startsWith('CAPITAL') && f.status !== 'exhausted' ? 'capital (lump sum)' : BUDGET_STATUS_LABEL[f.status].toLowerCase(),
        projectedExhaustion: b.category.startsWith('CAPITAL') ? null : f.projectedExhaustion,
      };
    }),
    goals: goals.map((g) => {
      const r = latestReview(g);
      return {
        id: g.id,
        title: g.title,
        participantWords: g.participantWords,
        baseline: g.baseline,
        status: g.status,
        latestLevel: r ? r.gasLevel : null,
        latestLevelText: r ? levelText(g, r.gasLevel) : null,
        reviewDate: r?.reviewDate ?? null,
        history: [...g.reviews].filter((x) => x.reviewDate <= period.end).reverse().map((x) => x.gasLevel),
      };
    }),
    sessions: [...sessions].reverse().map((s) => ({
      id: s.id,
      date: s.sessionDate,
      minutes: s.durationMinutes,
      clinician: s.clinician,
      discipline: DISCIPLINE_LABELS[s.discipline] ?? s.discipline,
      summary: [s.soap?.o, s.soap?.a, s.soap?.s].filter(Boolean).join(' ') || s.note,
    })),
    measures: [...groupByInstrument(measures).entries()].map(([id, rows]) => {
      const inst = getInstrument(id);
      const summary = summariseSeries(inst, rows.map((r) => ({ date: r.administeredOn, total: r.total })));
      return {
        id: rows[rows.length - 1]!.id,
        instrument: inst.shortName,
        series: rows.map((r) => ({ date: r.administeredOn, total: r.total, band: r.band })),
        changeSummary: summary && summary.count > 1 ? summary.sinceBaseline.summary : null,
      };
    }),
    risks: risks.map((r) => ({ id: r.id, title: r.title, severity: r.severity, status: r.status, date: r.raisedAt.toISOString().slice(0, 10) })),
    gasSummary: rated.length
      ? (() => {
          const t = gasTScore(rated.map((g) => ({ weight: g.gasWeight, level: latestReview(g)!.gasLevel as GasLevel })));
          return { tScore: t, interpretation: gasInterpretation(t), rated: rated.length };
        })()
      : null,
  };
  return { pack: buildEvidencePack(record), consent: p.aiConsent, participantName: displayName(p) };
}
