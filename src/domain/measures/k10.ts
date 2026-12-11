import { bandFor, likert, sum, validateResponses } from './scoring';
import type { Band, Instrument, ItemDef } from './types';

const OPTIONS = likert(['None of the time', 'A little of the time', 'Some of the time', 'Most of the time', 'All of the time'], 1);
const TEXT = [
  'About how often did you feel tired out for no good reason?',
  'About how often did you feel nervous?',
  'About how often did you feel so nervous that nothing could calm you down?',
  'About how often did you feel hopeless?',
  'About how often did you feel restless or fidgety?',
  'About how often did you feel so restless you could not sit still?',
  'About how often did you feel depressed?',
  'About how often did you feel that everything was an effort?',
  'About how often did you feel so sad that nothing could cheer you up?',
  'About how often did you feel worthless?',
];
const ITEMS: ItemDef[] = TEXT.map((text, i) => ({ id: `k10_${i + 1}`, text, options: OPTIONS }));
const BANDS: Band[] = [
  { label: 'Low', min: 10, max: 15, level: 0 },
  { label: 'Moderate', min: 16, max: 21, level: 1 },
  { label: 'High', min: 22, max: 29, level: 3 },
  { label: 'Very high', min: 30, max: 50, level: 4 },
];

export const k10: Instrument = {
  id: 'k10',
  name: 'Kessler Psychological Distress Scale',
  shortName: 'K10',
  description: 'Non-specific psychological distress over the past four weeks. Widely used in Australian services.',
  disciplines: ['psychology', 'occupational_therapy', 'other'],
  kind: 'self-report',
  instructions: 'These questions concern how you have been feeling over the past 4 weeks.',
  items: ITEMS,
  min: 10,
  max: 50,
  direction: 'higher-worse',
  bands: BANDS,
  reliableChange: {
    value: 6,
    source: 'Jacobson–Truax estimate (SD ≈ 7.5, α ≈ 0.93). Practice-configurable: verify for your population.',
  },
  clinicalCutoff: { value: 22, source: 'Australian Bureau of Statistics bands: ≥22 is high distress.' },
  licence: 'Freely available for clinical use (Kessler et al., 2002).',
  score(responses) {
    validateResponses(ITEMS, responses);
    const total = sum(responses);
    return {
      total,
      band: bandFor(BANDS, total),
      critical:
        total >= 30
          ? [{ itemId: null, severity: 'medium', riskKind: 'other', message: 'Very high distress (≥30). Ask directly about suicidal thoughts and consider escalation.' }]
          : [],
    };
  },
};
