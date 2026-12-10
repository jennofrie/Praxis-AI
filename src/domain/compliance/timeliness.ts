/**
 * Clinical records should be completed promptly after the session.
 * A draft is "due" after `dueHours` and "overdue" after `overdueHours`,
 * counted from the end of the session date (practice defaults: 24 h and 48 h).
 */
export type Timeliness = 'ok' | 'due' | 'overdue' | 'signed';

export function noteTimeliness(
  s: { sessionDate: string; signedAt: Date | null; createdAt?: Date },
  now: Date,
  opts: { dueHours?: number; overdueHours?: number } = {},
): Timeliness {
  if (s.signedAt) return 'signed';
  const dueHours = opts.dueHours ?? 24;
  const overdueHours = opts.overdueHours ?? 48;
  // Session dates are calendar days; measure from the end of that day in Australian Eastern time (UTC+10, conservative).
  const endOfDay = Date.parse(`${s.sessionDate}T23:59:59+10:00`);
  const hours = (now.getTime() - endOfDay) / 3_600_000;
  if (hours >= overdueHours) return 'overdue';
  if (hours >= dueHours) return 'due';
  return 'ok';
}
