import { describe, expect, it } from 'vitest';
import { section34Coverage } from '@/domain/compliance/section34';

describe('section34Coverage', () => {
  it('requires discussion and a citation in the same paragraph', () => {
    const text = [
      'Therapy supports Tom’s goal of cooking for his mother [G2].',
      'Tom’s family provides transport, but cannot provide skilled prompting.',
      'Reliable improvement on the GAD-7 shows the support is effective [M4].',
      'The cost of fortnightly sessions is lower than the alternative of daily support worker prompting [F1].',
    ].join('\n\n');
    const cov = Object.fromEntries(section34Coverage(text).map((c) => [c.criterion, c]));
    expect(cov.a).toMatchObject({ covered: true, evidenceKeys: ['G2'] });
    expect(cov.e).toMatchObject({ discussed: true, covered: false });
    expect(cov.d?.covered).toBe(true);
    expect(cov.c?.covered).toBe(true);
    expect(cov.f).toMatchObject({ discussed: false, covered: false });
  });

  it('handles empty text', () => {
    expect(section34Coverage('').every((c) => !c.covered && !c.discussed)).toBe(true);
  });
});
