import 'server-only';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import { listParticipants } from '@/server/participants/queries';
import { loadAttentionInputTx } from '@/server/attention';
import { listParticipantMeasuresTx } from '@/server/measures/queries';
import { buildAttention, forClinician } from '@/domain/attention';
import { forecastBudget, BUDGET_STATUS_LABEL } from '@/domain/funding';
import { getInstrument, isInstrumentId, INSTRUMENT_LIST } from '@/domain/measures/registry';
import { summariseSeries } from '@/domain/measures/change';
import { daysBetween } from '@/domain/dates';
import type { AgentToolCall, AgentToolSpec } from '../types';

/** Read-only tools. Each runs inside the clinician's tenant transaction, so row-level security applies. */
export const AGENT_TOOLS: AgentToolSpec[] = [
  {
    name: 'search_participants',
    description: 'Find participants in the practice by name or NDIS number. Use an empty query to list everyone. Returns ids, names, NDIS numbers, plan end dates and open risk counts.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Name or NDIS number fragment, or "" for all' },
        status: { type: 'string', enum: ['active', 'all'] },
      },
      required: ['query', 'status'],
      additionalProperties: false,
    },
  },
  {
    name: 'participant_summary',
    description: 'One participant: plan dates, budget forecasts, goals with latest attainment, outcome measures with reliable change, open risks and consent status.',
    inputSchema: {
      type: 'object',
      properties: { participant_id: { type: 'string', description: 'Participant id from search_participants' } },
      required: ['participant_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_attention',
    description: "The prioritised attention queue (risks, overdue notes, consent gaps, plan ends, budget alerts, measures due). Scope 'mine' is the clinician's caseload, 'practice' is everyone.",
    inputSchema: {
      type: 'object',
      properties: {
        scope: { type: 'string', enum: ['mine', 'practice'] },
        kind: { type: 'string', enum: ['all', 'safety', 'notes', 'consent', 'funding', 'measures'] },
      },
      required: ['scope', 'kind'],
      additionalProperties: false,
    },
  },
  {
    name: 'budget_forecast',
    description: 'Budget forecasts for active plans: spent, allocated, utilisation against time elapsed, status (on-track, over-burn, under-utilised, exhausted) and projected exhaustion date.',
    inputSchema: {
      type: 'object',
      properties: {
        participant_id: { type: 'string', description: 'A participant id, or "" for every active participant' },
        status: { type: 'string', enum: ['any', 'over-burn', 'under-utilised', 'exhausted', 'on-track'] },
      },
      required: ['participant_id', 'status'],
      additionalProperties: false,
    },
  },
  {
    name: 'measure_trend',
    description: `Outcome measure history for one participant and instrument, with the reliable-change verdict. Instruments: ${INSTRUMENT_LIST.map((i) => i.id).join(', ')}.`,
    inputSchema: {
      type: 'object',
      properties: {
        participant_id: { type: 'string' },
        instrument: { type: 'string', enum: INSTRUMENT_LIST.map((i) => i.id) },
      },
      required: ['participant_id', 'instrument'],
      additionalProperties: false,
    },
  },
  {
    name: 'upcoming_plan_ends',
    description: 'Participants whose NDIS plan ends within the given number of days, with therapy budget utilisation.',
    inputSchema: {
      type: 'object',
      properties: { days: { type: 'integer', minimum: 1, maximum: 365 } },
      required: ['days'],
      additionalProperties: false,
    },
  },
];

export interface ReadRecord {
  id: string;
  name: string;
}

export interface ToolContext {
  ctx: TenantContext;
  /** When set, participants not in this set are withheld (cloud model without their AI consent). */
  allowed: Set<string> | null;
  read: Map<string, ReadRecord>;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export async function executeTool(tc: ToolContext, call: AgentToolCall): Promise<{ content: string; summary: string }> {
  const { ctx, allowed } = tc;
  const ok = (id: string) => !allowed || allowed.has(id);
  const note = (excluded: number) => (excluded ? { withheld: `${excluded} participant(s) without AI-processing consent were withheld from this result.` } : {});
  const remember = (id: string, name: string) => tc.read.set(id, { id, name });
  const out = (data: unknown, summary: string) => ({ content: JSON.stringify(data), summary });

  switch (call.tool) {
    case 'search_participants': {
      const rows = await listParticipants(ctx, { q: str(call.input.query) || undefined, status: call.input.status === 'all' ? 'all' : 'active' });
      const visible = rows.filter((r) => ok(r.id)).slice(0, 40);
      visible.forEach((r) => remember(r.id, `${r.preferredName ?? r.firstName} ${r.lastName}`));
      return out(
        {
          participants: visible.map((r) => ({ id: r.id, name: `${r.preferredName ?? r.firstName} ${r.lastName}`, ndis: r.ndisNumber, status: r.status, planEnds: r.planEnd, openRisks: r.openRisks, primaryClinician: r.primaryClinician })),
          ...note(rows.length - rows.filter((r) => ok(r.id)).length),
        },
        `${visible.length} participant${visible.length === 1 ? '' : 's'}`,
      );
    }
    case 'participant_summary': {
      const id = str(call.input.participant_id);
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('participant_id must be an id from search_participants');
      if (!ok(id)) return out({ withheld: 'This participant has no AI-processing consent, so their record is not shared with the AI model.' }, 'withheld (no consent)');
      const data = await withTenant(ctx, async (tx) => {
        const input = await loadAttentionInputTx(tx, ctx);
        const p = input.participants.find((x) => x.id === id);
        if (!p) return null;
        const plan = input.plans.find((x) => x.participantId === id);
        const goals = await tx<{ title: string; status: string; level: number | null; reviewDate: string | null }[]>`
          select g.title, g.status, r.gas_level as level, r.review_date
          from goals g left join lateral (select gas_level, review_date from goal_reviews where goal_id = g.id order by review_date desc limit 1) r on true
          where g.participant_id = ${id} and g.status <> 'discontinued'`;
        const measures = await listParticipantMeasuresTx(tx, ctx, id);
        const byInst = new Map<string, typeof measures>();
        for (const m of measures) byInst.set(m.instrument, [...(byInst.get(m.instrument) ?? []), m]);
        const consent = input.consents.find((c) => c.participantId === id && c.kind === 'ai_processing');
        return {
          name: p.name,
          status: p.status,
          plan: plan
            ? {
                start: plan.startDate,
                end: plan.endDate,
                daysLeft: daysBetween(input.today, plan.endDate),
                budgets: plan.budgets.map((b) => {
                  const f = forecastBudget({ budgetCents: b.allocatedCents, spentCents: b.spentCents, planStart: plan.startDate, planEnd: plan.endDate, asOf: input.today });
                  return { category: b.label, allocated: Math.round(b.allocatedCents / 100), spent: Math.round(b.spentCents / 100), utilisationPct: Math.round(f.utilisation * 100), elapsedPct: Math.round(f.elapsedFraction * 100), status: BUDGET_STATUS_LABEL[f.status], projectedExhaustion: f.projectedExhaustion };
                }),
              }
            : null,
          goals,
          measures: [...byInst.entries()].map(([inst, rows]) => {
            const instrument = getInstrument(inst);
            const s = summariseSeries(instrument, rows.map((r) => ({ date: r.administeredOn, total: r.total })));
            return { instrument: instrument.shortName, latest: rows.at(-1)?.total, band: rows.at(-1)?.band, administrations: rows.length, sinceBaseline: s && s.count > 1 ? s.sinceBaseline.summary : 'baseline only' };
          }),
          openRisks: input.risks.filter((r) => r.participantId === id).map((r) => ({ severity: r.severity, title: r.title, status: r.status })),
          aiConsent: consent && !consent.revokedAt && (!consent.expiresOn || consent.expiresOn >= input.today) ? 'current' : 'none',
        };
      });
      if (!data) throw new Error('No participant with that id in this practice');
      remember(id, data.name);
      return out(data, data.name);
    }
    case 'list_attention': {
      const input = await withTenant(ctx, (tx) => loadAttentionInputTx(tx, ctx));
      let items = buildAttention(input);
      if (call.input.scope !== 'practice') items = forClinician(items, ctx.userId);
      const kind = str(call.input.kind);
      const kinds: Record<string, (k: string) => boolean> = {
        safety: (k) => k === 'risk-open' || k === 'reportable-deadline',
        notes: (k) => k.startsWith('note'),
        consent: (k) => k.startsWith('consent'),
        funding: (k) => k.startsWith('budget') || k === 'plan-ending',
        measures: (k) => k === 'measure-due',
      };
      if (kinds[kind]) items = items.filter((i) => kinds[kind]!(i.kind));
      const excluded = items.filter((i) => !ok(i.participantId)).length;
      items = items.filter((i) => ok(i.participantId)).slice(0, 30);
      items.forEach((i) => remember(i.participantId, i.participantName));
      return out({ items: items.map((i) => ({ priority: i.priority, participant: i.participantName, participantId: i.participantId, title: i.title, detail: i.detail })), ...note(excluded) }, `${items.length} item${items.length === 1 ? '' : 's'}`);
    }
    case 'budget_forecast': {
      const pid = str(call.input.participant_id);
      const wanted = str(call.input.status) || 'any';
      const input = await withTenant(ctx, (tx) => loadAttentionInputTx(tx, ctx));
      const names = new Map(input.participants.map((p) => [p.id, p.name]));
      const rows = input.plans
        .filter((p) => (!pid || p.participantId === pid) && input.participants.find((x) => x.id === p.participantId)?.status === 'active')
        .flatMap((plan) =>
          plan.budgets
            .filter((b) => !b.category.startsWith('CAPITAL'))
            .map((b) => {
              const f = forecastBudget({ budgetCents: b.allocatedCents, spentCents: b.spentCents, planStart: plan.startDate, planEnd: plan.endDate, asOf: input.today });
              return { participantId: plan.participantId, participant: names.get(plan.participantId) ?? '', category: b.label, planEnds: plan.endDate, allocated: Math.round(b.allocatedCents / 100), spent: Math.round(b.spentCents / 100), unspent: Math.round((b.allocatedCents - b.spentCents) / 100), utilisationPct: Math.round(f.utilisation * 100), elapsedPct: Math.round(f.elapsedFraction * 100), status: f.status, projectedExhaustion: f.projectedExhaustion, projectedSpend: Math.round(f.projectedSpendCents / 100) };
            }),
        )
        .filter((r) => wanted === 'any' || r.status === wanted);
      const excluded = rows.filter((r) => !ok(r.participantId)).length;
      const visible = rows.filter((r) => ok(r.participantId));
      visible.forEach((r) => remember(r.participantId, r.participant));
      return out({ forecasts: visible, ...note(excluded) }, `${visible.length} budget line${visible.length === 1 ? '' : 's'}`);
    }
    case 'measure_trend': {
      const pid = str(call.input.participant_id);
      const inst = str(call.input.instrument);
      if (!isInstrumentId(inst)) throw new Error('Unknown instrument');
      if (!ok(pid)) return out({ withheld: 'This participant has no AI-processing consent.' }, 'withheld (no consent)');
      const rows = (await withTenant(ctx, (tx) => listParticipantMeasuresTx(tx, ctx, pid))).filter((m) => m.instrument === inst);
      const instrument = getInstrument(inst);
      const s = summariseSeries(instrument, rows.map((r) => ({ date: r.administeredOn, total: r.total })));
      if (rows[0]) remember(pid, rows[0].participantName);
      return out(
        {
          instrument: instrument.shortName,
          series: rows.map((r) => ({ date: r.administeredOn, total: r.total, band: r.band })),
          sinceBaseline: s && s.count > 1 ? s.sinceBaseline.summary : rows.length ? 'baseline only' : 'never administered',
          sincePrevious: s?.sincePrevious?.summary ?? null,
          reliableChangeThreshold: instrument.reliableChange.value,
        },
        `${instrument.shortName} · ${rows.length} result${rows.length === 1 ? '' : 's'}`,
      );
    }
    case 'upcoming_plan_ends': {
      const days = Math.min(365, Math.max(1, Math.round(Number(call.input.days) || 60)));
      const input = await withTenant(ctx, (tx) => loadAttentionInputTx(tx, ctx));
      const rows = input.plans
        .map((plan) => ({ plan, p: input.participants.find((x) => x.id === plan.participantId) }))
        .filter(({ plan, p }) => p && p.status === 'active' && plan.endDate >= input.today && daysBetween(input.today, plan.endDate) <= days)
        .map(({ plan, p }) => {
          const cb = plan.budgets.filter((b) => !b.category.startsWith('CAPITAL'));
          const alloc = cb.reduce((a, b) => a + b.allocatedCents, 0);
          const spent = cb.reduce((a, b) => a + b.spentCents, 0);
          return { participantId: p!.id, participant: p!.name, planEnds: plan.endDate, daysLeft: daysBetween(input.today, plan.endDate), therapyAllocated: Math.round(alloc / 100), therapySpent: Math.round(spent / 100), unspentPct: alloc ? Math.round(((alloc - spent) / alloc) * 100) : null, reassessmentReportDrafted: plan.hasReassessmentReport };
        })
        .sort((a, b) => a.daysLeft - b.daysLeft);
      const excluded = rows.filter((r) => !ok(r.participantId)).length;
      const visible = rows.filter((r) => ok(r.participantId));
      visible.forEach((r) => remember(r.participantId, r.participant));
      return out({ withinDays: days, plans: visible, ...note(excluded) }, `${visible.length} plan${visible.length === 1 ? '' : 's'} ending within ${days} days`);
    }
    default:
      throw new Error(`Unknown tool ${call.tool}`);
  }
}
