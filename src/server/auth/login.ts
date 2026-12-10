import 'server-only';
import { db } from '@/server/db/client';
import { getDummyHash, hashPassword, verifyPassword } from './password';
import { createSessionForUser } from './session';
import type { Discipline } from './types';

export const LOCKOUT_FAILURES = 5;
/** Per-account cap across all IPs, so rotating addresses cannot buy unlimited guesses. */
export const ACCOUNT_LOCKOUT_FAILURES = 20;
export const LOCKOUT_WINDOW = '15 minutes';

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; reason: 'invalid' | 'locked' };

interface LoginUserRow {
  id: string;
  orgId: string;
  passwordHash: string;
  isActive: boolean;
}

/**
 * Verifies credentials with throttling and constant-time behaviour. Unknown
 * emails still run a full scrypt verify, so response time does not reveal
 * whether an account exists.
 */
export async function attemptLogin(email: string, password: string, meta: { ip: string; userAgent: string }): Promise<LoginResult> {
  const sql = db();
  const normalised = email.trim().toLowerCase();
  const [{ failures } = { failures: 0 }] = await sql<{ failures: number }[]>`
    select auth_recent_failures(${normalised}, ${meta.ip}, ${LOCKOUT_WINDOW}::interval) as failures`;
  const [{ accountFailures } = { accountFailures: 0 }] = await sql<{ accountFailures: number }[]>`
    select auth_recent_account_failures(${normalised}, ${LOCKOUT_WINDOW}::interval) as account_failures`;
  if (failures >= LOCKOUT_FAILURES || accountFailures >= ACCOUNT_LOCKOUT_FAILURES) return { ok: false, reason: 'locked' };

  const [user] = await sql<LoginUserRow[]>`select * from auth_user_for_login(${normalised})`;
  const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  const ok = Boolean(user && user.isActive && valid);
  await sql`select auth_record_attempt(${normalised}, ${meta.ip}, ${ok})`;
  if (!ok || !user) {
    return { ok: false, reason: failures + 1 >= LOCKOUT_FAILURES ? 'locked' : 'invalid' };
  }
  const session = await createSessionForUser(user.id, meta);
  return { ok: true, ...session };
}

export type SignupResult = { ok: true; token: string; expiresAt: Date } | { ok: false; reason: 'email_taken' };

export async function registerOrganisation(
  input: { orgName: string; email: string; fullName: string; password: string; discipline: Discipline },
  meta: { ip: string; userAgent: string },
): Promise<SignupResult> {
  const hash = await hashPassword(input.password);
  try {
    const [row] = await db()<{ userId: string; orgId: string }[]>`
      select * from auth_signup(${input.orgName.trim()}, ${input.email.trim().toLowerCase()}, ${input.fullName.trim()}, ${hash}, ${input.discipline})`;
    if (!row) throw new Error('signup returned no row');
    const session = await createSessionForUser(row.userId, meta);
    return { ok: true, ...session };
  } catch (err) {
    if (err instanceof Error && /already registered|unique/i.test(err.message)) return { ok: false, reason: 'email_taken' };
    throw err;
  }
}
