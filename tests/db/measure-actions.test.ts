import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { actingAs, fd, installActionMocks } from './action-harness';
import { admin, createOrg, createParticipant, resetData } from './helpers';

installActionMocks();
const { administerMeasure, voidMeasure } = await import('@/server/measures/actions');
const { closeDb } = await import('@/server/db/client');

async function asClinician(name = 'Org A') {
  const org = await createOrg(name);
  actingAs.user = { userId: org.userId, orgId: org.orgId, orgName: name, email: org.email, fullName: 'Psych', role: 'admin', discipline: 'psychology' };
  return org;
}

async function redirectId(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('redirect:')) return e.message.slice(9).split('/')[3]!.split('?')[0]!;
    throw e;
  }
  throw new Error('expected redirect');
}

const phq9 = (items: number[], extra: Record<string, string> = {}) =>
  fd({ instrument: 'phq9', administeredOn: '2026-12-01', ...Object.fromEntries(items.map((v, i) => [`r${i}`, String(v)])), ...extra });

describe('measure actions', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('scores on the server and stores band, level and responses', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    const id = await redirectId(administerMeasure({}, phq9([2, 2, 2, 2, 1, 1, 1, 1, 0], { participantId: pid, total: '0' })));
    const [m] = await admin<{ total: number; band: string; bandLevel: number; responses: number[] }[]>`
      select total::float as total, band, band_level, responses from measure_administrations where id = ${id}`;
    expect(m).toEqual({ total: 12, band: 'Moderate', bandLevel: 2, responses: [2, 2, 2, 2, 1, 1, 1, 1, 0] });
  });

  it('raises a self-harm flag for PHQ-9 item 9 in the same transaction, and escalates instead of duplicating', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    await redirectId(administerMeasure({}, phq9([1, 1, 1, 1, 1, 1, 1, 1, 1], { participantId: pid })));
    let flags = await admin<{ severity: string; kind: string; status: string }[]>`select severity, kind, status from risk_flags where participant_id = ${pid}`;
    expect(flags).toEqual([{ severity: 'high', kind: 'self_harm', status: 'open' }]);

    await redirectId(administerMeasure({}, phq9([1, 1, 1, 1, 1, 1, 1, 1, 3], { participantId: pid, administeredOn: '2026-12-08' })));
    flags = await admin`select severity, kind, status from risk_flags where participant_id = ${pid}`;
    expect(flags).toEqual([{ severity: 'critical', kind: 'self_harm', status: 'open' }]);
  });

  it('a resolved flag does not swallow a new finding', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    await redirectId(administerMeasure({}, phq9([1, 1, 1, 1, 1, 1, 1, 1, 1], { participantId: pid })));
    await admin`update risk_flags set status = 'resolved', resolved_at = now(), resolution_note = 'Safety plan in place'`;
    await redirectId(administerMeasure({}, phq9([1, 1, 1, 1, 1, 1, 1, 1, 1], { participantId: pid, administeredOn: '2026-12-09' })));
    const flags = await admin`select status from risk_flags where participant_id = ${pid} order by raised_at`;
    expect(flags.map((f) => f.status)).toEqual(['resolved', 'open']);
  });

  it('rejects incomplete and out-of-range responses without saving', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    const incomplete = await administerMeasure({}, phq9([1, 1, 1], { participantId: pid }));
    expect(incomplete.error).toMatch(/invalid response|Every item must be answered/);
    const bad = await administerMeasure({}, phq9([1, 1, 1, 1, 1, 1, 1, 1, 7], { participantId: pid }));
    expect(bad.error).toMatch(/Item 9/);
    const tug = await administerMeasure({}, fd({ participantId: pid, instrument: 'tug', administeredOn: '2026-12-01', seconds: '-3' }));
    expect(tug.error).toMatch(/between 0 and 300/);
    expect(await admin`select id from measure_administrations`).toHaveLength(0);
  });

  it('rejects unknown instruments', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    const res = await administerMeasure({}, fd({ participantId: pid, instrument: 'copm', administeredOn: '2026-12-01' }));
    expect(res.fieldErrors?.instrument).toBe('Choose an instrument.');
  });

  it('TUG at 14.2 s raises a falls flag', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    await redirectId(administerMeasure({}, fd({ participantId: pid, instrument: 'tug', administeredOn: '2026-12-01', seconds: '14,2' })));
    const [f] = await admin<{ kind: string }[]>`select kind from risk_flags`;
    expect(f?.kind).toBe('falls');
  });

  it('voids once with a reason and never rescored', async () => {
    const org = await asClinician();
    const pid = await createParticipant(org);
    const id = await redirectId(administerMeasure({}, phq9([0, 0, 0, 0, 0, 0, 0, 0, 0], { participantId: pid })));
    expect((await voidMeasure({}, fd({ id, reason: 'no' }))).fieldErrors?.reason).toBeDefined();
    expect((await voidMeasure({}, fd({ id, reason: 'Entered for wrong participant' }))).ok).toBe(true);
    expect((await voidMeasure({}, fd({ id, reason: 'Second attempt to void' }))).error).toMatch(/already voided/i);
  });

  it('cannot record a measure for another practice’s participant', async () => {
    const a = await asClinician('Org A');
    const foreign = await createParticipant(a);
    await asClinician('Org B');
    const res = await administerMeasure({}, phq9([0, 0, 0, 0, 0, 0, 0, 0, 0], { participantId: foreign }));
    expect(res.ok).toBe(false);
    expect(await admin`select id from measure_administrations`).toHaveLength(0);
  });
});
