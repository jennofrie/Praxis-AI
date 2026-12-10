import { describe, expect, it } from 'vitest';
import { lintClinicalText, lintSummary } from '@/domain/compliance/language';

const ids = (t: string) => lintClinicalText(t).map((f) => f.ruleId);

describe('lintClinicalText', () => {
  it('blocks stigmatising language', () => {
    expect(ids('He is wheelchair-bound and suffers from MS.')).toEqual(['stigmatising-wheelchair', 'suffers-from']);
  });
  it('suggests participant for patient, preserving number', () => {
    const [a, b] = lintClinicalText('The patient met two patients.');
    expect(a).toMatchObject({ ruleId: 'patient', suggestion: 'participant', match: 'patient' });
    expect(b?.suggestion).toBe('participants');
  });
  it('flags unquantified change only when the sentence has no quantity', () => {
    expect(ids('She made significant progress.')).toEqual(['unquantified-change']);
    expect(ids('She made significant progress, from 5 prompts to 2.')).toEqual([]);
    expect(ids('Good progress this term. PHQ-9 fell from 18 to 11.')).toEqual(['unquantified-change']);
  });
  it('returns accurate offsets for highlighting', () => {
    const text = 'Noted: patient tired.';
    const [f] = lintClinicalText(text);
    expect(text.slice(f!.start, f!.end)).toBe('patient');
  });
  it('is case-insensitive and stateless between calls', () => {
    expect(ids('NON-COMPLIANT with exercises')).toEqual(['non-compliant']);
    expect(ids('NON-COMPLIANT with exercises')).toEqual(['non-compliant']);
  });
  it('passes clean person-first clinical writing', () => {
    expect(lintClinicalText('Sam uses a wheelchair and prepared lunch with two verbal prompts, down from five in August.')).toEqual([]);
  });
  it('summarises by severity', () => {
    expect(lintSummary(lintClinicalText('The patient is wheelchair bound and will improve.'))).toEqual({ block: 1, warn: 1, info: 1 });
  });
  it('handles empty input', () => {
    expect(lintClinicalText('')).toEqual([]);
  });
});
