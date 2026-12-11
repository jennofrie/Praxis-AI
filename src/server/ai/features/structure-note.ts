'use server';

import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { structureNoteOffline, type StructuredNote } from '@/domain/note-structure';
import { INSTRUMENT_LIST } from '@/domain/measures/registry';
import type { InstrumentId } from '@/domain/measures/types';
import { runJsonTask } from '../run';
import { wrapRecord } from '../prompt-safety';
import { aiBudgetRemaining } from '../budget';

const INSTRUMENT_IDS = INSTRUMENT_LIST.map((i) => i.id) as [InstrumentId, ...InstrumentId[]];

const OutputSchema = z.object({
  soap: z.object({ s: z.string(), o: z.string(), a: z.string(), p: z.string() }),
  goalLinks: z.array(z.object({ goalId: z.string(), rationale: z.string() })),
  suggestedMeasures: z.array(z.enum(INSTRUMENT_IDS)),
  riskCues: z.array(z.object({ text: z.string(), severity: z.enum(['low', 'medium', 'high']) })),
});

const SYSTEM = `You restructure an allied health clinician's NDIS session note into SOAP format for an Australian practice.
Rules:
- Use only information that is in the note. Never add facts, numbers, diagnoses, interpretations or plans the note does not contain. If a SOAP section has no supporting content, return an empty string for it.
- Keep the clinician's wording where you can. Use person-first NDIS language ("participant", never "patient").
- goalLinks: only goals from the provided goal list, by their exact id, and only when the note describes work on that goal. Give a one-sentence rationale quoting the note.
- suggestedMeasures: only from the allowed instrument ids, and only when the note describes symptoms or function that instrument measures.
- riskCues: copy the exact sentence from the note that suggests risk (self-harm, abuse or neglect, falls, aggression, medical concern). Severity "high" for self-harm, abuse or neglect.`;

export interface StructureResult {
  ok: boolean;
  error?: string;
  data?: StructuredNote;
  provider?: string;
  model?: string;
  routing?: string;
  fallbackReason?: string | null;
  injectionFlags?: string[];
}

export async function structureNote(input: { participantId: string; note: string }): Promise<StructureResult> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = z.object({ participantId: z.uuid(), note: z.string().trim().min(20, 'Write at least a few sentences first.').max(20000) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message };
  if ((await aiBudgetRemaining(ctx)) <= 0) return { ok: false, error: 'You have reached the hourly AI limit. Try again shortly.' };

  const ctxData = await withTenant(ctx, async (tx) => {
    const [p] = await tx<{ consent: boolean }[]>`select has_active_consent(id, 'ai_processing') as consent from participants where id = ${parsed.data.participantId}`;
    if (!p) return null;
    const goals = await tx<{ id: string; title: string }[]>`
      select id, title from goals where participant_id = ${parsed.data.participantId} and status in ('active', 'paused') order by created_at`;
    return { consent: p.consent, goals };
  });
  if (!ctxData) return { ok: false, error: 'Participant not found.' };

  const allowed = new Set(ctxData.goals.map((g) => g.id));
  const outcome = await runJsonTask(ctx, {
    feature: 'structure_note',
    participantId: parsed.data.participantId,
    consent: ctxData.consent,
    system: SYSTEM,
    user: [
      `Allowed instrument ids: ${INSTRUMENT_IDS.join(', ')}.`,
      `Goal list (id: title):\n${wrapRecord('goals', ctxData.goals.map((g) => `${g.id}: ${g.title}`).join('\n') || '(no goals)')}`,
      `Session note:\n${wrapRecord('session_note', parsed.data.note)}`,
    ].join('\n\n'),
    schema: OutputSchema,
    effort: 'low',
    maxTokens: 8000,
    recordText: parsed.data.note,
    offline: () => structureNoteOffline(parsed.data.note, ctxData.goals),
  });

  // A model may only link goals that exist for this participant.
  const data: StructuredNote = { ...outcome.data, goalLinks: outcome.data.goalLinks.filter((g) => allowed.has(g.goalId)) };
  return { ok: true, data, provider: outcome.provider, model: outcome.model, routing: outcome.routing, fallbackReason: outcome.fallbackReason, injectionFlags: outcome.injectionFlags };
}
