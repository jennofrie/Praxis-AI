'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { GOAL_DOMAINS } from '@/domain/ndis';

const level = z.string({ error: 'Describe this level.' }).trim().min(3, 'Describe this level.').max(300);

const goalSchema = z.object({
  participantId: uuid,
  title: z.string({ error: 'Enter a goal.' }).trim().min(3, 'Enter a goal.').max(200),
  participantWords: z.string().trim().max(400).optional(),
  domain: z.enum(Object.keys(GOAL_DOMAINS) as [keyof typeof GOAL_DOMAINS, ...(keyof typeof GOAL_DOMAINS)[]], { message: 'Choose a domain.' }),
  discipline: z.enum(['occupational_therapy', 'psychology', 'physiotherapy', 'speech_pathology', 'other']).optional(),
  baseline: z.string().trim().max(400).optional(),
  targetDate: isoDate.optional(),
  gasWeight: z.coerce.number().int().min(1).max(5).default(1),
  levelM2: level,
  levelM1: level,
  level0: level,
  levelP1: level,
  levelP2: level,
});

export async function createGoal(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = goalSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  try {
    await withTenant(ctx, async (tx) => {
      const [plan] = await tx<{ id: string }[]>`
        select id from ndis_plans where participant_id = ${d.participantId} and status <> 'ended' order by start_date desc limit 1`;
      const [goal] = await tx<{ id: string }[]>`
        insert into goals (org_id, participant_id, plan_id, title, participant_words, domain, discipline, baseline, target_date, gas_weight, created_by)
        values (${ctx.orgId}, ${d.participantId}, ${plan?.id ?? null}, ${d.title}, ${d.participantWords ?? null}, ${d.domain},
                ${d.discipline ?? user.discipline}, ${d.baseline ?? null}, ${d.targetDate ?? null}, ${d.gasWeight}, ${user.userId})
        returning id`;
      await tx`insert into gas_scales (goal_id, org_id, level_m2, level_m1, level_0, level_p1, level_p2)
        values (${goal!.id}, ${ctx.orgId}, ${d.levelM2}, ${d.levelM1}, ${d.level0}, ${d.levelP1}, ${d.levelP2})`;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  return { ok: true, message: 'Goal added with its attainment scale.' };
}

const reviewSchema = z.object({
  participantId: uuid,
  goalId: uuid,
  reviewDate: isoDate,
  gasLevel: z.coerce.number().int().min(-2).max(2),
  note: z.string().trim().max(600).optional(),
});

export async function reviewGoal(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = reviewSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const d = parsed.data;
  try {
    await withTenant(ctx, async (tx) => {
      const [g] = await tx`select id from goals where id = ${d.goalId} and participant_id = ${d.participantId}`;
      if (!g) throw new Error('foreign key: goal');
      await tx`insert into goal_reviews (org_id, goal_id, review_date, gas_level, note, reviewed_by)
        values (${ctx.orgId}, ${d.goalId}, ${d.reviewDate}, ${d.gasLevel}, ${d.note ?? null}, ${user.userId})`;
      if (d.gasLevel === 2) await tx`update goals set status = 'achieved' where id = ${d.goalId} and status = 'active'`;
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  return { ok: true, message: 'Attainment recorded.' };
}

const statusSchema = z.object({ participantId: uuid, goalId: uuid, status: z.enum(['active', 'achieved', 'paused', 'discontinued']) });

export async function setGoalStatus(form: FormData): Promise<void> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = statusSchema.safeParse(formObject(form));
  if (!parsed.success) return;
  await withTenant(ctx, (tx) => tx`update goals set status = ${parsed.data.status} where id = ${parsed.data.goalId} and org_id = ${ctx.orgId}`);
  revalidatePath(`/app/participants/${parsed.data.participantId}`, 'layout');
}
