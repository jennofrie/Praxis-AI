/**
 * Report definitions and the offline drafting engine.
 *
 * The offline engine composes cited sentences from the evidence pack. It writes
 * facts only, and leaves explicit placeholders where clinical judgement is needed.
 * Placeholders block sign-off until a clinician replaces them.
 */
import { keyOrder, sentences, type EvidenceItem, type ReportSection } from './evidence';
import { formatDisplayDate } from './dates';

/** Australian display dates in prose (the verifier treats them as dates, not figures). */
const human = (iso: string | null | undefined) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? formatDisplayDate(iso) : (iso ?? ''));
const humaniseDates = (text: string) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (m) => human(m));

export type ReportType = 'progress' | 'fca_summary' | 'section34_justification' | 'plan_reassessment' | 'care_handover';

export interface SectionDef {
  id: string;
  heading: string;
  guidance: string;
}

export const REPORT_TYPES: Record<ReportType, { label: string; description: string; sections: SectionDef[] }> = {
  progress: {
    label: 'Progress report',
    description: 'Progress against goals, outcome measures and supports delivered over a period.',
    sections: [
      { id: 'summary', heading: 'Summary', guidance: 'Who the participant is, the period covered and the supports delivered.' },
      { id: 'goals', heading: 'Progress against goals', guidance: 'Each goal with its current attainment level, the change from baseline and the evidence for it.' },
      { id: 'measures', heading: 'Outcome measures', guidance: 'Each instrument with first and latest scores, bands and reliable-change verdict.' },
      { id: 'supports', heading: 'Supports delivered', guidance: 'Session frequency and focus, with examples from session notes.' },
      { id: 'recommendations', heading: 'Recommendations', guidance: 'Recommended ongoing supports. Leave a placeholder for frequency and duration unless the evidence states them.' },
    ],
  },
  fca_summary: {
    label: 'Functional capacity summary',
    description: 'Functional presentation, measured capacity and support needs.',
    sections: [
      { id: 'background', heading: 'Background', guidance: 'Disability, context and reason for assessment.' },
      { id: 'function', heading: 'Functional presentation', guidance: 'Observed function by domain, from session observations and goals.' },
      { id: 'measures', heading: 'Standardised measures', guidance: 'Scores, bands and what they indicate about capacity.' },
      { id: 'needs', heading: 'Support needs', guidance: 'Areas where support is required and why, linked to function.' },
      { id: 'recommendations', heading: 'Recommendations', guidance: 'Supports recommended. Placeholders for anything not in evidence.' },
    ],
  },
  section34_justification: {
    label: '§34 support justification',
    description: 'A reasonable-and-necessary case structured by NDIS Act s34(1)(a)–(f).',
    sections: [
      { id: 'request', heading: 'Support requested', guidance: 'The support requested. Placeholder for item, quantity and cost if not in evidence.' },
      { id: 'a_goals', heading: '(a) Pursuing the participant’s goals', guidance: 'How the support helps the participant pursue their stated goals.' },
      { id: 'b_participation', heading: '(b) Social and economic participation', guidance: 'Effect on social, community, work or study participation.' },
      { id: 'c_value', heading: '(c) Value for money', guidance: 'Costs relative to benefits and alternatives. Placeholder for any cost comparison not in evidence.' },
      { id: 'd_effective', heading: '(d) Effective and beneficial', guidance: 'Evidence the support works for this participant: measures and observed outcomes.' },
      { id: 'e_informal', heading: '(e) Informal supports', guidance: 'What family, carers and community provide. Placeholder if not in evidence.' },
      { id: 'f_ndis', heading: '(f) Most appropriately funded by the NDIS', guidance: 'Why this is disability-related, not health, education or another system.' },
    ],
  },
  plan_reassessment: {
    label: 'Plan reassessment report',
    description: 'Plan-period outcomes, funding utilisation and ongoing needs for the next plan.',
    sections: [
      { id: 'summary', heading: 'Plan period summary', guidance: 'The plan period, supports used and key outcomes.' },
      { id: 'goals', heading: 'Progress against goals', guidance: 'Goal attainment with evidence.' },
      { id: 'funding', heading: 'Funding utilisation', guidance: 'Utilisation by category relative to time elapsed, and its implications.' },
      { id: 'needs', heading: 'Ongoing needs', guidance: 'Needs that continue into the next plan, with evidence.' },
      { id: 'recommendations', heading: 'Recommended supports', guidance: 'Supports for the next plan. Placeholder for hours and costs unless in evidence.' },
    ],
  },
  care_handover: {
    label: 'Care team handover',
    description: 'A concise handover for a receiving clinician or the care team.',
    sections: [
      { id: 'snapshot', heading: 'Snapshot', guidance: 'Participant, plan and current supports in two or three sentences.' },
      { id: 'goals', heading: 'Current goals', guidance: 'Active goals and where each is at.' },
      { id: 'risks', heading: 'Risks and safety', guidance: 'Open risks and current management.' },
      { id: 'recent', heading: 'Recent sessions', guidance: 'What recent sessions focused on and how the participant responded.' },
      { id: 'next', heading: 'Next steps', guidance: 'Immediate next steps for the receiving clinician.' },
    ],
  },
};

export const ATTESTATION =
  'I have reviewed this report in full. Its content reflects my clinical judgement, every cited fact is supported by the participant record, and I take professional responsibility for it.';

export const PLACEHOLDER = /\[Clinician to complete[^\]]*\]/g;

export function countPlaceholders(sections: ReportSection[]): number {
  return sections.reduce((n, s) => n + (s.body.match(PLACEHOLDER)?.length ?? 0), 0);
}

const of = (pack: EvidenceItem[], kind: EvidenceItem['kind']) => pack.filter((p) => p.kind === kind).sort((a, b) => keyOrder(a.key, b.key));
const cite = (...keys: string[]) => keys.filter(Boolean).map((k) => `[${k}]`).join(' ');

/** Quotes evidence text with the citation after every sentence, so no quoted fact is left uncited. */
function citeEach(text: string, key: string): string {
  return sentences(text)
    .map((s) => `${s.replace(/[\s,;:]+$/, '')}${/[.!?…]$/.test(s) ? '' : '.'} ${cite(key)}`)
    .join(' ');
}

function goalSentences(goals: EvidenceItem[]): string {
  if (!goals.length) return 'No goals are recorded for this period. [Clinician to complete: goals and progress.]';
  return goals
    .map((g) => {
      const latest = g.text.match(/Latest attainment ([+-]?\d) \(([^)]*)\) on (\d{4}-\d{2}-\d{2})/);
      const history = g.text.match(/Attainment history: ([^.]*)\./);
      if (!latest) return `${g.title}: not yet rated on its attainment scale ${cite(g.key)}.`;
      const first = history?.[1]?.split(',')[0]?.trim();
      return `${g.title}: rated ${latest[1]} on its attainment scale (${(latest[2] ?? '').toLowerCase()}) on ${human(latest[3])}${first && first !== latest[1] ? `, from ${first} at the first review` : ''} ${cite(g.key)}.`;
    })
    .join(' ');
}

function measureSentences(measures: EvidenceItem[]): string {
  if (!measures.length) return 'No standardised outcome measures were administered in this period. [Clinician to complete: rationale or plan for measurement.]';
  return measures
    .map((m) => {
      const points = [...m.text.matchAll(/(\d{4}-\d{2}-\d{2}): ([\d.]+) \(([^)]*)\)/g)];
      const change = m.text.match(/(?:\.\s|^)([^.]*?(?:reliable|within measurement error)[^.]*\.)/i)?.[1];
      const name = m.title.replace(/ series$/, '');
      if (points.length === 1) return `${name} was ${points[0]![2]} (${points[0]![3]}) on ${human(points[0]![1])}, the baseline for later comparison ${cite(m.key)}.`;
      const first = points[0]!;
      const last = points[points.length - 1]!;
      return `${name} moved from ${first[2]} (${first[3]}) on ${human(first[1])} to ${last[2]} (${last[3]}) on ${human(last[1])}${change ? `; ${change.trim().replace(/\.$/, '').replace(/^[\d.]+ → [\d.]+s?: /, '')}` : ''} ${cite(m.key)}.`;
    })
    .join(' ');
}

function sessionsSummary(summary: EvidenceItem | undefined, participant: EvidenceItem): string {
  if (!summary) return `No signed sessions fall in this period ${cite(participant.key)}.`;
  return `${humaniseDates(summary.text).replace(/\.$/, '')} ${cite(summary.key)}.`;
}

function sessionHighlights(sessions: EvidenceItem[], n = 3): string {
  return sessions
    .slice(-n)
    .map((s) => {
      // The first two sentences of the session summary, each cited.
      const first = sentences(s.text).slice(0, 2).join(' ');
      return `On ${human(s.date)}: ${citeEach(first, s.key)}`;
    })
    .join(' ');
}

function fundingSentences(funding: EvidenceItem[]): string {
  if (!funding.length) return 'No plan budget is recorded. [Clinician to complete: funding position.]';
  return funding.map((f) => `${f.title}: ${citeEach(humaniseDates(f.text), f.key)}`).join(' ');
}

/** Deterministic draft, cited throughout. Placeholders mark what only a clinician can write. */
export function draftOffline(type: ReportType, pack: EvidenceItem[]): ReportSection[] {
  const participant = pack.find((p) => p.kind === 'participant')!;
  const goals = of(pack, 'goal').filter((g) => !/attainment summary/i.test(g.title));
  const gasSummary = of(pack, 'goal').find((g) => /attainment summary/i.test(g.title));
  const measures = of(pack, 'measure');
  const supportsSummary = pack.find((p) => p.key === 'S0');
  const sessions = of(pack, 'session').filter((p) => p.key !== 'S0');
  const funding = of(pack, 'funding');
  const risks = of(pack, 'risk');
  const intro = citeEach(`${participant.title.replace(/, (\d+) years$/, ' ($1 years)')} is an NDIS participant. ${participant.text.split('.')[0]}.`, participant.key);
  const gas = gasSummary ? ` ${gasSummary.text} ${cite(gasSummary.key)}` : '';
  const def = REPORT_TYPES[type];

  const bodies: Record<string, string> = {
    summary: `${intro} ${sessionsSummary(supportsSummary, participant)}`,
    background: `${intro} [Clinician to complete: reason for assessment and relevant history.]`,
    snapshot: `${intro} ${sessionsSummary(supportsSummary, participant)}`,
    goals: goalSentences(goals) + gas,
    a_goals: `The requested support targets the participant’s goals. ${goalSentences(goals)}${gas}`,
    function: `${sessionHighlights(sessions, 4) || 'No session observations in this period.'} [Clinician to complete: functional presentation by domain.]`,
    measures: measureSentences(measures),
    d_effective: `${measureSentences(measures)} [Clinician to complete: evidence base for the intervention.]`,
    supports: `${sessionsSummary(supportsSummary, participant)} ${sessionHighlights(sessions)}`,
    recent: sessionHighlights(sessions, 4) || 'No recent sessions.',
    funding: fundingSentences(funding),
    c_value: `${fundingSentences(funding)} [Clinician to complete: cost of the support compared with alternatives.]`,
    needs: `[Clinician to complete: ongoing support needs.] ${goals.filter((g) => !/\+2/.test(g.text)).map((g) => `${g.title} is not yet at the most-favourable outcome ${cite(g.key)}.`).join(' ')}`,
    risks: risks.length ? risks.map((r) => citeEach(humaniseDates(`${r.title}. ${r.text}`), r.key)).join(' ') : `No open risks are recorded ${cite(participant.key)}.`,
    request: '[Clinician to complete: the support requested, quantity and cost.]',
    b_participation: `[Clinician to complete: effect on social, community, work or study participation.] ${goals.slice(0, 2).map((g) => `${g.title} ${cite(g.key)}.`).join(' ')}`,
    e_informal: '[Clinician to complete: what family, carers and community provide, and why that is not enough.]',
    f_ndis: `The support addresses the functional impact of the participant’s disability ${cite(participant.key)}. [Clinician to complete: why this is not the responsibility of health, education or another system.]`,
    recommendations: '[Clinician to complete: recommended supports, frequency and duration.]',
    next: `${risks.length ? `Review open risks first ${cite(...risks.map((r) => r.key))}. ` : ''}[Clinician to complete: next steps for the receiving clinician.]`,
  };
  return def.sections.map((s) => ({ id: s.id, heading: s.heading, body: (bodies[s.id] ?? '[Clinician to complete.]').replace(/\s+/g, ' ').trim() }));
}
