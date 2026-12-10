import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { attemptLogin, LOCKOUT_FAILURES, registerOrganisation } from '@/server/auth/login';
import { destroySessionToken, resolveSessionToken } from '@/server/auth/session';
import { closeDb } from '@/server/db/client';
import { admin, resetData } from './helpers';

const meta = { ip: '203.0.113.7', userAgent: 'vitest' };
const signup = {
  orgName: 'Harbour Therapy',
  email: 'Lead@Harbour.test',
  fullName: 'Dana Lead',
  password: 'a-very-good-passphrase-1',
  discipline: 'psychology' as const,
};

describe('authentication', () => {
  beforeEach(resetData);
  afterAll(async () => {
    await closeDb();
    await admin.end();
  });

  it('signup creates an organisation, an admin user and a working session', async () => {
    const res = await registerOrganisation(signup, meta);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const user = await resolveSessionToken(res.token);
    expect(user).toMatchObject({ email: 'lead@harbour.test', role: 'admin', discipline: 'psychology', orgName: 'Harbour Therapy' });
  });

  it('stores only a hash of the session token', async () => {
    const res = await registerOrganisation(signup, meta);
    if (!res.ok) throw new Error('signup failed');
    const rows = await admin<{ tokenHash: string }[]>`select token_hash from user_sessions`;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).not.toContain(res.token);
    expect(rows[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects a duplicate email regardless of case', async () => {
    await registerOrganisation(signup, meta);
    const again = await registerOrganisation({ ...signup, email: 'lead@HARBOUR.test' }, meta);
    expect(again).toEqual({ ok: false, reason: 'email_taken' });
  });

  it('logs in with the right password and refuses the wrong one', async () => {
    await registerOrganisation(signup, meta);
    expect((await attemptLogin('lead@harbour.test', 'wrong-password-123', meta)).ok).toBe(false);
    const good = await attemptLogin(' LEAD@harbour.test ', signup.password, meta);
    expect(good.ok).toBe(true);
  });

  it(`locks the account after ${LOCKOUT_FAILURES} failures, even for the correct password`, async () => {
    await registerOrganisation(signup, meta);
    const results = [];
    for (let i = 0; i < LOCKOUT_FAILURES; i++) results.push(await attemptLogin(signup.email, 'nope-nope-nope-1', meta));
    expect(results.at(-1)).toEqual({ ok: false, reason: 'locked' });
    expect(await attemptLogin(signup.email, signup.password, meta)).toEqual({ ok: false, reason: 'locked' });
    // A different IP is throttled separately.
    expect((await attemptLogin(signup.email, signup.password, { ...meta, ip: '198.51.100.2' })).ok).toBe(true);
  });

  it('returns the same answer for an unknown email as for a wrong password', async () => {
    expect(await attemptLogin('nobody@nowhere.test', 'whatever-123456', meta)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('refuses a deactivated user', async () => {
    await registerOrganisation(signup, meta);
    await admin`update app_users set is_active = false`;
    expect((await attemptLogin(signup.email, signup.password, meta)).ok).toBe(false);
  });

  it('expired, destroyed or garbage tokens resolve to null', async () => {
    const res = await registerOrganisation(signup, meta);
    if (!res.ok) throw new Error('signup failed');
    expect(await resolveSessionToken('short')).toBeNull();
    expect(await resolveSessionToken('x'.repeat(43))).toBeNull();
    await admin`update user_sessions set expires_at = now() - interval '1 minute'`;
    expect(await resolveSessionToken(res.token)).toBeNull();
    await admin`update user_sessions set expires_at = now() + interval '1 hour'`;
    expect(await resolveSessionToken(res.token)).not.toBeNull();
    await destroySessionToken(res.token);
    expect(await resolveSessionToken(res.token)).toBeNull();
  });
});
