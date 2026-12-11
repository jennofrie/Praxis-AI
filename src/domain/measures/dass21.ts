import { bandFor, likert, sum, validateResponses } from './scoring';
import type { Band, Instrument, ItemDef, SubscaleResult } from './types';

const OPTIONS = likert([
  'Did not apply to me at all',
  'Applied to me to some degree, or some of the time',
  'Applied to me to a considerable degree, or a good part of time',
  'Applied to me very much, or most of the time',
]);

const SPEC: [string, 'depression' | 'anxiety' | 'stress'][] = [
  ['I found it hard to wind down', 'stress'],
  ['I was aware of dryness of my mouth', 'anxiety'],
  ["I couldn't seem to experience any positive feeling at all", 'depression'],
  ['I experienced breathing difficulty (e.g. excessively rapid breathing, breathlessness in the absence of physical exertion)', 'anxiety'],
  ['I found it difficult to work up the initiative to do things', 'depression'],
  ['I tended to over-react to situations', 'stress'],
  ['I experienced trembling (e.g. in the hands)', 'anxiety'],
  ['I felt that I was using a lot of nervous energy', 'stress'],
  ['I was worried about situations in which I might panic and make a fool of myself', 'anxiety'],
  ['I felt that I had nothing to look forward to', 'depression'],
  ['I found myself getting agitated', 'stress'],
  ['I found it difficult to relax', 'stress'],
  ['I felt down-hearted and blue', 'depression'],
  ['I was intolerant of anything that kept me from getting on with what I was doing', 'stress'],
  ['I felt I was close to panic', 'anxiety'],
  ['I was unable to become enthusiastic about anything', 'depression'],
  ["I felt I wasn't worth much as a person", 'depression'],
  ['I felt that I was rather touchy', 'stress'],
  ['I was aware of the action of my heart in the absence of physical exertion (e.g. sense of heart rate increase, heart missing a beat)', 'anxiety'],
  ['I felt scared without any good reason', 'anxiety'],
  ['I felt that life was meaningless', 'depression'],
];

const ITEMS: ItemDef[] = SPEC.map(([text, subscale], i) => ({ id: `dass21_${i + 1}`, text, options: OPTIONS, subscale }));

const severity = (cuts: [number, number, number, number]): Band[] => [
  { label: 'Normal', min: 0, max: cuts[0], level: 0 },
  { label: 'Mild', min: cuts[0] + 1, max: cuts[1], level: 1 },
  { label: 'Moderate', min: cuts[1] + 1, max: cuts[2], level: 2 },
  { label: 'Severe', min: cuts[2] + 1, max: cuts[3], level: 3 },
  { label: 'Extremely severe', min: cuts[3] + 1, max: 42, level: 4 },
];

/** Lovibond & Lovibond (1995) severity labels, applied to subscale sums ×2. */
export const DASS_BANDS = {
  depression: severity([9, 13, 20, 27]),
  anxiety: severity([7, 9, 14, 19]),
  stress: severity([14, 18, 25, 33]),
} as const;

const TOTAL_BANDS: Band[] = [
  { label: 'Normal', min: 0, max: 0, level: 0 },
  { label: 'Mild', min: 1, max: 1, level: 1 },
  { label: 'Moderate', min: 2, max: 2, level: 2 },
  { label: 'Severe', min: 3, max: 3, level: 3 },
  { label: 'Extremely severe', min: 4, max: 4, level: 4 },
];

const SUB_RC = { value: 8, source: 'Jacobson–Truax estimate for ×2 subscale scores. Practice-configurable: verify for your population.' };

export const dass21: Instrument = {
  id: 'dass21',
  name: 'Depression Anxiety Stress Scales (21-item)',
  shortName: 'DASS-21',
  description: 'Depression, anxiety and stress over the past week, scored as three ×2 subscales.',
  disciplines: ['psychology', 'occupational_therapy', 'other'],
  kind: 'self-report',
  instructions: 'Please read each statement and choose how much it applied to you over the past week. There are no right or wrong answers.',
  items: ITEMS,
  min: 0,
  max: 126,
  direction: 'higher-worse',
  bands: TOTAL_BANDS,
  reliableChange: { value: 16, source: 'Jacobson–Truax estimate for the ×2 total. Practice-configurable: verify for your population.' },
  subscaleReliableChange: { depression: SUB_RC, anxiety: SUB_RC, stress: SUB_RC },
  licence: 'In the public domain (Lovibond & Lovibond, 1995). Available from the Psychology Foundation of Australia.',
  score(responses) {
    validateResponses(ITEMS, responses);
    const subscales: Record<string, SubscaleResult> = {};
    for (const key of ['depression', 'anxiety', 'stress'] as const) {
      const s = sum(ITEMS.map((it, i) => (it.subscale === key ? (responses[i] ?? 0) : 0))) * 2;
      subscales[key] = { score: s, band: bandFor(DASS_BANDS[key], s) };
    }
    const total = sum(Object.values(subscales).map((s) => s.score));
    const worst = Math.max(...Object.values(subscales).map((s) => s.band.level));
    const band = { ...TOTAL_BANDS[worst]!, label: `${TOTAL_BANDS[worst]!.label} (highest subscale)`, min: 0, max: 126 };
    const depression = subscales.depression!;
    return {
      total,
      band,
      subscales,
      critical:
        depression.band.level === 4 || (responses[20] ?? 0) === 3
          ? [{ itemId: 'dass21_21', severity: 'medium', riskKind: 'other', message: 'Extremely severe depression or “life was meaningless” endorsed strongly. Ask directly about suicidal thoughts.' }]
          : [],
    };
  },
};
