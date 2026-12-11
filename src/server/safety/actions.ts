'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { CARE_DISCIPLINES, CONSENT_KINDS, REPORTABLE_NOTIFY_HOURS, RISK_KINDS } from '@/domain/ndis';

const enumOf = <T extends Record<string, string>>(o: T) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]);

const consentSchema = z
  .object({
    participantId: uuid,
    kind: enumOf(CONSENT_KINDS),
    method: z.enum(['written', 'verbal', 'digital']),
    grantedOn: isoDate,
    expiresOn: isoDate.optional(),
    notes: z.string().trim().max(600).optional(),
  })
  .refine((d) => !d.expiresOn || d.expiresOn > d.grantedOn, { path: ['expiresOn'], message: 'Expiry must be after the date granted.' });

export async function recordConsent(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = consentSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  try {
    await withTenant(ctx, (tx) => tx`
      insert into consents (org_id, participant_id, kind, method, granted_on, expires_on, notes, recorded_by)
      values (${ctx.orgId}, ${d.participantId}, ${d.kind}, ${d.method}, ${d.grantedOn}, ${d.expiresOn ?? null}, ${d.notes ?? null}, ${user.userId})`);
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  return { ok: true, message: `${CONSENT_KINDS[d.kind]} consent recorded.` };
}

export async function revokeConsent(form: FormData): Promise<void> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const p = z.object({ participantId: uuid, consentId: uuid }).safeParse(formObject(form));
  if (!p.success) return;
  await withTenant(ctx, (tx) => tx`update consents set revoked_at = now() where id = ${p.data.consentId} and org_id = ${ctx.orgId} and revoked_at is null`);
  revalidatePath(`/app/participants/${p.data.participantId}`, 'layout');
}

const riskSchema = z.object({
  participantId: uuid,
  kind: enumOf(RISK_KINDS),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string({ error: 'Summarise the risk.' }).trim().min(3, 'Summarise the risk.').max(160),
  detail: z.string().trim().max(2000).optional(),
  reportable: z.literal('on').optional(),
});

export async function raiseRisk(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = riskSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  const reportable = d.kind === 'reportable_incident' || d.reportable === 'on';
  try {
    await withTenant(ctx, (tx) => tx`
      insert into risk_flags (org_id, participant_id, kind, severity, title, detail, source, reportable, notify_by, raised_by)
      values (${ctx.orgId}, ${d.participantId}, ${d.kind}, ${d.severity}, ${d.title}, ${d.detail ?? null}, 'manual', ${reportable},
              ${reportable ? new Date(Date.now() + REPORTABLE_NOTIFY_HOURS * 3600_000) : null}, ${user.userId})`);
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  revalidatePath('/app');
  return { ok: true, message: reportable ? `Risk raised. NDIS Commission notification due within ${REPORTABLE_NOTIFY_HOURS} hours.` : 'Risk raised.' };
}

const resolveSchema = z.object({
  participantId: uuid,
  riskId: uuid,
  status: z.enum(['monitoring', 'resolved']),
  resolutionNote: z.string().trim().max(1000).optional(),
});

export async function updateRisk(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = resolveSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  if (d.status === 'resolved' && (!d.resolutionNote || d.resolutionNote.length < 5)) {
    return { ok: false, fieldErrors: { resolutionNote: 'Record how the risk was resolved.' } };
  }
  try {
    const [flag] = await withTenant(ctx, (tx) => tx<{ reportable: boolean }[]>`select reportable from risk_flags where id = ${d.riskId}`);
    if (!flag) return { ok: false, error: 'Risk not found.' };
    if (flag.reportable && d.status === 'resolved' && user.role !== 'admin') {
      return { ok: false, error: 'Only a practice admin can resolve a reportable incident (confirm the Commission notification first).' };
    }
    await withTenant(ctx, (tx) => tx`
      update risk_flags set status = ${d.status},
        resolved_at = ${d.status === 'resolved' ? new Date() : null},
        resolved_by = ${d.status === 'resolved' ? user.userId : null},
        resolution_note = coalesce(${d.resolutionNote ?? null}, resolution_note)
      where id = ${d.riskId} and org_id = ${ctx.orgId}`);
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  revalidatePath('/app');
  return { ok: true, message: d.status === 'resolved' ? 'Risk resolved.' : 'Risk moved to monitoring.' };
}

const careSchema = z
  .object({
    participantId: uuid,
    userId: uuid.optional(),
    externalName: z.string().trim().max(120).optional(),
    externalOrg: z.string().trim().max(160).optional(),
    externalEmail: z.email().optional(),
    discipline: enumOf(CARE_DISCIPLINES),
    roleLabel: z.string().trim().min(2).max(80).default('Treating clinician'),
  })
  .refine((d) => d.userId || d.externalName, { path: ['externalName'], message: 'Choose a colleague or enter an external name.' });

export async function addCareTeamMember(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = careSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  try {
    await withTenant(ctx, (tx) => tx`
      insert into care_team (org_id, participant_id, user_id, external_name, external_org, external_email, discipline, role_label)
      values (${ctx.orgId}, ${d.participantId}, ${d.userId ?? null}, ${d.userId ? null : (d.externalName ?? null)},
              ${d.userId ? null : (d.externalOrg ?? null)}, ${d.userId ? null : (d.externalEmail ?? null)}, ${d.discipline}, ${d.roleLabel})`);
  } catch (err) {
    const msg = friendlyDbError(err);
    return { ok: false, error: /duplicate|unique/i.test(String(err)) ? 'That colleague is already on the care team.' : msg };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  return { ok: true, message: 'Care team updated.' };
}
