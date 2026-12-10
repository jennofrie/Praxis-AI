import { describe, expect, it } from 'vitest';
import { structureNoteOffline } from '@/domain/note-structure';

const note =
  'Tom said he felt less on edge this week. He prepared toast and tea with two verbal prompts and no physical assistance. Prompting is fading as sequencing improves. Next session we will trial scrambled eggs and review stove safety.';
const goals = [
  { id: 'g1', title: 'Prepares a simple hot meal with verbal prompts' },
  { id: 'g2', title: 'Travels to the local shops by bus' },
];

describe('structureNoteOffline', () => {
  it('sorts sentences into SOAP sections', () => {
    const r = structureNoteOffline(note, goals);
    expect(r.soap.s).toContain('less on edge');
    expect(r.soap.o).toContain('two verbal prompts');
    expect(r.soap.a).toContain('Prompting is fading');
    expect(r.soap.p).toContain('scrambled eggs');
  });

  it('links goals by shared vocabulary and ignores unrelated goals', () => {
    expect(structureNoteOffline(note, goals).goalLinks.map((g) => g.goalId)).toEqual(['g1']);
  });

  it('suggests measures from clinical cues', () => {
    expect(structureNoteOffline(note, goals).suggestedMeasures).toEqual(['gad7']);
    expect(structureNoteOffline('Unsteady when walking, nearly tripped twice.', []).suggestedMeasures).toEqual(['tug']);
  });

  it('raises risk cues, with self-harm language as high severity', () => {
    const r = structureNoteOffline('She said she sometimes thinks she would be better off dead. She fell in the hallway on Tuesday.', []);
    expect(r.riskCues).toEqual([
      { text: 'She said she sometimes thinks she would be better off dead.', severity: 'high' },
      { text: 'She fell in the hallway on Tuesday.', severity: 'medium' },
    ]);
  });

  it('handles empty notes', () => {
    expect(structureNoteOffline('', goals)).toEqual({ soap: { s: '', o: '', a: '', p: '' }, goalLinks: [], suggestedMeasures: [], riskCues: [] });
  });
});
