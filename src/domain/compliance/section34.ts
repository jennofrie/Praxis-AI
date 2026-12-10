/**
 * NDIS Act 2013 s34(1) "reasonable and necessary" criteria coverage.
 *
 * A deterministic check of whether a report argues each criterion with evidence.
 * A criterion counts as covered when a paragraph discusses it (keywords) and that
 * same paragraph cites at least one evidence key. This is a writing aid, not a
 * legal determination: the NDIA decides what is reasonable and necessary.
 */

export type Criterion = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';

export const SECTION34: Record<Criterion, { short: string; text: string; terms: RegExp }> = {
  a: {
    short: 'Pursues the participant’s goals',
    text: 'The support will assist the participant to pursue the goals, objectives and aspirations in their plan.',
    terms: /\b(goals?|aspirations?|objectives?|GAS|attainment)\b/i,
  },
  b: {
    short: 'Social and economic participation',
    text: 'The support will assist the participant to undertake activities that facilitate social and economic participation.',
    terms: /\b(social|community|participat\w*|employment|work|study|education|volunteer\w*|economic)\b/i,
  },
  c: {
    short: 'Value for money',
    text: 'The support represents value for money: costs are reasonable relative to benefits and to alternative supports.',
    terms: /\b(value for money|cost[- ]effective\w*|cost of|costs?|alternative\w*|compar\w+ (?:option|support)s?|price|reduce[sd]? (?:the )?need)\b/i,
  },
  d: {
    short: 'Effective and beneficial (good practice)',
    text: 'The support will be, or is likely to be, effective and beneficial, having regard to current good practice.',
    terms: /\b(effective\w*|evidence[- ]based|good practice|best practice|outcome measure|reliable (?:change|improvement)|PHQ-9|GAD-7|K10|DASS-21|Barthel|TUG|improv\w+)\b/i,
  },
  e: {
    short: 'Informal supports considered',
    text: 'The support takes into account what is reasonable to expect families, carers, informal networks and the community to provide.',
    terms: /\b(famil\w+|carers?|informal|parents?|partner|spouse|friends?|network|mainstream community)\b/i,
  },
  f: {
    short: 'Most appropriately funded by the NDIS',
    text: 'The support is most appropriately funded through the NDIS, not through other systems (health, education, housing).',
    terms: /\b(NDIS (?:is|are) (?:the )?most appropriate|not (?:the )?responsibility of|health system|Medicare|education system|mainstream (?:service|system)s?|disability[- ]related|functional (?:impact|capacity|impairment))\b/i,
  },
};

export interface CriterionCoverage {
  criterion: Criterion;
  short: string;
  covered: boolean;
  discussed: boolean;
  evidenceKeys: string[];
}

const CITE = /\[([A-Z]\d{1,3})\]/g;

export function section34Coverage(text: string): CriterionCoverage[] {
  const paragraphs = text.split(/\n{2,}|\n(?=#)/).map((p) => p.trim()).filter(Boolean);
  return (Object.keys(SECTION34) as Criterion[]).map((criterion) => {
    const { short, terms } = SECTION34[criterion];
    const hits = paragraphs.filter((p) => terms.test(p));
    const keys = new Set<string>();
    for (const p of hits) for (const m of p.matchAll(CITE)) keys.add(m[1]!);
    return { criterion, short, discussed: hits.length > 0, covered: keys.size > 0, evidenceKeys: [...keys].sort() };
  });
}
