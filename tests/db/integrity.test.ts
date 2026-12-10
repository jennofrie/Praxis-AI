import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import { closeDb } from '@/server/db/client';
import { admin, createOrg, createParticipant, resetData } from './helpers';

async function draftSession(ctx: TenantContext, participantId: string): Promise<string> {
  const [row] = await withTenant(ctx, (tx) => tx<{ id: string }[]>`
    insert into sessions (org_id, participant_id, clinician_id, session_date, duration_minutes, note)
    values (${ctx.orgId}, ${participantId}, ${ctx.userId}, current_date, 60, 'Original note') returning id`);
  return row!.id;
}

async function sign(ctx: TenantContext, id: string): Promise<void> {
  await withTenant(ctx, (tx) => tx`update sessions set status = 'signed', signed_at = now(), signed_by = ${ctx.userId} where id = ${id}`);
}

describe('clinical record integrity', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('allows editing a draft note', async () => {
    const a = await createOrg();
    const id = await draftSession(a, await createParticipant(a));
    await withTenant(a, (tx) => tx`update sessions set note = 'Edited' where id = ${id}`);
    const [row] = await admin<{ note: string }[]>`select note from sessions where id = ${id}`;
    expect(row?.note).toBe('Edited');
  });

  it('locks a signed note against edits and deletion', async () => {
    const a = await createOrg();
    const id = await draftSession(a, await createParticipant(a));
    await sign(a, id);
    await expect(withTenant(a, (tx) => tx`update sessions set note = 'Tampered' where id = ${id}`)).rejects.toThrow(/locked/);
    await expect(withTenant(a, (tx) => tx`delete from sessions where id = ${id}`)).rejects.toThrow(/cannot be deleted/);
  });

  it('requires signed_by and signed_at together with status', async () => {
    const a = await createOrg();
    const id = await draftSession(a, await createParticipant(a));
    await expect(withTenant(a, (tx) => tx`update sessions set status = 'signed' where id = ${id}`)).rejects.toThrow();
  });

  it('accepts amendments to a signed note without altering the original', async () => {
    const a = await createOrg();
    const id = await draftSession(a, await createParticipant(a));
    await sign(a, id);
    await withTenant(a, (tx) => tx`insert into session_amendments (org_id, session_id, author_id, reason, body)
      values (${a.orgId}, ${id}, ${a.userId}, 'Clarify home exercise dosage', '3 sets of 10, daily')`);
    const [row] = await admin<{ note: string }[]>`select note from sessions where id = ${id}`;
    expect(row?.note).toBe('Original note');
  });

  it('only allows a measure to be voided once, with a reason, and never rescored', async () => {
    const a = await createOrg();
    const p = await createParticipant(a);
    const [m] = await withTenant(a, (tx) => tx<{ id: string }[]>`
      insert into measure_administrations (org_id, participant_id, instrument, administered_on, administered_by, responses, total, band, band_level)
      values (${a.orgId}, ${p}, 'phq9', current_date, ${a.userId}, '[1,1,1,1,1,1,1,1,0]', 8, 'Mild', 1) returning id`);
    await expect(withTenant(a, (tx) => tx`update measure_administrations set total = 2 where id = ${m!.id}`)).rejects.toThrow(/cannot be edited/);
    await expect(withTenant(a, (tx) => tx`update measure_administrations set voided_at = now(), voided_reason = 'no' where id = ${m!.id}`)).rejects.toThrow(/reason/);
    await withTenant(a, (tx) => tx`update measure_administrations set voided_at = now(), voided_reason = 'Entered against wrong participant' where id = ${m!.id}`);
    await expect(withTenant(a, (tx) => tx`update measure_administrations set voided_reason = 'Changed my mind again' where id = ${m!.id}`)).rejects.toThrow(/already voided/);
  });

  it('locks signed reports', async () => {
    const a = await createOrg();
    const p = await createParticipant(a);
    const [r] = await withTenant(a, (tx) => tx<{ id: string }[]>`
      insert into reports (org_id, participant_id, author_id, report_type, title, period_start, period_end, status, signed_at, signed_by)
      values (${a.orgId}, ${p}, ${a.userId}, 'progress', 'Progress', current_date - 30, current_date, 'signed', now(), ${a.userId}) returning id`);
    await expect(withTenant(a, (tx) => tx`update reports set title = 'x' where id = ${r!.id}`)).rejects.toThrow(/locked/);
    await expect(withTenant(a, (tx) => tx`delete from reports where id = ${r!.id}`)).rejects.toThrow(/cannot be deleted/);
  });
});
