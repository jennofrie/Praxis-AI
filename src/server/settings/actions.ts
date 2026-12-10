'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin, requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { db } from '@/server/db/client';
import { hashPassword, verifyPassword } from '@/server/auth/password';
import { cookies } from 'next/headers';
import { hashToken, SESSION_COOKIE } from '@/server/auth/session';
import { formObject, friendlyDbError, invalid, uuid, type FormState } from '@/server/forms';
import { parseMoneyToCents } from '@/domain/pricing';

const DISCIPLINES = ['occupational_therapy', 'psychology', 'physiotherapy', 'speech_pathology', 'other'] as const;

const profileSchema = z.object({
  fullName: z.string({ error: 'Enter your name.' }).trim().min(2).max(120),
  discipline: z.enum(DISCIPLINES),
  ahpraNumber: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}\d{10}$/, 'AHPRA numbers look like OCC0001234567.')
    .optional(),
});

export async function updateProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = profileSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  await withTenant(ctx, (tx) => tx`
    update app_users set full_name = ${parsed.data.fullName}, discipline = ${parsed.data.discipline}, ahpra_number = ${parsed.data.ahpraNumber ?? null}
    where id = ${user.userId}`);
  revalidatePath('/app', 'layout');
  return { ok: true, message: 'Profile saved.' };
}

const passwordSchema = z
  .object({
    current: z.string({ error: 'Enter your current password.' }).min(1),
    next: z
      .string({ error: 'Enter a new password.' })
      .min(12, 'Use at least 12 characters.')
      .max(200)
      .refine((p) => /[a-zA-Z]/.test(p) && /[^a-zA-Z]/.test(p), 'Mix letters with numbers or symbols.'),
    confirm: z.string({ error: 'Confirm the new password.' }),
  })
  .refine((d) => d.next === d.confirm, { path: ['confirm'], message: 'The passwords do not match.' });

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const parsed = passwordSchema.safeParse(formObject(form));
  if (!parsed.success) return { ...invalid(parsed.error, form), values: {} };
  // Throttled like sign-in, so a borrowed session cannot brute-force the current password.
  const [{ failures } = { failures: 0 }] = await db()<{ failures: number }[]>`select auth_recent_failures(${user.email}, 'password-change', '15 minutes'::interval) as failures`;
  if (failures >= 5) return { ok: false, error: 'Too many incorrect attempts. Try again in 15 minutes.' };
  const [row] = await db()<{ passwordHash: string }[]>`select password_hash from auth_user_for_login(${user.email})`;
  const ok = Boolean(row && (await verifyPassword(parsed.data.current, row.passwordHash)));
  await db()`select auth_record_attempt(${user.email}, 'password-change', ${ok})`;
  if (!ok) return { ok: false, fieldErrors: { current: 'That is not your current password.' } };
  const hash = await hashPassword(parsed.data.next);
  const keep = hashToken((await cookies()).get(SESSION_COOKIE)?.value ?? '');
  const revoked = await withTenant(tenantOf(user), async (tx) => {
    await tx`update app_users set password_hash = ${hash} where id = ${user.userId}`;
    const [r] = await tx<{ n: number }[]>`select auth_revoke_other_sessions(${user.userId}, ${keep}) as n`;
    return r?.n ?? 0;
  });
  return { ok: true, message: revoked ? `Password changed. ${revoked} other session${revoked > 1 ? 's were' : ' was'} signed out.` : 'Password changed.' };
}

const practiceSchema = z.object({
  name: z.string({ error: 'Enter the practice name.' }).trim().min(2).max(160),
  abn: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{11}$/, 'An ABN has 11 digits.'))
    .optional(),
  state: z.enum(['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']),
  noteDueHours: z.coerce.number().int().min(1).max(168),
  noteOverdueHours: z.coerce.number().int().min(1).max(336),
  measureReviewDays: z.coerce.number().int().min(14).max(365),
  planEndingDays: z.coerce.number().int().min(7).max(180),
  consentExpiringDays: z.coerce.number().int().min(7).max(120),
}).refine((d) => d.noteOverdueHours > d.noteDueHours, { path: ['noteOverdueHours'], message: 'Overdue must be later than due.' });

export async function updatePractice(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const ctx = tenantOf(user);
  const parsed = practiceSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  await withTenant(ctx, async (tx) => {
    await tx`update organisations set name = ${d.name}, abn = ${d.abn ?? null}, state = ${d.state} where id = ${ctx.orgId}`;
    await tx`update org_settings set note_due_hours = ${d.noteDueHours}, note_overdue_hours = ${d.noteOverdueHours},
      measure_review_days = ${d.measureReviewDays}, plan_ending_days = ${d.planEndingDays}, consent_expiring_days = ${d.consentExpiringDays}, updated_at = now()
      where org_id = ${ctx.orgId}`;
  });
  revalidatePath('/app', 'layout');
  return { ok: true, message: 'Practice settings saved.' };
}

const itemSchema = z.object({
  id: uuid,
  national: z.string(),
  remote: z.string(),
  veryRemote: z.string(),
  active: z.literal('on').optional(),
});

export async function updateSupportItem(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const ctx = tenantOf(user);
  const parsed = itemSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const [n, r, v] = [parsed.data.national, parsed.data.remote, parsed.data.veryRemote].map(parseMoneyToCents);
  if (!n || !r || !v) return { ok: false, error: 'Enter price limits like 193.99.' };
  if (r < n || v < r) return { ok: false, error: 'Remote limits should be at least the national limit, and very remote at least remote.' };
  await withTenant(ctx, (tx) => tx`
    update support_items set price_limit_national_cents = ${n}, price_limit_remote_cents = ${r}, price_limit_very_remote_cents = ${v},
      active = ${parsed.data.active === 'on'}, source_note = ${`Edited by ${user.fullName} on ${new Date().toISOString().slice(0, 10)}.`}
    where id = ${parsed.data.id} and org_id = ${ctx.orgId}`);
  revalidatePath('/app/settings');
  return { ok: true, message: 'Price limits updated.' };
}

const colleagueSchema = z.object({
  fullName: z.string({ error: 'Enter their name.' }).trim().min(2).max(120),
  email: z.email('Enter a valid email.').max(254),
  discipline: z.enum(DISCIPLINES),
  role: z.enum(['clinician', 'admin']),
  password: z.string({ error: 'Set a temporary password.' }).min(12, 'At least 12 characters.').max(200),
});

export async function addColleague(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  const ctx = tenantOf(user);
  const parsed = colleagueSchema.safeParse(formObject(form));
  if (!parsed.success) return { ...invalid(parsed.error, form), values: { ...invalid(parsed.error, form).values, password: '' } };
  const d = parsed.data;
  const hash = await hashPassword(d.password);
  try {
    await withTenant(ctx, (tx) => tx`
      insert into app_users (org_id, email, full_name, password_hash, role, discipline)
      values (${ctx.orgId}, ${d.email.toLowerCase()}, ${d.fullName}, ${hash}, ${d.role}, ${d.discipline})`);
  } catch (err) {
    return { ok: false, error: /unique|duplicate/i.test(String(err)) ? 'That email already has a Praxis account.' : friendlyDbError(err) };
  }
  revalidatePath('/app/settings');
  return { ok: true, message: `${d.fullName} can now sign in. Share the temporary password securely and ask them to change it.` };
}

export async function setUserActive(form: FormData): Promise<void> {
  const user = await requireAdmin();
  const ctx = tenantOf(user);
  const p = z.object({ userId: uuid, active: z.enum(['true', 'false']) }).safeParse(formObject(form));
  if (!p.success || p.data.userId === user.userId) return;
  await withTenant(ctx, (tx) => tx`update app_users set is_active = ${p.data.active === 'true'} where id = ${p.data.userId} and org_id = ${ctx.orgId}`);
  revalidatePath('/app/settings');
}
