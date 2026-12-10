import { vi } from 'vitest';
import type { SessionUser } from '@/server/auth/types';

/** The user that mocked requireSession() returns. Tests set this before calling an action. */
export const actingAs: { user: SessionUser | null } = { user: null };

export class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

// Module-level mocks: importing this file installs them for the importing test file.
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
  notFound: () => {
    throw new RedirectSignal('404');
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/server/auth/session', async (orig) => {
  const real = await orig<typeof import('@/server/auth/session')>();
  return {
    ...real,
    requireSession: async () => {
      if (!actingAs.user) throw new Error('no acting user');
      return actingAs.user;
    },
    requireAdmin: async () => {
      if (!actingAs.user || actingAs.user.role !== 'admin') throw new Error('not admin');
      return actingAs.user;
    },
    getSession: async () => actingAs.user,
  };
});

/** Kept so test files read clearly; the mocks above are already installed on import. */
export function installActionMocks(): void {}

export function fd(fields: Record<string, string | string[] | undefined>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    for (const item of Array.isArray(v) ? v : [v]) f.append(k, item);
  }
  return f;
}

/** Runs an action that is expected to redirect; returns the redirect URL. */
export async function expectRedirect(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof RedirectSignal) return e.url;
    throw e;
  }
  throw new Error('expected a redirect');
}
