import { bandFor, sum, validateResponses } from './scoring';
import type { Band, Instrument, ItemDef } from './types';

const ITEMS: ItemDef[] = [
  { id: 'barthel_feeding', text: 'Feeding', options: [{ value: 0, label: 'Unable' }, { value: 5, label: 'Needs help cutting, spreading butter, etc.' }, { value: 10, label: 'Independent' }] },
  { id: 'barthel_bathing', text: 'Bathing', options: [{ value: 0, label: 'Dependent' }, { value: 5, label: 'Independent (or in shower)' }] },
  { id: 'barthel_grooming', text: 'Grooming', options: [{ value: 0, label: 'Needs help with personal care' }, { value: 5, label: 'Independent face, hair, teeth, shaving' }] },
  { id: 'barthel_dressing', text: 'Dressing', options: [{ value: 0, label: 'Dependent' }, { value: 5, label: 'Needs help but can do about half unaided' }, { value: 10, label: 'Independent (including buttons, zips, laces)' }] },
  { id: 'barthel_bowels', text: 'Bowels', options: [{ value: 0, label: 'Incontinent (or needs enemas)' }, { value: 5, label: 'Occasional accident' }, { value: 10, label: 'Continent' }] },
  { id: 'barthel_bladder', text: 'Bladder', options: [{ value: 0, label: 'Incontinent, or catheterised and unable to manage alone' }, { value: 5, label: 'Occasional accident' }, { value: 10, label: 'Continent' }] },
  { id: 'barthel_toilet', text: 'Toilet use', options: [{ value: 0, label: 'Dependent' }, { value: 5, label: 'Needs some help, but can do something alone' }, { value: 10, label: 'Independent (on and off, dressing, wiping)' }] },
  { id: 'barthel_transfers', text: 'Transfers (bed to chair and back)', options: [{ value: 0, label: 'Unable, no sitting balance' }, { value: 5, label: 'Major help (one or two people, physical), can sit' }, { value: 10, label: 'Minor help (verbal or physical)' }, { value: 15, label: 'Independent' }] },
  { id: 'barthel_mobility', text: 'Mobility (on level surfaces)', options: [{ value: 0, label: 'Immobile or under 50 m' }, { value: 5, label: 'Wheelchair independent, including corners, over 50 m' }, { value: 10, label: 'Walks with help of one person (verbal or physical) over 50 m' }, { value: 15, label: 'Independent (may use any aid) over 50 m' }] },
  { id: 'barthel_stairs', text: 'Stairs', options: [{ value: 0, label: 'Unable' }, { value: 5, label: 'Needs help (verbal, physical, carrying aid)' }, { value: 10, label: 'Independent' }] },
];

const BANDS: Band[] = [
  { label: 'Total dependence', min: 0, max: 20, level: 4 },
  { label: 'Severe dependence', min: 21, max: 60, level: 3 },
  { label: 'Moderate dependence', min: 61, max: 90, level: 2 },
  { label: 'Slight dependence', min: 91, max: 99, level: 1 },
  { label: 'Independent', min: 100, max: 100, level: 0 },
];

export const barthel: Instrument = {
  id: 'barthel',
  name: 'Barthel Index of Activities of Daily Living',
  shortName: 'Barthel',
  description: 'Clinician-rated independence in ten basic activities of daily living (0–100).',
  disciplines: ['occupational_therapy', 'physiotherapy', 'other'],
  kind: 'clinician-rated',
  instructions: 'Rate what the participant actually does, not what they could do. Base ratings on the past 24–48 hours of observation or reliable report.',
  items: ITEMS,
  min: 0,
  max: 100,
  direction: 'higher-better',
  bands: BANDS,
  reliableChange: { value: 10, source: 'Minimal detectable change estimate (~2 points on the 20-point version, ×5). Practice-configurable.' },
  licence: 'Mahoney & Barthel (1965). Widely used for clinical purposes. Severity bands from Shah et al. (1989).',
  score(responses) {
    validateResponses(ITEMS, responses);
    const total = sum(responses);
    return { total, band: bandFor(BANDS, total), critical: [] };
  },
};
