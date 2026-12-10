import { describe, expect, it } from 'vitest';
import { noteTimeliness } from '@/domain/compliance/timeliness';

const at = (iso: string) => new Date(iso);

describe('noteTimeliness', () => {
  it('signed notes are signed regardless of age', () => {
    expect(noteTimeliness({ sessionDate: '2026-01-01', signedAt: at('2026-01-02T00:00:00Z') }, at('2026-12-01T00:00:00Z'))).toBe('signed');
  });
  it('is ok on the day and until 24 hours after the end of the session day', () => {
    expect(noteTimeliness({ sessionDate: '2026-12-10', signedAt: null }, at('2026-12-10T09:00:00+10:00'))).toBe('ok');
    expect(noteTimeliness({ sessionDate: '2026-12-10', signedAt: null }, at('2026-12-11T20:00:00+10:00'))).toBe('ok');
  });
  it('becomes due after 24 hours and overdue after 48 hours', () => {
    expect(noteTimeliness({ sessionDate: '2026-12-10', signedAt: null }, at('2026-12-12T01:00:00+10:00'))).toBe('due');
    expect(noteTimeliness({ sessionDate: '2026-12-10', signedAt: null }, at('2026-12-13T01:00:00+10:00'))).toBe('overdue');
  });
  it('honours practice-configured thresholds', () => {
    expect(noteTimeliness({ sessionDate: '2026-12-10', signedAt: null }, at('2026-12-11T06:00:00+10:00'), { dueHours: 4, overdueHours: 8 })).toBe('due');
  });
});
