'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { getInstrument, isInstrumentId } from '@/domain/measures/registry';
import { MeasureValidationError, type CriticalFlag, type ScoreResult } from '@/domain/measures/types';

const baseSchema = z.object({
  participantId: uuid,
  instrument: z.string().refine(isInstrumentId, 'Choose an instrument.'),
  administeredOn: isoDate.refine((d) => d <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), 'Use the date it was administered.'),
  notes: z.string().trim().max(2000).optional(),
});

const RISK_TITLE: Record<CriticalFlag['riskKind'], string> = {
  self_harm: 'item 9 endorsed',
  falls: 'falls risk',
  other: 'very high distress',
};

/**
 * Scores on the server with the same engine the browser previewed, so a tampered form cannot change a score.
 * Critical items raise a risk flag in the same transaction: the safety signal is never lost after a save.
 */
export async function administerMeasure(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = baseSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  const inst = getInstrument(d.instrument);

  let responses: number[];
  if (inst.kind === 'timed') {
    const seconds = Number(String(form.get('seconds') ?? '').replace(',', '.'));
    responses = [seconds];
  } else {
    responses = inst.items.map((_, i) => {
      const raw = form.get(`r${i}`);
      return raw === null || raw === '' ? Number.NaN : Number(raw);
    });
  }

  let result: ScoreResult;
  try {
    result = inst.score(responses);
  } catch (err) {
    if (err instanceof MeasureValidationError) return { ok: false, error: err.message, values: Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) };
    throw err;
  }

  let id: string;
  try {
    id = await withTenant(ctx, async (tx) => {
      const [p] = await tx`select id from participants where id = ${d.participantId}`;
      if (!p) throw new Error('foreign key: participant');
      const [row] = await tx<{ id: string }[]>`
        insert into measure_administrations (org_id, participant_id, instrument, administered_on, administered_by, responses, total, subscales, band, band_level, critical, notes)
        values (${ctx.orgId}, ${d.participantId}, ${inst.id}, ${d.administeredOn}, ${user.userId}, ${tx.json(responses)}, ${result.total},
                ${result.subscales ? tx.json(result.subscales as never) : null}, ${result.band.label}, ${result.band.level},
                ${tx.json(result.critical as never)}, ${d.notes ?? null})
        returning id`;
      for (const c of result.critical) {
        const kind = c.riskKind === 'self_harm' ? 'self_harm' : c.riskKind === 'falls' ? 'falls' : 'other';
        const severity = c.severity === 'critical' ? 'critical' : c.severity === 'high' ? 'high' : 'medium';
        // One live flag per kind per participant from measures: a repeat finding escalates the existing flag instead of duplicating it.
        const [existing] = await tx<{ id: string; severity: string }[]>`
          select id, severity from risk_flags
          where participant_id = ${d.participantId} and kind = ${kind} and source = 'measure' and status <> 'resolved'
          order by raised_at desc limit 1`;
        const rank = { low: 0, medium: 1, high: 2, critical: 3 } as Record<string, number>;
        if (existing) {
          await tx`update risk_flags set
              severity = ${rank[severity]! > rank[existing.severity]! ? severity : existing.severity},
              status = 'open', source_id = ${row!.id},
              detail = ${`${c.message} (repeated on ${d.administeredOn})`}
            where id = ${existing.id}`;
        } else {
          await tx`insert into risk_flags (org_id, participant_id, kind, severity, title, detail, source, source_id, raised_by)
            values (${ctx.orgId}, ${d.participantId}, ${kind}, ${severity}, ${`${inst.shortName}: ${RISK_TITLE[c.riskKind]}`}, ${c.message}, 'measure', ${row!.id}, ${user.userId})`;
        }
      }
      return row!.id;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  revalidatePath('/app');
  redirect(`/app/measures/${id}?saved=1`);
}

const voidSchema = z.object({
  id: uuid,
  reason: z.string({ error: 'Give a reason for voiding.' }).trim().min(5, 'Give a reason (at least 5 characters).').max(300),
});

export async function voidMeasure(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = voidSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  let participantId: string | undefined;
  try {
    participantId = await withTenant(ctx, async (tx) => {
      const [row] = await tx<{ participantId: string }[]>`
        update measure_administrations set voided_at = now(), voided_reason = ${parsed.data.reason}
        where id = ${parsed.data.id} and org_id = ${ctx.orgId}
          and (administered_by = ${user.userId} or ${user.role === 'admin'})
        returning participant_id`;
      return row?.participantId;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  if (!participantId) return { ok: false, error: 'Only the clinician who administered this measure, or a practice admin, can void it.' };
  revalidatePath(`/app/measures/${parsed.data.id}`);
  revalidatePath(`/app/participants/${participantId}`, 'layout');
  return { ok: true, message: 'Voided. It no longer counts in trends or reports, and the record remains for audit.' };
}
