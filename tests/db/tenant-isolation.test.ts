import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { withTenant } from '@/server/db/tenant';
import { closeDb } from '@/server/db/client';
import { admin, createOrg, createParticipant, resetData } from './helpers';

describe('tenant isolation (row-level security)', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('a tenant sees only its own participants even without a WHERE clause', async () => {
    const a = await createOrg('Org A');
    const b = await createOrg('Org B');
    await createParticipant(a, 'Ava', 'Alpha');
    await createParticipant(b, 'Ben', 'Bravo');

    const rows = await withTenant(a, (tx) => tx<{ firstName: string }[]>`select first_name from participants`);
    expect(rows.map((r) => r.firstName)).toEqual(['Ava']);
  });

  it('cannot read another tenant row by guessing its id', async () => {
    const a = await createOrg('Org A');
    const b = await createOrg('Org B');
    const bId = await createParticipant(b);
    const rows = await withTenant(a, (tx) => tx`select id from participants where id = ${bId}`);
    expect(rows).toHaveLength(0);
  });

  it('rejects writing a row stamped with another tenant org_id', async () => {
    const a = await createOrg('Org A');
    const b = await createOrg('Org B');
    await expect(
      withTenant(a, (tx) => tx`insert into participants (org_id, first_name, last_name) values (${b.orgId}, 'X', 'Y')`),
    ).rejects.toThrow(/row-level security/);
  });

  it('cannot update or delete another tenant row', async () => {
    const a = await createOrg('Org A');
    const b = await createOrg('Org B');
    const bId = await createParticipant(b);
    const updated = await withTenant(a, (tx) => tx`update participants set first_name = 'Hacked' where id = ${bId} returning id`);
    const deleted = await withTenant(a, (tx) => tx`delete from participants where id = ${bId} returning id`);
    expect(updated).toHaveLength(0);
    expect(deleted).toHaveLength(0);
    const [row] = await admin<{ firstName: string }[]>`select first_name from participants where id = ${bId}`;
    expect(row?.firstName).toBe('Alex');
  });

  it('sees nothing at all outside a tenant transaction', async () => {
    const a = await createOrg('Org A');
    await createParticipant(a);
    const { db } = await import('@/server/db/client');
    const rows = await db()`select id from participants`;
    expect(rows).toHaveLength(0);
  });

  it('cannot read authentication tables directly', async () => {
    const a = await createOrg('Org A');
    await expect(withTenant(a, (tx) => tx`select * from user_sessions`)).rejects.toThrow(/permission denied/);
    await expect(withTenant(a, (tx) => tx`select * from login_attempts`)).rejects.toThrow(/permission denied/);
  });

  it('cannot delete or rewrite the audit log', async () => {
    const a = await createOrg('Org A');
    await createParticipant(a);
    await expect(withTenant(a, (tx) => tx`delete from audit_log`)).rejects.toThrow(/permission denied/);
    await expect(withTenant(a, (tx) => tx`update audit_log set summary = 'x'`)).rejects.toThrow(/permission denied/);
  });

  it('records an audit row for clinical writes, attributed to the actor', async () => {
    const a = await createOrg('Org A');
    await withTenant(a, (tx) => tx`insert into participants (org_id, first_name, last_name) values (${a.orgId}, 'Cat', 'Charlie')`);
    const rows = await withTenant(a, (tx) =>
      tx<{ action: string; actorId: string }[]>`select action, actor_id from audit_log where entity = 'participants'`,
    );
    expect(rows).toEqual([{ action: 'create', actorId: a.userId }]);
  });

  it('copies the support item catalogue into a new organisation', async () => {
    const a = await createOrg('Org A');
    const rows = await withTenant(a, (tx) => tx`select code from support_items`);
    expect(rows.length).toBeGreaterThanOrEqual(5);
  });
});
