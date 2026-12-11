import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { actingAs, fd, installActionMocks } from './action-harness';
import { admin, createOrg, resetData } from './helpers';

installActionMocks();

const { createParticipant } = await import('@/server/participants/actions');
const { createPlan } = await import('@/server/plans/actions');
const { createGoal } = await import('@/server/goals/actions');
const { saveSession, amendSession, signSession } = await import('@/server/sessions/actions');
const { listPlansTx } = await import('@/server/plans/queries');
const { withTenant } = await import('@/server/db/tenant');
const { closeDb } = await import('@/server/db/client');

async function actAs(name = 'Org A', discipline: 'occupational_therapy' | 'psychology' = 'occupational_therapy') {
  const org = await createOrg(name);
  await admin`update app_users set discipline = ${discipline} where id = ${org.userId}`;
  actingAs.user = { userId: org.userId, orgId: org.orgId, orgName: name, email: org.email, fullName: 'Test Clinician', role: 'admin', discipline };
  return org;
}

async function redirectUrl(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('redirect:')) return e.message.slice(9);
    throw e;
  }
  throw new Error('expected redirect');
}

async function newParticipant(extra: Record<string, string> = {}): Promise<string> {
  const url = await redirectUrl(createParticipant({}, fd({ firstName: 'Ari', lastName: 'Bennett', remoteness: 'national', status: 'active', ...extra })));
  return url.split('/')[3]!.split('?')[0]!;
}

const gas = { levelM2: 'Needs 5+ prompts', levelM1: 'Needs 3–4 prompts', level0: 'Needs 2 prompts', levelP1: 'Needs 1 prompt', levelP2: 'Independent' };

describe('clinical record actions', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('creates a participant and puts the creator on the care team', async () => {
    const org = await actAs();
    const id = await newParticipant({ ndisNumber: '430 123 456', secondaryDisabilities: 'Anxiety, ADHD' });
    const [p] = await admin<{ ndisNumber: string; secondaryDisabilities: string[]; primaryClinicianId: string }[]>`
      select ndis_number, secondary_disabilities, primary_clinician_id from participants where id = ${id}`;
    expect(p).toEqual({ ndisNumber: '430123456', secondaryDisabilities: ['Anxiety', 'ADHD'], primaryClinicianId: org.userId });
    const team = await admin`select role_label from care_team where participant_id = ${id}`;
    expect(team).toHaveLength(1);
  });

  it('validates participant input and reports duplicate NDIS numbers kindly', async () => {
    await actAs();
    const bad = await createParticipant({}, fd({ firstName: '', lastName: 'X', ndisNumber: '12345' }));
    expect(bad.fieldErrors).toMatchObject({ firstName: expect.any(String), ndisNumber: 'NDIS numbers are 9 digits.' });
    await newParticipant({ ndisNumber: '430000001' });
    const dup = await createParticipant({}, fd({ firstName: 'B', lastName: 'C', ndisNumber: '430000001' }));
    expect(dup.error).toMatch(/already has this NDIS number/);
  });

  it('computes billing server-side, links only this participant’s goals, and rolls spend into the plan', async () => {
    await actAs();
    const pid = await newParticipant();
    const other = await newParticipant({ firstName: 'Other' });
    expect((await createPlan({}, fd({ participantId: pid, startDate: '2026-07-01', endDate: '2027-06-30', management: 'plan', budget_CB_DAILY_ACTIVITY: '18,000' }))).ok).toBe(true);
    await createGoal({}, fd({ participantId: pid, title: 'Prepare a simple meal', domain: 'daily_living', ...gas }));
    await createGoal({}, fd({ participantId: other, title: 'Other goal', domain: 'mobility', ...gas }));
    const goals = await admin<{ id: string; participantId: string }[]>`select id, participant_id from goals`;
    const mine = goals.find((g) => g.participantId === pid)!.id;
    const theirs = goals.find((g) => g.participantId === other)!.id;

    const url = await redirectUrl(
      saveSession({}, fd({ participantId: pid, sessionDate: '2026-08-12', durationMinutes: '50', mode: 'face_to_face', note: 'Kitchen task practice.', billable: 'on', supportItemCode: '15_056_0128_1_3', goalIds: [mine, theirs] })),
    );
    const sid = url.split('/')[3]!.split('?')[0]!;
    const [s] = await admin<{ amountCents: number; rateCents: number; status: string }[]>`select amount_cents, rate_cents, status from sessions where id = ${sid}`;
    expect(s).toEqual({ amountCents: 16166, rateCents: 19399, status: 'draft' });
    const links = await admin<{ goalId: string }[]>`select goal_id from session_goals where session_id = ${sid}`;
    expect(links.map((l) => l.goalId)).toEqual([mine]);

    const plans = await withTenant({ orgId: actingAs.user!.orgId, userId: actingAs.user!.userId }, (tx) =>
      listPlansTx(tx, { orgId: actingAs.user!.orgId, userId: actingAs.user!.userId }, pid),
    );
    expect(plans[0]?.budgets[0]).toMatchObject({ category: 'CB_DAILY_ACTIVITY', allocatedCents: 1_800_000, practiceSpentCents: 16166, practiceSessions: 1 });
  });

  it('rejects a rate above the price limit and applies remote loading', async () => {
    await actAs();
    const pid = await newParticipant({ remoteness: 'remote' });
    const over = await saveSession({}, fd({ participantId: pid, sessionDate: '2026-08-12', durationMinutes: '60', mode: 'face_to_face', billable: 'on', supportItemCode: '15_056_0128_1_3', rate: '300' }));
    expect(over.fieldErrors?.rate).toMatch(/price limit/);
    const ok = await redirectUrl(saveSession({}, fd({ participantId: pid, sessionDate: '2026-08-12', durationMinutes: '60', mode: 'face_to_face', billable: 'on', supportItemCode: '15_056_0128_1_3', rate: '271.59' })));
    expect(ok).toMatch(/saved=1/);
  });

  it('refuses to sign a note with blocking language, then signs, locks and accepts amendments', async () => {
    await actAs();
    const pid = await newParticipant();
    const base = { participantId: pid, sessionDate: '2026-08-12', durationMinutes: '60', mode: 'face_to_face' };
    const blocked = await saveSession({}, fd({ ...base, note: 'Ari is wheelchair-bound and engaged well with the transfer practice today.', intent: 'sign' }));
    expect(blocked.error).toMatch(/blocking language.*wheelchair-bound/);
    expect(await admin`select id from sessions`).toHaveLength(0);

    const url = await redirectUrl(saveSession({}, fd({ ...base, note: 'Ari uses a wheelchair and completed three supervised transfers.', intent: 'sign' })));
    expect(url).toMatch(/signed=1/);
    const sid = url.split('/')[3]!.split('?')[0]!;
    const edit = await saveSession({}, fd({ ...base, id: sid, note: 'Changed after signing' }));
    expect(edit.error).toMatch(/signed and locked/);

    expect((await amendSession({}, fd({ id: sid, reason: 'Clarify transfer assistance', body: 'Transfers required standby assistance only.' }))).ok).toBe(true);
    const [row] = await admin<{ note: string }[]>`select note from sessions where id = ${sid}`;
    expect(row?.note).toBe('Ari uses a wheelchair and completed three supervised transfers.');
  });

  it('only the treating clinician can sign or edit their draft', async () => {
    const org = await actAs();
    const pid = await newParticipant();
    const url = await redirectUrl(saveSession({}, fd({ participantId: pid, sessionDate: '2026-08-12', durationMinutes: '45', mode: 'telehealth', note: 'Draft note with enough content to sign.' })));
    const sid = url.split('/')[3]!.split('?')[0]!;
    const [colleague] = await admin<{ id: string }[]>`
      insert into app_users (org_id, email, full_name, password_hash, discipline) values (${org.orgId}, 'colleague@test.local', 'Colleague', 'x', 'psychology') returning id`;
    actingAs.user = { ...actingAs.user!, userId: colleague!.id };
    expect((await signSession({}, fd({ id: sid }))).error).toMatch(/treating clinician/);
    expect((await saveSession({}, fd({ id: sid, participantId: pid, sessionDate: '2026-08-12', durationMinutes: '45', mode: 'telehealth', note: 'x' }))).error).toMatch(/treating clinician/);
  });

  it('cannot attach a note to another practice’s participant', async () => {
    await actAs('Org A');
    const foreign = await newParticipant();
    await actAs('Org B');
    const res = await saveSession({}, fd({ participantId: foreign, sessionDate: '2026-08-12', durationMinutes: '45', mode: 'telehealth', note: 'Cross-tenant attempt' }));
    expect(res.fieldErrors?.participantId).toBe('Choose a participant.');
  });

  it('rejects future-dated notes and absurd durations', async () => {
    await actAs();
    const pid = await newParticipant();
    const res = await saveSession({}, fd({ participantId: pid, sessionDate: '2099-01-01', durationMinutes: '9999', mode: 'phone' }));
    expect(res.fieldErrors).toMatchObject({ sessionDate: expect.any(String), durationMinutes: expect.any(String) });
  });
});
