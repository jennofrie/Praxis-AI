/**
 * Evidence-locked reporting.
 *
 * 1. buildEvidencePack turns the participant record into numbered evidence items
 *    (P1 participant, F1 funding, G1 goals, S1 sessions, M1 measures, R1 risks).
 * 2. A drafter (a model or the offline engine) writes sections that cite those keys: "… [S3]".
 * 3. verifyDraft deterministically checks the draft against the pack:
 *    - unknown citations (keys that are not in the pack),
 *    - uncited claims (sentences that assert facts without a citation),
 *    - unsupported numbers (numbers in a cited sentence that appear in none of the cited items).
 * Nothing here calls a model, so the verification itself cannot hallucinate.
 */

export type EvidenceKind = 'participant' | 'funding' | 'goal' | 'session' | 'measure' | 'risk';

export interface EvidenceItem {
  key: string;
  kind: EvidenceKind;
  date: string | null;
  title: string;
  text: string;
  /** Record this item came from, so the UI can link back to it. */
  ref: { table: string; id: string } | null;
}

export interface ReportSection {
  id: string;
  heading: string;
  body: string;
}

export interface Verification {
  citationCount: number;
  usedKeys: string[];
  unknownCitations: { section: string; key: string }[];
  uncitedClaims: { section: string; sentence: string }[];
  unsupportedNumbers: { section: string; sentence: string; numbers: string[] }[];
  claimSentences: number;
  citedClaimSentences: number;
  /** Share of claim sentences that carry at least one citation (0–1). */
  coverage: number;
  passed: boolean;
}

export const CITATION = /\[([A-Z]\d{1,3})\]/g;

const CLAIM_SIGNAL =
  /\d|\b(PHQ-9|GAD-7|K10|DASS-21|Barthel|TUG|GAS|improv\w*|declin\w*|deteriorat\w*|increas\w*|decreas\w*|reduc\w*|achiev\w*|requir\w*|independen\w*|prompts?|assist\w*|spent|budget|utilis\w*|risk|attend\w*|completed?|reported)\b/i;

/** Sentences are split on terminal punctuation followed by space or a line break. Citations stay attached. */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…](?:\s*\[[A-Z]\d{1,3}\])*)\s+(?=[A-Z0-9“"(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// Instrument names and ISO dates contain digits that are not clinical figures.
const NOT_FIGURES = /\b(?:PHQ-9|GAD-7|K10|DASS-21)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?(?: \d{4})?\b/g;

function numbersIn(sentence: string): string[] {
  const withoutCites = sentence.replace(CITATION, ' ').replace(NOT_FIGURES, ' ');
  return [...withoutCites.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)(?![\w.]*\d)/g)]
    .map((m) => m[1]!)
    .filter((n) => !/^(19|20)\d{2}$/.test(n)); // calendar years are dates, not clinical figures
}

/**
 * Accepts a number if it appears in a cited item, or is the rounded form of one
 * (61% for 61.4%), or is a plain count no larger than 10 already written as a word in the item.
 */
function supported(n: string, items: EvidenceItem[]): boolean {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  return items.some((it) => {
    const hay = `${it.title} ${it.text}`.replace(NOT_FIGURES, ' ');
    if (new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d])`).test(hay)) return true;
    const value = Number(n);
    const nums = [...hay.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    if (nums.some((x) => Math.round(x) === value || Math.round(x * 10) / 10 === value)) return true;
    return value <= 10 && Number.isInteger(value) && new RegExp(`\\b${words[value]}\\b`, 'i').test(hay);
  });
}

export function verifyDraft(sections: ReportSection[], pack: EvidenceItem[]): Verification {
  const byKey = new Map(pack.map((p) => [p.key, p]));
  const unknownCitations: Verification['unknownCitations'] = [];
  const uncitedClaims: Verification['uncitedClaims'] = [];
  const unsupportedNumbers: Verification['unsupportedNumbers'] = [];
  const used = new Set<string>();
  let citationCount = 0;
  let claimSentences = 0;
  let citedClaimSentences = 0;

  for (const section of sections) {
    for (const sentence of sentences(section.body)) {
      const keys = [...sentence.matchAll(CITATION)].map((m) => m[1]!);
      citationCount += keys.length;
      for (const k of keys) {
        if (byKey.has(k)) used.add(k);
        else unknownCitations.push({ section: section.id, key: k });
      }
      // Placeholders are tracked separately (they block sign-off), so they are not counted as claims.
      const isClaim = CLAIM_SIGNAL.test(sentence.replace(CITATION, '').replace(/\[Clinician to complete[^\]]*\]/g, ''));
      if (isClaim) {
        claimSentences++;
        if (keys.length) citedClaimSentences++;
        else uncitedClaims.push({ section: section.id, sentence });
      }
      const cited = keys.map((k) => byKey.get(k)).filter((x): x is EvidenceItem => Boolean(x));
      if (cited.length) {
        const missing = numbersIn(sentence).filter((n) => !supported(n, cited));
        if (missing.length) unsupportedNumbers.push({ section: section.id, sentence, numbers: missing });
      }
    }
  }

  const coverage = claimSentences === 0 ? 1 : citedClaimSentences / claimSentences;
  return {
    citationCount,
    usedKeys: [...used].sort(keyOrder),
    unknownCitations,
    uncitedClaims,
    unsupportedNumbers,
    claimSentences,
    citedClaimSentences,
    coverage: Math.round(coverage * 1000) / 1000,
    passed: unknownCitations.length === 0 && unsupportedNumbers.length === 0,
  };
}

const KIND_ORDER = 'PFGSMR';
export function keyOrder(a: string, b: string): number {
  return KIND_ORDER.indexOf(a[0]!) - KIND_ORDER.indexOf(b[0]!) || Number(a.slice(1)) - Number(b.slice(1));
}

// ── Pack builder ─────────────────────────────────────────────────────────

export interface RecordForPack {
  participant: { id: string; name: string; age: number | null; primaryDisability: string | null; ndisNumber: string | null; communicationNeeds: string | null };
  plan: { id: string; startDate: string; endDate: string; management: string } | null;
  funding: { id: string; label: string; allocatedCents: number; spentCents: number; utilisationPct: number; elapsedPct: number; status: string; projectedExhaustion: string | null }[];
  goals: { id: string; title: string; participantWords: string | null; baseline: string | null; status: string; latestLevel: number | null; latestLevelText: string | null; reviewDate: string | null; history: number[] }[];
  sessions: { id: string; date: string; minutes: number; clinician: string; discipline: string; summary: string }[];
  measures: { id: string; instrument: string; series: { date: string; total: number; band: string }[]; changeSummary: string | null }[];
  risks: { id: string; title: string; severity: string; status: string; date: string }[];
  gasSummary?: { tScore: number; interpretation: string; rated: number } | null;
}

const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-AU')}`;

export function buildEvidencePack(r: RecordForPack): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  const p = r.participant;
  items.push({
    key: 'P1',
    kind: 'participant',
    date: null,
    title: `${p.name}${p.age !== null ? `, ${p.age} years` : ''}`,
    text: [
      p.primaryDisability ? `Primary disability: ${p.primaryDisability}.` : null,
      p.ndisNumber ? `NDIS number ${p.ndisNumber}.` : null,
      r.plan ? `Current plan ${r.plan.startDate} to ${r.plan.endDate} (${r.plan.management}-managed).` : 'No current plan recorded.',
      p.communicationNeeds ? `Communication: ${p.communicationNeeds}` : null,
    ]
      .filter(Boolean)
      .join(' '),
    ref: { table: 'participants', id: p.id },
  });
  r.funding.forEach((f, i) =>
    items.push({
      key: `F${i + 1}`,
      kind: 'funding',
      date: null,
      title: f.label,
      text: `${money(f.spentCents)} of ${money(f.allocatedCents)} spent (${f.utilisationPct}% used at ${f.elapsedPct}% of the plan). Status: ${f.status}.${f.projectedExhaustion ? ` Projected to run out ${f.projectedExhaustion}.` : ''}`,
      ref: r.plan ? { table: 'ndis_plans', id: r.plan.id } : null,
    }),
  );
  r.goals.forEach((g, i) =>
    items.push({
      key: `G${i + 1}`,
      kind: 'goal',
      date: g.reviewDate,
      title: g.title,
      text: [
        g.participantWords ? `In the participant's words: ${g.participantWords}` : null,
        g.baseline ? `Baseline: ${g.baseline}.` : null,
        g.latestLevel !== null ? `Latest attainment ${g.latestLevel > 0 ? '+' : ''}${g.latestLevel} (${g.latestLevelText ?? ''}) on ${g.reviewDate}.` : 'Not yet rated.',
        g.history.length > 1 ? `Attainment history: ${g.history.map((h) => (h > 0 ? `+${h}` : String(h))).join(', ')}.` : null,
        `Status: ${g.status}.`,
      ]
        .filter(Boolean)
        .join(' '),
      ref: { table: 'goals', id: g.id },
    }),
  );
  if (r.gasSummary) {
    items.push({
      key: `G${r.goals.length + 1}`,
      kind: 'goal',
      date: null,
      title: 'Goal attainment summary',
      text: `Aggregate GAS T-score ${r.gasSummary.tScore.toFixed(1)} across ${r.gasSummary.rated} rated goal${r.gasSummary.rated === 1 ? '' : 's'} (${r.gasSummary.interpretation.toLowerCase()}).`,
      ref: null,
    });
  }
  if (r.sessions.length) {
    const minutes = r.sessions.reduce((a, s) => a + s.minutes, 0);
    const disciplines = [...new Set(r.sessions.map((s) => s.discipline))];
    items.push({
      key: 'S0',
      kind: 'session',
      date: null,
      title: 'Supports delivered in the period',
      text: `${r.sessions.length} signed sessions totalling ${Math.round((minutes / 60) * 10) / 10} hours (${disciplines.join(', ')}) between ${r.sessions[0]!.date} and ${r.sessions[r.sessions.length - 1]!.date}.`,
      ref: null,
    });
  }
  r.sessions.forEach((s, i) =>
    items.push({
      key: `S${i + 1}`,
      kind: 'session',
      date: s.date,
      title: `Session ${s.date} · ${s.minutes} min · ${s.discipline}`,
      text: s.summary,
      ref: { table: 'sessions', id: s.id },
    }),
  );
  r.measures.forEach((m, i) =>
    items.push({
      key: `M${i + 1}`,
      kind: 'measure',
      date: m.series.at(-1)?.date ?? null,
      title: `${m.instrument} series`,
      text: `${m.series.map((s) => `${s.date}: ${s.total} (${s.band})`).join('; ')}.${m.changeSummary ? ` ${m.changeSummary}` : ''}`,
      ref: { table: 'measure_administrations', id: m.id },
    }),
  );
  r.risks.forEach((k, i) =>
    items.push({
      key: `R${i + 1}`,
      kind: 'risk',
      date: k.date,
      title: `${k.severity} risk · ${k.title}`,
      text: `Raised ${k.date}. Status: ${k.status}.`,
      ref: { table: 'risk_flags', id: k.id },
    }),
  );
  return items;
}
