export type Remoteness = 'national' | 'remote' | 'very_remote';

export interface SupportItemPrice {
  code: string;
  priceLimitNationalCents: number;
  priceLimitRemoteCents: number;
  priceLimitVeryRemoteCents: number;
}

export function priceLimitFor(item: SupportItemPrice, remoteness: Remoteness): number {
  return remoteness === 'very_remote' ? item.priceLimitVeryRemoteCents : remoteness === 'remote' ? item.priceLimitRemoteCents : item.priceLimitNationalCents;
}

export interface BillingLine {
  hours: number;
  amountCents: number;
  overLimit: boolean;
}

/**
 * Hourly item billing: hours × rate, rounded to the cent.
 * A rate above the item's price limit is allowed to be recorded but flagged,
 * because claiming above the limit is not permitted.
 */
export function computeBillingLine(input: { minutes: number; rateCents: number; priceLimitCents: number }): BillingLine {
  const { minutes, rateCents, priceLimitCents } = input;
  if (!Number.isFinite(minutes) || minutes <= 0) throw new RangeError('Duration must be positive');
  if (!Number.isInteger(rateCents) || rateCents <= 0) throw new RangeError('Rate must be a positive whole number of cents');
  const hours = Math.round((minutes / 60) * 100) / 100;
  return {
    hours,
    amountCents: Math.round((rateCents * minutes) / 60),
    overLimit: rateCents > priceLimitCents,
  };
}

export function formatMoney(cents: number, opts: { cents?: boolean } = {}): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: opts.cents === false ? 0 : 2,
    maximumFractionDigits: opts.cents === false ? 0 : 2,
  }).format(cents / 100);
}

/** Parses "$193.99", "193.99" or "193" into cents. Returns null if invalid. */
export function parseMoneyToCents(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}
