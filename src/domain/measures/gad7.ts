import { bandFor, likert, sum, validateResponses } from './scoring';
import type { Band, Instrument, ItemDef } from './types';

const OPTIONS = likert(['Not at all', 'Several days', 'More than half the days', 'Nearly every day']);
const TEXT = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
];
const ITEMS: ItemDef[] = TEXT.map((text, i) => ({ id: `gad7_${i + 1}`, text, options: OPTIONS }));
const BANDS: Band[] = [
  { label: 'Minimal', min: 0, max: 4, level: 0 },
  { label: 'Mild', min: 5, max: 9, level: 1 },
  { label: 'Moderate', min: 10, max: 14, level: 2 },
  { label: 'Severe', min: 15, max: 21, level: 4 },
];

export const gad7: Instrument = {
  id: 'gad7',
  name: 'Generalised Anxiety Disorder-7',
  shortName: 'GAD-7',
  description: 'Anxiety symptom severity over the last two weeks.',
  disciplines: ['psychology', 'occupational_therapy', 'other'],
  kind: 'self-report',
  instructions: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
  items: ITEMS,
  min: 0,
  max: 21,
  direction: 'higher-worse',
  bands: BANDS,
  reliableChange: { value: 4, source: 'NHS Talking Therapies reliable change criterion (≥4 points).' },
  clinicalCutoff: { value: 8, source: 'NHS Talking Therapies caseness threshold (≥8).' },
  licence: 'Developed by Drs Spitzer, Kroenke, Williams and Löwe with an educational grant from Pfizer. No permission is required to reproduce, translate, display or distribute.',
  score(responses) {
    validateResponses(ITEMS, responses);
    const total = sum(responses);
    return { total, band: bandFor(BANDS, total), critical: [] };
  },
};
