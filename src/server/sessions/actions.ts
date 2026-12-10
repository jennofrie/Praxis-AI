'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import type { Tx } from '@/server/db/client';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { computeBillingLine, formatMoney, parseMoneyToCents, priceLimitFor, type Remoteness } from '@/domain/pricing';
import { lintClinicalText } from '@/domain/compliance/language';
import { SESSION_MODES } from '@/domain/ndis';

const sessionSchema = z.object({
  id: uuid.optional(),
  participantId: uuid,
  sessionDate: isoDate.refine((d) => d <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), 'Session notes are written for sessions that have happened.'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM.').optional(),
  durationMinutes: z.coerce.number().int('Whole minutes only.').min(5, 'At least 5 minutes.').max(600, 'At most 10 hours.'),
  mode: z.enum(Object.keys(SESSION_MODES) as [keyof typeof SESSION_MODES, ...(keyof typeof SESSION_MODES)[]]),
  location: z.string().trim().max(160).optional(),
  note: z.string().max(20000).default(''),
  soapS: z.string().max(8000).optional(),
  soapO: z.string().max(8000).optional(),
  soapA: z.string().max(8000).optional(),
  soapP: z.string().max(8000).optional(),
  aiStructured: z.literal('1').optional(),
  billable: z.literal('on').optional(),
  supportItemCode: z.string().max(40).optional(),
  rate: z.string().optional(),
  goalIds: z.union([uuid, z.array(uuid)]).optional(),
  intent: z.enum(['draft', 'sign']).default('draft'),
});

type SessionInput = z.infer<typeof sessionSchema>;

interface Billing {
  supportItemCode: string | null;
  rateCents: number | null;
  amountCents: number | null;
  billable: boolean;
}

async function resolveBilling(tx: Tx, ctx: TenantContext, d: SessionInput): Promise<{ billing: Billing } | { fieldErrors: Record<string, string> }> {
  const billable = d.billable === 'on';
  if (!billable) return { billing: { supportItemCode: null, rateCents: null, amountCents: null, billable: false } };
  if (!d.supportItemCode) return { fieldErrors: { supportItemCode: 'Choose a support item for a billable session.' } };
  const [item] = await tx<{ priceLimitNationalCents: number; priceLimitRemoteCents: number; priceLimitVeryRemoteCents: number; code: string; unit: string }[]>`
    select code, unit, price_limit_national_cents, price_limit_remote_cents, price_limit_very_remote_cents
    from support_items where org_id = ${ctx.orgId} and code = ${d.supportItemCode} and active`;
  if (!item) return { fieldErrors: { supportItemCode: 'That support item is not in your active catalogue.' } };
  const [p] = await tx<{ remoteness: Remoteness }[]>`select remoteness from participants where id = ${d.participantId}`;
  const limit = priceLimitFor(item, p?.remoteness ?? 'national');
  const rateCents = d.rate ? parseMoneyToCents(d.rate) : limit;
  if (rateCents === null || rateCents <= 0) return { fieldErrors: { rate: 'Enter an hourly rate like 193.99.' } };
  if (rateCents > limit) return { fieldErrors: { rate: `Above the ${formatMoney(limit)} price limit for this participant's location.` } };
  const line = computeBillingLine({ minutes: d.durationMinutes, rateCents, priceLimitCents: limit });
  return { billing: { supportItemCode: item.code, rateCents, amountCents: line.amountCents, billable: true } };
}

function soapFrom(d: SessionInput): { s: string; o: string; a: string; p: string } | null {
  const soap = { s: d.soapS ?? '', o: d.soapO ?? '', a: d.soapA ?? '', p: d.soapP ?? '' };
  return Object.values(soap).some((v) => v.trim()) ? soap : null;
}

/** Text that will be locked when the note is signed: the raw note plus the SOAP sections. */
function noteText(d: SessionInput): string {
  const soap = soapFrom(d);
  return [d.note, soap?.s, soap?.o, soap?.a, soap?.p].filter(Boolean).join('\n');
}

export async function saveSession(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = sessionSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  const text = noteText(d);
  if (d.intent === 'sign') {
    if (text.trim().length < 20) return { ok: false, error: 'A signed note needs clinical content (at least 20 characters).', fieldErrors: { note: 'Write the session note before signing.' } };
    const blocking = lintClinicalText(text).filter((f) => f.severity === 'block');
    if (blocking.length) {
      return {
        ok: false,
        error: `Fix ${blocking.length} blocking language issue${blocking.length > 1 ? 's' : ''} before signing: ${blocking.map((b) => `“${b.match}”`).join(', ')}.`,
      };
    }
  }
  const goalIds = d.goalIds ? (Array.isArray(d.goalIds) ? d.goalIds : [d.goalIds]) : [];

  let id: string;
  try {
    const result = await withTenant(ctx, async (tx) => {
      const [participant] = await tx`select id from participants where id = ${d.participantId}`;
      if (!participant) return { fieldErrors: { participantId: 'Choose a participant.' } };
      if (d.id) {
        const [stored] = await tx<{ participantId: string }[]>`select participant_id from sessions where id = ${d.id}`;
        if (stored && stored.participantId !== d.participantId) return { error: 'A note cannot be moved to a different participant.' };
      }
      const billingResult = await resolveBilling(tx, ctx, d);
      if ('fieldErrors' in billingResult) return billingResult;
      const b = billingResult.billing;
      const cols = {
        sessionDate: d.sessionDate,
        startTime: d.startTime ?? null,
        durationMinutes: d.durationMinutes,
        mode: d.mode,
        location: d.location ?? null,
        note: d.note,
        soap: soapFrom(d),
        aiStructured: d.aiStructured === '1',
        billable: b.billable,
        supportItemCode: b.supportItemCode,
        rateCents: b.rateCents,
        amountCents: b.amountCents,
      };
      let sessionId: string;
      if (d.id) {
        const [existing] = await tx<{ clinicianId: string; status: string; participantId: string }[]>`select clinician_id, status, participant_id from sessions where id = ${d.id}`;
        if (!existing) return { error: 'This note no longer exists.' };
        if (existing.participantId !== d.participantId) return { error: 'A note cannot be moved to a different participant.' };
        if (existing.status === 'signed') return { error: 'This note is signed and locked. Add an amendment instead.' };
        if (existing.clinicianId !== user.userId) return { error: 'Only the treating clinician who wrote this draft can edit it.' };
        await tx`update sessions set ${tx({ ...cols, soap: cols.soap ? tx.json(cols.soap) : null } as never)} where id = ${d.id}`;
        sessionId = d.id;
      } else {
        const [row] = await tx<{ id: string }[]>`
          insert into sessions ${tx({ ...cols, soap: cols.soap ? tx.json(cols.soap) : null, orgId: ctx.orgId, participantId: d.participantId, clinicianId: user.userId } as never)}
          returning id`;
        sessionId = row!.id;
      }
      // Goal links: keep only goals belonging to this participant.
      await tx`delete from session_goals where session_id = ${sessionId}`;
      if (goalIds.length) {
        await tx`
          insert into session_goals (session_id, goal_id, org_id)
          select ${sessionId}, g.id, ${ctx.orgId} from goals g where g.id in ${tx(goalIds)} and g.participant_id = ${d.participantId}`;
      }
      if (d.intent === 'sign') {
        await tx`update sessions set status = 'signed', signed_at = now(), signed_by = ${user.userId} where id = ${sessionId}`;
      }
      return { id: sessionId };
    });
    if ('fieldErrors' in result) return { ok: false, fieldErrors: result.fieldErrors, error: 'Please correct the highlighted fields.' };
    if ('error' in result) return { ok: false, error: result.error };
    id = result.id;
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  redirect(`/app/sessions/${id}?${d.intent === 'sign' ? 'signed' : 'saved'}=1`);
}

export async function signSession(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return { ok: false, error: 'Unknown note.' };
  try {
    const result = await withTenant(ctx, async (tx) => {
      const [s] = await tx<{ clinicianId: string; status: string; note: string; soap: Record<string, string> | null; participantId: string }[]>`
        select clinician_id, status, note, soap, participant_id from sessions where id = ${id.data}`;
      if (!s) return 'This note no longer exists.';
      if (s.status === 'signed') return 'Already signed.';
      if (s.clinicianId !== user.userId) return 'Only the treating clinician can sign this note.';
      const text = [s.note, ...Object.values(s.soap ?? {})].join('\n');
      if (text.trim().length < 20) return 'A signed note needs clinical content (at least 20 characters).';
      const blocking = lintClinicalText(text).filter((f) => f.severity === 'block');
      if (blocking.length) return `Fix blocking language before signing: ${blocking.map((b) => `“${b.match}”`).join(', ')}.`;
      await tx`update sessions set status = 'signed', signed_at = now(), signed_by = ${user.userId} where id = ${id.data}`;
      return { participantId: s.participantId };
    });
    if (typeof result === 'string') return { ok: false, error: result };
    revalidatePath(`/app/participants/${result.participantId}`, 'layout');
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/sessions/${id.data}`);
  return { ok: true, message: 'Signed and locked.' };
}

const amendSchema = z.object({
  id: uuid,
  reason: z.string({ error: 'Give a reason for the amendment.' }).trim().min(5, 'Give a reason (at least 5 characters).').max(300),
  body: z.string({ error: 'Write the amendment.' }).trim().min(1, 'Write the amendment.').max(8000),
});

export async function amendSession(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = amendSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const blocking = lintClinicalText(parsed.data.body).filter((f) => f.severity === 'block');
  if (blocking.length) return { ok: false, fieldErrors: { body: `Rephrase: ${blocking.map((b) => `“${b.match}”`).join(', ')}.` } };
  try {
    const result = await withTenant(ctx, async (tx) => {
      const [s] = await tx<{ status: string }[]>`select status from sessions where id = ${parsed.data.id}`;
      if (!s) return 'This note no longer exists.';
      if (s.status !== 'signed') return 'Drafts are edited directly; amendments are for signed notes.';
      await tx`insert into session_amendments (org_id, session_id, author_id, reason, body)
        values (${ctx.orgId}, ${parsed.data.id}, ${user.userId}, ${parsed.data.reason}, ${parsed.data.body})`;
      return null;
    });
    if (result) return { ok: false, error: result };
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/sessions/${parsed.data.id}`);
  return { ok: true, message: 'Amendment added to the record.' };
}

export async function deleteDraftSession(form: FormData): Promise<void> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return;
  const participantId = await withTenant(ctx, async (tx) => {
    const [row] = await tx<{ participantId: string }[]>`
      delete from sessions where id = ${id.data} and status = 'draft' and clinician_id = ${user.userId} returning participant_id`;
    return row?.participantId ?? null;
  });
  redirect(participantId ? `/app/participants/${participantId}/sessions?deleted=1` : '/app/sessions');
}
