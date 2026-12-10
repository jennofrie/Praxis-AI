import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';
import type { Discipline, Role, SessionUser } from './types';

export const SESSION_COOKIE = 'praxis_session';
/** Sessions slide: each request pushes expiry out to at least this far ahead. */
export const SESSION_IDLE_HOURS = 12;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSessionForUser(
  userId: string,
  meta: { ip: string; userAgent: string },
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_IDLE_HOURS * 3600_000);
  await db()`select auth_create_session(${userId}, ${hashToken(token)}, ${expiresAt}, ${meta.ip}, ${meta.userAgent})`;
  return { token, expiresAt };
}

interface ResolvedRow {
  userId: string;
  orgId: string;
  email: string;
  fullName: string;
  role: Role;
  discipline: Discipline;
  orgName: string;
}

/** Resolves an opaque token to its user, or null if missing, expired or deactivated. */
export async function resolveSessionToken(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const rows = await db()<ResolvedRow[]>`
    select * from auth_resolve_session(${hashToken(token)}, ${`${SESSION_IDLE_HOURS} hours`}::interval)`;
  const row = rows[0];
  if (!row) return null;
  return {
    userId: row.userId,
    orgId: row.orgId,
    orgName: row.orgName,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    discipline: row.discipline,
  };
}

export async function destroySessionToken(token: string): Promise<void> {
  await db()`select auth_delete_session(${hashToken(token)})`;
}

/** The current request's user, resolved once per request. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  return resolveSessionToken(store.get(SESSION_COOKIE)?.value);
});

/** Server-side gate for every protected page and action. Redirects to /login if signed out. */
export async function requireSession(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect('/login');
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireSession();
  if (user.role !== 'admin') redirect('/app?error=forbidden');
  return user;
}

export function tenantOf(user: SessionUser): TenantContext {
  return { orgId: user.orgId, userId: user.userId };
}
