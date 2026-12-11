import { describe, expect, it } from 'vitest';
import { gasInterpretation, gasTScore } from '@/domain/gas';
import { computeBillingLine, formatMoney, parseMoneyToCents, priceLimitFor } from '@/domain/pricing';

describe('gasTScore', () => {
  it('is exactly 50 when every goal lands as expected', () => {
    expect(gasTScore([{ weight: 1, level: 0 }, { weight: 2, level: 0 }])).toBe(50);
  });
  it('matches the Kiresuk–Sherman formula for three equal goals at +1', () => {
    // 50 + 10·3 / √(0.7·3 + 0.3·9) = 63.69
    expect(gasTScore([1, 1, 1].map((w) => ({ weight: w, level: 1 as const })))).toBe(63.69);
  });
  it('is symmetric for under-attainment', () => {
    expect(gasTScore([1, 1, 1].map((w) => ({ weight: w, level: -1 as const })))).toBe(36.31);
  });
  it('weights goals', () => {
    const t = gasTScore([{ weight: 3, level: 2 }, { weight: 1, level: -2 }]);
    expect(t).toBeGreaterThan(50);
  });
  it('rejects empty sets, bad levels and bad weights', () => {
    expect(() => gasTScore([])).toThrow();
    expect(() => gasTScore([{ weight: 1, level: 3 as never }])).toThrow();
    expect(() => gasTScore([{ weight: 0, level: 0 }])).toThrow();
  });
  it('interprets scores', () => {
    expect(gasInterpretation(63.69)).toBe('Goals exceeded overall');
    expect(gasInterpretation(50)).toBe('Exactly as expected');
    expect(gasInterpretation(36.31)).toBe('Below expected overall');
  });
});

describe('computeBillingLine', () => {
  it('60 minutes at $193.99 is $193.99', () => {
    expect(computeBillingLine({ minutes: 60, rateCents: 19399, priceLimitCents: 19399 })).toEqual({ hours: 1, amountCents: 19399, overLimit: false });
  });
  it('50 minutes rounds to the cent', () => {
    expect(computeBillingLine({ minutes: 50, rateCents: 19399, priceLimitCents: 19399 }).amountCents).toBe(16166);
  });
  it('flags a rate above the price limit', () => {
    expect(computeBillingLine({ minutes: 60, rateCents: 25000, priceLimitCents: 22257 }).overLimit).toBe(true);
  });
  it('rejects non-positive input', () => {
    expect(() => computeBillingLine({ minutes: 0, rateCents: 100, priceLimitCents: 100 })).toThrow();
    expect(() => computeBillingLine({ minutes: 30, rateCents: 99.5, priceLimitCents: 100 })).toThrow();
  });
  it('selects the price limit by remoteness', () => {
    const item = { code: 'x', priceLimitNationalCents: 100, priceLimitRemoteCents: 140, priceLimitVeryRemoteCents: 150 };
    expect(priceLimitFor(item, 'national')).toBe(100);
    expect(priceLimitFor(item, 'remote')).toBe(140);
    expect(priceLimitFor(item, 'very_remote')).toBe(150);
  });
});

describe('money helpers', () => {
  it('formats and parses AUD', () => {
    expect(formatMoney(19399)).toBe('$193.99');
    expect(formatMoney(1800000, { cents: false })).toBe('$18,000');
    expect(parseMoneyToCents('$1,234.5')).toBe(123450);
    expect(parseMoneyToCents('193')).toBe(19300);
    expect(parseMoneyToCents('12.345')).toBeNull();
    expect(parseMoneyToCents('abc')).toBeNull();
  });
});
