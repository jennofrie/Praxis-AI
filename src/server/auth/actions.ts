'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { fieldErrors } from '@/lib/zod-errors';
import { attemptLogin, registerOrganisation } from './login';
import { destroySessionToken, SESSION_COOKIE } from './session';

export interface AuthFormState {
  error?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
}

async function requestMeta(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  // X-Forwarded-For is client-controlled unless a trusted proxy sets it. Only use it when PRAXIS_TRUST_PROXY=1.
  const ip = process.env.PRAXIS_TRUST_PROXY === '1' ? (h.get('x-forwarded-for')?.split(',').at(-1) ?? h.get('x-real-ip') ?? '').trim() : '';
  return { ip, userAgent: h.get('user-agent') ?? '' };
}

async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

/** Only same-site relative paths, so `next` cannot become an open redirect. */
function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === 'string' ? value : '';
  return v.startsWith('/app') && !v.startsWith('//') ? v : '/app';
}

const loginSchema = z.object({
  email: z.email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(200),
});

export async function signIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({ email: form.get('email'), password: form.get('password') });
  const values = { email: String(form.get('email') ?? '') };
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }
  const result = await attemptLogin(parsed.data.email, parsed.data.password, await requestMeta());
  if (!result.ok) {
    return {
      error:
        result.reason === 'locked'
          ? 'Too many unsuccessful attempts. For your security, sign-in is paused for 15 minutes.'
          : 'That email and password combination is not recognised.',
      values,
    };
  }
  await setSessionCookie(result.token, result.expiresAt);
  redirect(safeNext(form.get('next')));
}

const DISCIPLINES = ['occupational_therapy', 'psychology', 'physiotherapy', 'speech_pathology', 'other'] as const;

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.email('Enter a valid email address.').max(254),
  password: z
    .string()
    .min(12, 'Use at least 12 characters.')
    .max(200)
    .refine((p) => /[a-zA-Z]/.test(p) && /[^a-zA-Z]/.test(p), 'Mix letters with numbers or symbols.'),
  discipline: z.enum(DISCIPLINES, { message: 'Choose your discipline.' }),
  orgName: z.string().trim().min(2, 'Enter your practice name.').max(160),
});

export async function signUp(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const raw = {
    fullName: form.get('fullName'),
    email: form.get('email'),
    password: form.get('password'),
    discipline: form.get('discipline'),
    orgName: form.get('orgName'),
  };
  const values = {
    fullName: String(raw.fullName ?? ''),
    email: String(raw.email ?? ''),
    discipline: String(raw.discipline ?? ''),
    orgName: String(raw.orgName ?? ''),
  };
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }
  const result = await registerOrganisation(parsed.data, await requestMeta());
  if (!result.ok) {
    return { fieldErrors: { email: 'An account with this email already exists. Sign in instead.' }, values };
  }
  await setSessionCookie(result.token, result.expiresAt);
  redirect('/app?welcome=1');
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await destroySessionToken(token);
  store.delete(SESSION_COOKIE);
  redirect('/login?signedOut=1');
}
