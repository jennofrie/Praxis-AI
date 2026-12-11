/**
 * Offline note structuring: a deterministic engine that turns a free-text note into
 * SOAP sections, goal links, suggested measures and risk cues. It is the fallback for
 * the AI Note Structurer, and is used whenever a participant has no AI consent.
 */
import type { InstrumentId } from './measures/types';

export interface StructuredNote {
  soap: { s: string; o: string; a: string; p: string };
  goalLinks: { goalId: string; rationale: string }[];
  suggestedMeasures: InstrumentId[];
  riskCues: { text: string; severity: 'low' | 'medium' | 'high' }[];
}

const S = /\b(said|says|reported|reports|described|stated|told|feels?|felt|complain\w*|mentioned|shared|family|carer|mum|dad|partner)\b|“|"/i;
const P = /\b(next|plan|will|review|continue|home (?:program|exercise)|practi[cs]e|follow[- ]up|refer\w*|trial|book\w*|schedule\w*)\b/i;
const A = /\b(progress\w*|improv\w*|indicat\w*|suggest\w*|consistent|likely|appears?|clinical\w*|impression|assess\w*|goal|toward|demonstrat\w*|limit\w*|barrier)\b/i;
const O = /\d|\b(observed|completed|performed|walked|transferred|required|needed|prompts?|assist\w*|minutes?|seconds?|metres?|independent\w*|scored?|held|demonstrated)\b/i;

const STOP = new Set('a an and the of to in on for with by at from is are was were be been his her their they them this that it as or into up out over not no can will per'.split(' '));

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => w.replace(/(ing|ed|es|s)$/, '')),
  );
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const MEASURE_CUES: [RegExp, InstrumentId][] = [
  [/\b(anxi\w*|panic|worr\w*|on edge|nervous)\b/i, 'gad7'],
  [/\b(low mood|depress\w*|hopeless|flat|anhedoni\w*|sad)\b/i, 'phq9'],
  [/\b(distress\w*|overwhelm\w*|not coping)\b/i, 'k10'],
  [/\b(stress\w*|tense|agitat\w*)\b/i, 'dass21'],
  [/\b(fall\w*|balance|unsteady|trip\w*|gait|walk\w*)\b/i, 'tug'],
  [/\b(shower\w*|bath\w*|dress\w*|toilet\w*|feeding|groom\w*|transfer\w*|continen\w*)\b/i, 'barthel'],
];

const RISK_CUES: [RegExp, 'low' | 'medium' | 'high'][] = [
  [/\b(suicid\w*|end (?:my|their|his|her) life|kill (?:myself|themsel\w+|himself|herself)|better off dead|self[- ]harm\w*|hurt (?:myself|themsel\w+|himself|herself))\b/i, 'high'],
  [/\b(abuse\w*|neglect\w*|assault\w*|unexplained (?:bruis\w*|injur\w*)|exploit\w*)\b/i, 'high'],
  [/\b(fell|fall(?:s|en)?|near miss)\b/i, 'medium'],
  [/\b(aggressi\w*|threaten\w*|hit (?:staff|someone|a worker))\b/i, 'medium'],
  [/\b(not eating|weight loss|missed medication|medication error)\b/i, 'medium'],
];

export function structureNoteOffline(note: string, goals: { id: string; title: string }[]): StructuredNote {
  const buckets: Record<'s' | 'o' | 'a' | 'p', string[]> = { s: [], o: [], a: [], p: [] };
  for (const sentence of splitSentences(note)) {
    // A sentence goes to the first matching section, in order of specificity.
    if (S.test(sentence)) buckets.s.push(sentence);
    else if (P.test(sentence)) buckets.p.push(sentence);
    else if (A.test(sentence)) buckets.a.push(sentence);
    else if (O.test(sentence)) buckets.o.push(sentence);
    else buckets.o.push(sentence);
  }

  const noteWords = words(note);
  const goalLinks = goals
    .map((g) => {
      const gw = words(g.title);
      const shared = [...gw].filter((w) => noteWords.has(w));
      return { goal: g, shared, score: gw.size ? shared.length / gw.size : 0 };
    })
    .filter((x) => x.shared.length >= 2 || x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .map((x) => ({ goalId: x.goal.id, rationale: `Note mentions ${x.shared.slice(0, 4).join(', ')}.` }));

  const suggestedMeasures = [...new Set(MEASURE_CUES.filter(([re]) => re.test(note)).map(([, id]) => id))];

  const riskCues: StructuredNote['riskCues'] = [];
  for (const sentence of splitSentences(note)) {
    for (const [re, severity] of RISK_CUES) {
      if (re.test(sentence)) {
        riskCues.push({ text: sentence, severity });
        break;
      }
    }
  }

  return {
    soap: { s: buckets.s.join(' '), o: buckets.o.join(' '), a: buckets.a.join(' '), p: buckets.p.join(' ') },
    goalLinks,
    suggestedMeasures,
    riskCues,
  };
}
