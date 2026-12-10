import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { actingAs, fd, installActionMocks } from './action-harness';
import { admin, createOrg, createParticipant, resetData } from './helpers';

installActionMocks();
const { withTenant } = await import('@/server/db/tenant');
const { closeDb } = await import('@/server/db/client');
const { attemptLogin, registerOrganisation, ACCOUNT_LOCKOUT_FAILURES } = await import('@/server/auth/login');
const { voidMeasure } = await import('@/server/measures/actions');
const { updateRisk } = await import('@/server/safety/actions');
const { saveReport } = await import('@/server/reports/actions');
const { saveSession } = await import('@/server/sessions/actions');

async function colleague(orgId: string, role: 'clinician' | 'admin' = 'clinician') {
  const [u] = await admin<{ id: string }[]>`
    insert into app_users (org_id, email, full_name, password_hash, discipline, role)
    values (${orgId}, ${`c${Math.random()}@test.local`}, 'Colleague', 'x', 'psychology', ${role}) returning id`;
  return u!.id;
}

describe('security hardening (independent review fixes)', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('rejects rows that reference another organisation’s participant or user', async () => {
    const a = await createOrg('Org A');
    const b = await createOrg('Org B');
    const bParticipant = await createParticipant(b);
    await expect(
      withTenant(a, (tx) => tx`insert into consents (org_id, participant_id, kind, granted_on) values (${a.orgId}, ${bParticipant}, 'ai_processing', current_date)`),
    ).rejects.toThrow(/does not belong to this organisation/);
    await expect(
      withTenant(a, (tx) => tx`insert into participants (org_id, first_name, last_name, primary_clinician_id) values (${a.orgId}, 'X', 'Y', ${b.userId})`),
    ).rejects.toThrow(/primary_clinician_id does not belong/);
    const aParticipant = await createParticipant(a);
    await expect(
      withTenant(a, (tx) => tx`insert into care_team (org_id, participant_id, user_id, discipline) values (${a.orgId}, ${aParticipant}, ${b.userId}, 'psychology')`),
    ).rejects.toThrow(/user_id does not belong/);
  });

  it('a clinician can update only their own user row and cannot promote themself', async () => {
    const a = await createOrg('Org A');
    const other = await colleague(a.orgId);
    const asClinician = { orgId: a.orgId, userId: other };
    const changed = await withTenant(asClinician, (tx) => tx`update app_users set full_name = 'Hijack' where id = ${a.userId} returning id`);
    expect(changed).toHaveLength(0);
    await expect(withTenant(asClinician, (tx) => tx`update app_users set role = 'admin' where id = ${other}`)).rejects.toThrow(/only an admin/);
    await expect(
      withTenant(asClinician, (tx) => tx`insert into app_users (org_id, email, full_name, password_hash, discipline) values (${a.orgId}, 'x@y.z', 'New', 'x', 'other')`),
    ).rejects.toThrow(/row-level security/);
    const priced = await withTenant(asClinician, (tx) => tx`update support_items set price_limit_national_cents = 1 returning id`);
    expect(priced).toHaveLength(0);
  });

  it('caps failures per account across rotating IPs', async () => {
    await registerOrganisation({ orgName: 'Org O', email: 'lock@test.local', fullName: 'Lock Test', password: 'correct-horse-9-battery', discipline: 'other' }, { ip: '', userAgent: 't' });
    for (let i = 0; i < ACCOUNT_LOCKOUT_FAILURES; i++) await attemptLogin('lock@test.local', 'wrong-guess-123', { ip: `10.0.${Math.floor(i / 4)}.${i}`, userAgent: 't' });
    expect(await attemptLogin('lock@test.local', 'correct-horse-9-battery', { ip: '192.0.2.99', userAgent: 't' })).toEqual({ ok: false, reason: 'locked' });
  });

  it('only the administering clinician or an admin can void a measure; only an admin resolves a reportable incident', async () => {
    const a = await createOrg('Org A');
    const p = await createParticipant(a);
    const other = await colleague(a.orgId);
    const [m] = await admin<{ id: string }[]>`
      insert into measure_administrations (org_id, participant_id, instrument, administered_on, administered_by, responses, total, band, band_level)
      values (${a.orgId}, ${p}, 'gad7', current_date, ${a.userId}, '[0,0,0,0,0,0,0]', 0, 'Minimal', 0) returning id`;
    const [r] = await admin<{ id: string }[]>`
      insert into risk_flags (org_id, participant_id, kind, severity, title, reportable) values (${a.orgId}, ${p}, 'reportable_incident', 'high', 'Incident', true) returning id`;
    actingAs.user = { userId: other, orgId: a.orgId, orgName: 'A', email: 'c@t', fullName: 'C', role: 'clinician', discipline: 'psychology' };
    expect((await voidMeasure({}, fd({ id: m!.id, reason: 'Entered in error by me' }))).error).toMatch(/Only the clinician/);
    expect((await updateRisk({}, fd({ participantId: p, riskId: r!.id, status: 'resolved', resolutionNote: 'Notified and closed' }))).error).toMatch(/practice admin/);
    actingAs.user = { ...actingAs.user, userId: a.userId, role: 'admin' };
    expect((await voidMeasure({}, fd({ id: m!.id, reason: 'Entered in error by me' }))).ok).toBe(true);
    expect((await updateRisk({}, fd({ participantId: p, riskId: r!.id, status: 'resolved', resolutionNote: 'Notified and closed' }))).ok).toBe(true);
  });

  it('a colleague cannot edit someone else’s draft report, and a draft note cannot be moved to another participant', async () => {
    const a = await createOrg('Org A');
    const p1 = await createParticipant(a, 'One', 'P');
    const p2 = await createParticipant(a, 'Two', 'P');
    const [rep] = await admin<{ id: string }[]>`
      insert into reports (org_id, participant_id, author_id, report_type, title, period_start, period_end, sections, evidence_pack)
      values (${a.orgId}, ${p1}, ${a.userId}, 'care_handover', 'H', current_date - 10, current_date, '[{"id":"snapshot","heading":"Snapshot","body":"x"}]', '[]') returning id`;
    const other = await colleague(a.orgId);
    actingAs.user = { userId: other, orgId: a.orgId, orgName: 'A', email: 'c@t', fullName: 'C', role: 'clinician', discipline: 'psychology' };
    expect((await saveReport({ id: rep!.id, sections: [{ id: 'snapshot', heading: 'Snapshot', body: 'tampered' }] })).error).toMatch(/Only the author/);

    const [s] = await admin<{ id: string }[]>`
      insert into sessions (org_id, participant_id, clinician_id, session_date, duration_minutes, note) values (${a.orgId}, ${p1}, ${other}, current_date, 60, 'Draft') returning id`;
    const res = await saveSession({}, fd({ id: s!.id, participantId: p2, sessionDate: new Date().toISOString().slice(0, 10), durationMinutes: '60', mode: 'telehealth', note: 'Moved' }));
    expect(res.error).toMatch(/different participant/);
  });
});
