'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { runJsonTask } from '@/server/ai/run';
import { wrapRecord } from '@/server/ai/prompt-safety';
import { aiBudgetRemaining } from '@/server/ai/budget';
import { ATTESTATION, draftOffline, REPORT_TYPES, type ReportType } from '@/domain/report-drafting';
import { checkReport } from '@/domain/report-check';
import type { EvidenceItem, ReportSection } from '@/domain/evidence';
import { loadEvidencePackTx } from './record';

const TYPES = Object.keys(REPORT_TYPES) as [ReportType, ...ReportType[]];

const createSchema = z
  .object({
    participantId: uuid,
    reportType: z.enum(TYPES, { message: 'Choose a report type.' }),
    periodStart: isoDate,
    periodEnd: isoDate,
  })
  .refine((d) => d.periodEnd >= d.periodStart, { path: ['periodEnd'], message: 'The period must end after it starts.' });

function systemPrompt(type: ReportType): string {
  const def = REPORT_TYPES[type];
  return `You draft an NDIS allied health "${def.label}" for an Australian practice. A qualified clinician reviews, edits and signs it.

Write these sections, using their ids exactly:
${def.sections.map((s) => `- ${s.id} ("${s.heading}"): ${s.guidance}`).join('\n')}

Evidence rules. Every one is checked by software before the clinician can sign:
- Use only facts in the evidence pack. Each item has a key such as [S3] or [M1].
- End every sentence that states a fact with the key or keys it comes from, in square brackets, for example: "GAD-7 moved from 15 to 9 [M1]."
- Copy numbers exactly as they appear in the cited item. Never calculate, estimate or invent a figure.
- Never cite a key that is not in the pack.
- Where the evidence cannot support something a section needs (recommended hours, costs, comparisons, informal supports, clinical reasoning), write "[Clinician to complete: <what is needed>]" instead of guessing.

Style: Australian English. Person-first NDIS language ("participant", never "patient"; "uses a wheelchair"). Quantified, plain and professional. No headings inside section text. No markdown. Two to six sentences per section.`;
}

function evidenceForPrompt(pack: EvidenceItem[]): string {
  return wrapRecord('evidence_pack', pack.map((p) => `[${p.key}] ${p.title}${p.date ? ` (${p.date})` : ''}: ${p.text}`).join('\n'), 40_000);
}

async function draftSections(
  ctx: { orgId: string; userId: string },
  type: ReportType,
  pack: EvidenceItem[],
  participantId: string,
  consent: boolean,
): Promise<{ sections: ReportSection[]; provider: string; model: string; routing: string; fallbackReason: string | null }> {
  const def = REPORT_TYPES[type];
  const ids = def.sections.map((s) => s.id) as [string, ...string[]];
  const schema = z.object({ sections: z.array(z.object({ id: z.enum(ids), body: z.string() })) });
  const offline = () => ({ sections: draftOffline(type, pack).map(({ id, body }) => ({ id, body })) });
  const outcome = await runJsonTask(ctx, {
    feature: `draft_report:${type}`,
    participantId,
    consent,
    system: systemPrompt(type),
    user: `Evidence pack:\n${evidenceForPrompt(pack)}\n\nDraft the report now.`,
    schema,
    effort: 'high',
    maxTokens: 16000,
    recordText: pack.map((p) => p.text).join('\n'),
    offline,
  });
  // Keep section order and headings from the definition. Any section the model skipped is filled by the offline engine.
  const fallback = offline().sections;
  const sections = def.sections.map((s) => ({
    id: s.id,
    heading: s.heading,
    body: (outcome.data.sections.find((x) => x.id === s.id)?.body ?? fallback.find((x) => x.id === s.id)?.body ?? '').trim(),
  }));
  return { sections, provider: outcome.provider, model: outcome.model, routing: outcome.routing, fallbackReason: outcome.fallbackReason };
}

export async function createReport(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = createSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  if ((await aiBudgetRemaining(ctx)) <= 0) return { ok: false, error: 'You have reached the hourly AI limit. Try again shortly.' };

  const loaded = await withTenant(ctx, (tx) => loadEvidencePackTx(tx, ctx, d.participantId, { start: d.periodStart, end: d.periodEnd }));
  if (!loaded) return { ok: false, error: 'Participant not found.' };
  if (loaded.pack.length < 2) return { ok: false, error: 'There is not enough recorded evidence in this period to draft from.' };

  const draft = await draftSections(ctx, d.reportType, loaded.pack, d.participantId, loaded.consent);
  const check = checkReport(d.reportType, draft.sections, loaded.pack);
  let id: string;
  try {
    id = await withTenant(ctx, async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into reports (org_id, participant_id, author_id, report_type, title, period_start, period_end, sections, evidence_pack, verification, provider, model)
        values (${ctx.orgId}, ${d.participantId}, ${user.userId}, ${d.reportType}, ${`${REPORT_TYPES[d.reportType].label} · ${loaded.participantName}`},
                ${d.periodStart}, ${d.periodEnd}, ${tx.json(draft.sections as never)}, ${tx.json(loaded.pack as never)},
                ${tx.json({ ...check, routing: draft.routing, fallbackReason: draft.fallbackReason } as never)}, ${draft.provider}, ${draft.model})
        returning id`;
      await tx`insert into report_versions (org_id, report_id, version, reason, sections, verification, created_by)
        values (${ctx.orgId}, ${row!.id}, 1, ${`Drafted by ${draft.provider === 'offline' ? 'the offline engine' : draft.model}`},
                ${tx.json(draft.sections as never)}, ${tx.json(check as never)}, ${user.userId})`;
      return row!.id;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  redirect(`/app/reports/${id}?drafted=1`);
}

const sectionsSchema = z.array(z.object({ id: z.string().max(40), heading: z.string().max(120), body: z.string().max(20000) })).max(12);

interface StoredReport {
  id: string;
  reportType: ReportType;
  status: 'draft' | 'signed';
  sections: ReportSection[];
  evidencePack: EvidenceItem[];
  authorId: string;
  participantId: string;
  verification: Record<string, unknown> | null;
}

export async function saveReport(input: { id: string; sections: ReportSection[] }): Promise<{ ok: boolean; error?: string; check?: ReturnType<typeof checkReport> }> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const id = uuid.safeParse(input.id);
  const sections = sectionsSchema.safeParse(input.sections);
  if (!id.success || !sections.success) return { ok: false, error: 'Invalid report.' };
  try {
    return await withTenant(ctx, async (tx) => {
      const [r] = await tx<StoredReport[]>`select id, report_type, status, sections, evidence_pack, author_id, participant_id, verification from reports where id = ${id.data}`;
      if (!r) return { ok: false, error: 'Report not found.' };
      if (r.status === 'signed') return { ok: false, error: 'This report is signed and locked.' };
      if (r.authorId !== user.userId) return { ok: false, error: 'Only the author can edit this draft.' };
      // Headings and ids come from the stored report. The client can change only section text.
      const merged = r.sections.map((s) => ({ ...s, body: sections.data.find((x) => x.id === s.id)?.body ?? s.body }));
      const check = checkReport(r.reportType, merged, r.evidencePack);
      await tx`update reports set sections = ${tx.json(merged as never)}, verification = ${tx.json({ ...(r.verification ?? {}), ...check } as never)} where id = ${r.id}`;
      return { ok: true, check };
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
}

const signSchema = z.object({ id: uuid, attest: z.literal('on', { message: 'Confirm the attestation to sign.' }) });

export async function signReport(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = signSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  try {
    const result = await withTenant(ctx, async (tx) => {
      const [r] = await tx<StoredReport[]>`select id, report_type, status, sections, evidence_pack, author_id, participant_id, verification from reports where id = ${parsed.data.id}`;
      if (!r) return 'Report not found.';
      if (r.status === 'signed') return 'Already signed.';
      if (r.authorId !== user.userId) return 'Only the author can sign this report.';
      // Re-check on the server: what the browser showed is never trusted.
      const check = checkReport(r.reportType, r.sections, r.evidencePack);
      if (!check.canSign) return `Not ready to sign: ${check.blockers.join('; ')}.`;
      const [v] = await tx<{ n: number }[]>`select coalesce(max(version), 0) + 1 as n from report_versions where report_id = ${r.id}`;
      await tx`insert into report_versions (org_id, report_id, version, reason, sections, verification, created_by)
        values (${ctx.orgId}, ${r.id}, ${v!.n}, 'Signed', ${tx.json(r.sections as never)}, ${tx.json(check as never)}, ${user.userId})`;
      await tx`update reports set status = 'signed', signed_at = now(), signed_by = ${user.userId}, attestation = ${ATTESTATION},
        verification = ${tx.json({ ...(r.verification ?? {}), ...check } as never)} where id = ${r.id}`;
      return { participantId: r.participantId };
    });
    if (typeof result === 'string') return { ok: false, error: result };
    revalidatePath(`/app/participants/${result.participantId}`, 'layout');
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/reports/${parsed.data.id}`);
  return { ok: true, message: 'Signed. This version is locked and ready to export.' };
}

export async function deleteDraftReport(form: FormData): Promise<void> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return;
  await withTenant(ctx, (tx) => tx`delete from reports where id = ${id.data} and status = 'draft' and author_id = ${user.userId}`);
  redirect('/app/reports?deleted=1');
}
