'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import type { SearchHit } from '@/components/shell/CommandPalette';
import { listParticipants } from './queries';

const STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'] as const;

const participantSchema = z.object({
  firstName: z.string({ error: 'Enter a first name.' }).trim().min(1, 'Enter a first name.').max(80),
  lastName: z.string({ error: 'Enter a last name.' }).trim().min(1, 'Enter a last name.').max(80),
  preferredName: z.string().trim().max(80).optional(),
  pronouns: z.string().trim().max(40).optional(),
  ndisNumber: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{9}$/, 'NDIS numbers are 9 digits.'))
    .optional(),
  dateOfBirth: isoDate
    .refine((d) => d <= new Date().toISOString().slice(0, 10) && d >= '1900-01-01', 'Enter a past date of birth.')
    .optional(),
  primaryDisability: z.string().trim().max(160).optional(),
  secondaryDisabilities: z.string().trim().max(400).optional(),
  communicationNeeds: z.string().trim().max(600).optional(),
  suburb: z.string().trim().max(80).optional(),
  state: z.enum(STATES).optional(),
  remoteness: z.enum(['national', 'remote', 'very_remote']).default('national'),
  phone: z.string().trim().max(40).optional(),
  email: z.email('Enter a valid email.').max(254).optional(),
  nominee: z.string().trim().max(160).optional(),
  primaryClinicianId: uuid.optional(),
  status: z.enum(['active', 'paused', 'discharged']).default('active'),
});

type ParticipantInput = z.infer<typeof participantSchema>;

function splitList(v: string | undefined): string[] {
  return (v ?? '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function columns(d: ParticipantInput) {
  return {
    firstName: d.firstName,
    lastName: d.lastName,
    preferredName: d.preferredName ?? null,
    pronouns: d.pronouns ?? null,
    ndisNumber: d.ndisNumber ?? null,
    dateOfBirth: d.dateOfBirth ?? null,
    primaryDisability: d.primaryDisability ?? null,
    secondaryDisabilities: splitList(d.secondaryDisabilities),
    communicationNeeds: d.communicationNeeds ?? null,
    suburb: d.suburb ?? null,
    state: d.state ?? null,
    remoteness: d.remoteness,
    phone: d.phone ?? null,
    email: d.email ?? null,
    nominee: d.nominee ?? null,
    primaryClinicianId: d.primaryClinicianId ?? null,
    status: d.status,
  };
}

export async function createParticipant(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = participantSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  let id: string;
  try {
    id = await withTenant(ctx, async (tx) => {
      const cols = { ...columns(parsed.data), primaryClinicianId: parsed.data.primaryClinicianId ?? user.userId, orgId: ctx.orgId, createdBy: user.userId };
      const [row] = await tx<{ id: string }[]>`insert into participants ${tx(cols)} returning id`;
      await tx`insert into care_team (org_id, participant_id, user_id, discipline, role_label)
        values (${ctx.orgId}, ${row!.id}, ${cols.primaryClinicianId}, (select discipline from app_users where id = ${cols.primaryClinicianId}), 'Primary clinician')
        on conflict do nothing`;
      return row!.id;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err), values: Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) };
  }
  redirect(`/app/participants/${id}?created=1`);
}

export async function updateParticipant(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return { ok: false, error: 'Unknown participant.' };
  const parsed = participantSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  try {
    const rows = await withTenant(ctx, (tx) => tx`update participants set ${tx(columns(parsed.data))} where id = ${id.data} and org_id = ${ctx.orgId} returning id`);
    if (rows.length === 0) return { ok: false, error: 'Participant not found.' };
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  redirect(`/app/participants/${id.data}?saved=1`);
}

/** Command palette search: participants by name or NDIS number. */
export async function searchParticipants(q: string): Promise<SearchHit[]> {
  const user = await requireSession();
  const term = String(q ?? '').slice(0, 80);
  if (term.trim().length < 2) return [];
  const rows = await listParticipants(tenantOf(user), { q: term, status: 'all' });
  return rows.slice(0, 8).map((p) => ({
    id: p.id,
    title: `${p.preferredName ?? p.firstName} ${p.lastName}`,
    subtitle: [p.ndisNumber ? `NDIS ${p.ndisNumber}` : null, p.primaryDisability, p.status !== 'active' ? p.status : null].filter(Boolean).join(' · '),
    href: `/app/participants/${p.id}`,
  }));
}
