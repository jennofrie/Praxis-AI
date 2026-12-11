import 'server-only';
import type { AgentToolCall } from '../types';
import { formatDisplayDate } from '@/domain/dates';

type Exec = (call: AgentToolCall) => Promise<{ content: string; summary: string }>;

interface Row {
  [k: string]: unknown;
}

const d = (iso: unknown) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? formatDisplayDate(iso, { day: 'numeric', month: 'short' }) : String(iso ?? ''));
const money = (n: unknown) => `$${Number(n ?? 0).toLocaleString('en-AU')}`;

function parseDays(q: string): number | null {
  const m = q.match(/(\d{1,3})\s*days?/);
  if (m) return Number(m[1]);
  if (/next (?:month|4 weeks)/.test(q)) return 30;
  if (/(?:quarter|3 months|three months)/.test(q)) return 90;
  if (/(?:two|2) months/.test(q)) return 60;
  return null;
}

function parseShare(q: string): number | null {
  const pct = q.match(/(\d{1,3})\s*%/);
  if (pct) return Number(pct[1]);
  if (/\bhalf\b/.test(q)) return 50;
  if (/\ba third\b|one third|1\/3/.test(q)) return 33;
  if (/\ba quarter\b|one quarter/.test(q)) return 25;
  return null;
}

/**
 * Deterministic intent routing for the Caseload Agent, used when no cloud provider is configured.
 * It calls the same read-only tools as the model and answers from templates, so every figure comes from a tool.
 */
export async function offlineAgent(question: string, exec: Exec): Promise<{ answer: string; calls: (AgentToolCall & { summary: string })[] }> {
  const q = question.toLowerCase();
  const calls: (AgentToolCall & { summary: string })[] = [];
  const run = async <T,>(tool: string, input: Record<string, unknown>): Promise<T> => {
    const res = await exec({ tool, input });
    calls.push({ tool, input, summary: res.summary });
    return JSON.parse(res.content) as T;
  };
  const withheld = (r: { withheld?: string }) => (r.withheld ? `\n\n${r.withheld}` : '');

  // Named participant?
  const everyone = await run<{ participants: { id: string; name: string }[] }>('search_participants', { query: '', status: 'all' });
  const named = everyone.participants.find((p) => {
    const [first, ...rest] = p.name.toLowerCase().split(' ');
    const last = rest.join(' ');
    return (first && new RegExp(`\\b${first}\\b`).test(q)) || (last && new RegExp(`\\b${last.replace(/'/g, "'?")}\\b`).test(q));
  });
  const instrument = /phq/.test(q) ? 'phq9' : /gad/.test(q) ? 'gad7' : /k10|kessler/.test(q) ? 'k10' : /dass/.test(q) ? 'dass21' : /barthel/.test(q) ? 'barthel' : /\btug\b|timed up/.test(q) ? 'tug' : null;
  const mine = /\b(my|mine|i have|me)\b/.test(q);

  // Explicit run-out wording wins over plan-end wording ("run out before their plan ends" is a funding question).
  const fundingFirst = /run out|over[- ]?burn|exhaust|overspend/.test(q);
  if (!fundingFirst && /\bplans?\b.*\b(end|ending|expir|finish)|reassess/.test(q)) {
    const days = parseDays(q) ?? 60;
    const r = await run<{ plans: Row[]; withheld?: string }>('upcoming_plan_ends', { days });
    const share = /unspent|under|left|remaining|utilis|unused/.test(q) ? (parseShare(q) ?? 33) : null;
    const plans = share === null ? r.plans : r.plans.filter((p) => Number(p.unspentPct ?? 0) > share);
    if (!plans.length) return { answer: `No active plans end in the next ${days} days${share !== null ? ` with more than ${share}% of the therapy budget unspent` : ''}.${withheld(r)}`, calls };
    const lines = plans.map(
      (p) => `- **${p.participant}**: plan ends ${d(p.planEnds)} (${p.daysLeft} days). ${p.unspentPct ?? '?'}% of ${money(p.therapyAllocated)} therapy funding unspent. ${p.reassessmentReportDrafted ? 'Reassessment report drafted.' : 'No reassessment report yet.'}`,
    );
    return { answer: `${plans.length} participant${plans.length === 1 ? '' : 's'} ${share !== null ? `with more than ${share}% unspent ` : ''}have plans ending in the next ${days} days:\n${lines.join('\n')}${withheld(r)}`, calls };
  }

  if (instrument && named) {
    const r = await run<{ instrument: string; series: Row[]; sinceBaseline: string; withheld?: string }>('measure_trend', { participant_id: named.id, instrument });
    if (r.withheld) return { answer: r.withheld, calls };
    if (!r.series.length) return { answer: `${named.name} has no ${r.instrument} results on record.`, calls };
    return { answer: `**${named.name}, ${r.instrument}:** ${r.series.map((s) => `${s.total} (${s.band}, ${d(s.date)})`).join(' → ')}.\n${r.sinceBaseline}`, calls };
  }

  if (/run out|over[- ]?burn|exhaust|overspend|under[- ]?(?:use|util)|unspent|budget|funding/.test(q)) {
    const status = /run out|over[- ]?burn|overspend/.test(q) ? 'over-burn' : /exhaust/.test(q) ? 'exhausted' : /under|unspent/.test(q) ? 'under-utilised' : 'any';
    const r = await run<{ forecasts: Row[]; withheld?: string }>('budget_forecast', { participant_id: named?.id ?? '', status });
    if (!r.forecasts.length) return { answer: `No budgets are ${status === 'any' ? 'recorded' : `currently ${status.replace('-', ' ')}`}${named ? ` for ${named.name}` : ''}.${withheld(r)}`, calls };
    const lines = r.forecasts.map(
      (f) => `- **${f.participant}** · ${f.category}: ${money(f.spent)} of ${money(f.allocated)} (${f.utilisationPct}% used at ${f.elapsedPct}% of the plan)${f.projectedExhaustion ? `, projected to run out ${d(f.projectedExhaustion)}` : ''}.`,
    );
    const heading = { any: 'Budget position', 'over-burn': 'On track to run out before plan end', exhausted: 'Budget already exhausted', 'under-utilised': 'Under-used budgets' }[status];
    return { answer: `${heading}:\n${lines.join('\n')}${withheld(r)}`, calls };
  }

  const kind = /risk|safety|self[- ]harm|incident/.test(q) ? 'safety' : /overdue|unsigned|\bsign|notes?\b/.test(q) ? 'notes' : /consent/.test(q) ? 'consent' : /measure|outcome/.test(q) && !named ? 'measures' : null;
  if (kind) {
    const r = await run<{ items: Row[]; withheld?: string }>('list_attention', { scope: mine ? 'mine' : 'practice', kind });
    if (!r.items.length) return { answer: `Nothing outstanding for ${kind} ${mine ? 'on your caseload' : 'in the practice'}.${withheld(r)}`, calls };
    return { answer: `${r.items.length} ${kind} item${r.items.length === 1 ? '' : 's'} ${mine ? 'on your caseload' : 'in the practice'}:\n${r.items.map((i) => `- **${i.participant}**: ${i.title}. ${i.detail}`).join('\n')}${withheld(r)}`, calls };
  }

  if (named) {
    const s = await run<Row & { withheld?: string; plan: Row | null; goals: Row[]; measures: Row[]; openRisks: Row[] }>('participant_summary', { participant_id: named.id });
    if (s.withheld) return { answer: s.withheld, calls };
    const plan = s.plan as { end: string; daysLeft: number; budgets: Row[] } | null;
    return {
      answer: [
        `**${s.name}**${plan ? `: plan ends ${d(plan.end)} (${plan.daysLeft} days).` : ': no current plan.'}`,
        ...(plan?.budgets ?? []).map((b) => `- ${b.category}: ${b.utilisationPct}% used at ${b.elapsedPct}% of the plan (${b.status}).`),
        ...s.goals.map((g) => `- Goal: ${g.title}${g.level !== null ? ` (attainment ${Number(g.level) > 0 ? '+' : ''}${g.level})` : ' (not yet rated)'}.`),
        ...s.measures.map((m) => `- ${m.instrument}: ${m.latest} (${m.band}). ${m.sinceBaseline}`),
        s.openRisks.length ? `- Open risks: ${s.openRisks.map((r) => `${r.severity} · ${r.title}`).join('; ')}.` : '- No open risks.',
      ].join('\n'),
      calls,
    };
  }

  const r = await run<{ items: Row[] }>('list_attention', { scope: 'mine', kind: 'all' });
  const top = r.items.slice(0, 5);
  return {
    answer: `${top.length ? `Top of your attention queue:\n${top.map((i) => `- **${i.participant}**: ${i.title}. ${i.detail}`).join('\n')}\n\n` : 'Your attention queue is clear.\n\n'}I can answer questions such as “whose plans end in the next 60 days with more than a third unspent?”, “who is on track to run out of funding?”, “show Maya’s Barthel trend” or “any open safety risks?”.`,
    calls,
  };
}
