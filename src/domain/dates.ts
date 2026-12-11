/** Calendar-date helpers on 'YYYY-MM-DD' strings, computed in UTC so local time zones never shift a day. */

const DAY_MS = 86_400_000;

export function parseDate(d: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new RangeError(`Invalid date: ${d}`);
  const t = Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  if (Number.isNaN(t) || formatDate(t) !== d) throw new RangeError(`Invalid date: ${d}`);
  return t;
}

export function formatDate(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseDate(to) - parseDate(from)) / DAY_MS);
}

export function addDays(d: string, days: number): string {
  return formatDate(parseDate(d) + Math.round(days) * DAY_MS);
}

export function todayISO(now: Date = new Date()): string {
  // The practice's local calendar day (Australia), not UTC.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(now);
}

export function formatDisplayDate(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return new Intl.DateTimeFormat('en-AU', { ...opts, timeZone: 'UTC' }).format(parseDate(d));
}
