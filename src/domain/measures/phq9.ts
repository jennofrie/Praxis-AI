import { bandFor, likert, sum, validateResponses } from './scoring';
import type { Band, Instrument, ItemDef } from './types';

const OPTIONS = likert(['Not at all', 'Several days', 'More than half the days', 'Nearly every day']);
const TEXT = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
  'Trouble concentrating on things, such as reading the newspaper or watching television',
  'Moving or speaking so slowly that other people could have noticed, or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
  'Thoughts that you would be better off dead, or of hurting yourself in some way',
];
const ITEMS: ItemDef[] = TEXT.map((text, i) => ({ id: `phq9_${i + 1}`, text, options: OPTIONS }));

const BANDS: Band[] = [
  { label: 'Minimal', min: 0, max: 4, level: 0 },
  { label: 'Mild', min: 5, max: 9, level: 1 },
  { label: 'Moderate', min: 10, max: 14, level: 2 },
  { label: 'Moderately severe', min: 15, max: 19, level: 3 },
  { label: 'Severe', min: 20, max: 27, level: 4 },
];

export const phq9: Instrument = {
  id: 'phq9',
  name: 'Patient Health Questionnaire-9',
  shortName: 'PHQ-9',
  description: 'Depressive symptom severity over the last two weeks.',
  disciplines: ['psychology', 'occupational_therapy', 'other'],
  kind: 'self-report',
  instructions: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
  items: ITEMS,
  min: 0,
  max: 27,
  direction: 'higher-worse',
  bands: BANDS,
  reliableChange: { value: 6, source: 'NHS Talking Therapies reliable change criterion (≥6 points).' },
  clinicalCutoff: { value: 10, source: 'Kroenke, Spitzer & Williams (2001): ≥10 indicates clinically relevant depression.' },
  licence: 'Developed by Drs Spitzer, Williams, Kroenke and colleagues with an educational grant from Pfizer. No permission is required to reproduce, translate, display or distribute.',
  score(responses) {
    validateResponses(ITEMS, responses);
    const total = sum(responses);
    const item9 = responses[8] ?? 0;
    return {
      total,
      band: bandFor(BANDS, total),
      critical:
        item9 > 0
          ? [
              {
                itemId: 'phq9_9',
                severity: item9 >= 2 ? 'critical' : 'high',
                riskKind: 'self_harm',
                message: `Item 9 endorsed (“${OPTIONS[item9]?.label}”). Complete a suicide risk assessment today and follow your practice's safety protocol.`,
              },
            ]
          : [],
    };
  },
};
