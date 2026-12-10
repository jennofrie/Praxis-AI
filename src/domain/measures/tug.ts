import { MeasureValidationError, type Band, type Instrument } from './types';
import { bandFor } from './scoring';

const BANDS: Band[] = [
  { label: 'Freely mobile', min: 0, max: 9.99, level: 0 },
  { label: 'Mostly independent', min: 10, max: 13.49, level: 1 },
  { label: 'Increased falls risk', min: 13.5, max: 19.99, level: 2 },
  { label: 'Variable mobility, may need assistance', min: 20, max: 29.99, level: 3 },
  { label: 'Impaired mobility', min: 30, max: 300, level: 4 },
];

export const tug: Instrument = {
  id: 'tug',
  name: 'Timed Up and Go',
  shortName: 'TUG',
  description: 'Functional mobility and falls risk: the time to rise, walk 3 m, turn, return and sit.',
  disciplines: ['physiotherapy', 'occupational_therapy', 'other'],
  kind: 'timed',
  instructions:
    'Participant sits in a standard chair with arms, wearing usual footwear and using their usual walking aid. On “go”, they stand, walk 3 metres at a comfortable pace, turn, walk back and sit down. Record the time in seconds.',
  items: [],
  min: 0,
  max: 300,
  unit: 's',
  direction: 'higher-worse',
  bands: BANDS,
  reliableChange: { value: 2.9, source: 'Minimal detectable change estimate for community-dwelling older adults. Practice-configurable.' },
  clinicalCutoff: { value: 13.5, source: 'Shumway-Cook et al. (2000): ≥13.5 s indicates increased falls risk in community-dwelling older adults.' },
  licence: 'Podsiadlo & Richardson (1991). Public clinical test.',
  score(responses) {
    if (responses.length !== 1) throw new MeasureValidationError('Record one time in seconds.');
    const raw = responses[0];
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0 || raw > 300) {
      throw new MeasureValidationError('Time must be between 0 and 300 seconds.');
    }
    const total = Math.round(raw * 10) / 10;
    return {
      total,
      band: bandFor(BANDS, total),
      critical:
        total >= 13.5
          ? [{ itemId: null, severity: 'medium', riskKind: 'falls', message: `TUG ${total} s is at or above 13.5 s: increased falls risk. Consider a falls risk assessment and home safety review.` }]
          : [],
    };
  },
};
