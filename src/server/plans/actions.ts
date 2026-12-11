'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { formObject, friendlyDbError, invalid, isoDate, uuid, type FormState } from '@/server/forms';
import { BUDGET_CATEGORIES, BUDGET_CATEGORY_KEYS, type BudgetCategory } from '@/domain/ndis';
import { parseMoneyToCents } from '@/domain/pricing';

const planSchema = z
  .object({
    participantId: uuid,
    startDate: isoDate,
    endDate: isoDate,
    management: z.enum(['agency', 'plan', 'self', 'combination']),
    reassessmentDate: isoDate.optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((d) => d.endDate > d.startDate, { path: ['endDate'], message: 'The end date must be after the start date.' });

/** Budget amounts arrive as `budget_<CATEGORY>` fields in dollars. */
function readBudgets(form: FormData): { budgets: { category: BudgetCategory; cents: number }[]; errors: Record<string, string> } {
  const budgets: { category: BudgetCategory; cents: number }[] = [];
  const errors: Record<string, string> = {};
  for (const category of BUDGET_CATEGORY_KEYS) {
    const raw = String(form.get(`budget_${category}`) ?? '').trim();
    if (!raw) continue;
    const cents = parseMoneyToCents(raw);
    if (cents === null || cents > 100_000_000_00) errors[`budget_${category}`] = 'Enter an amount like 18000 or 18,000.00.';
    else if (cents > 0) budgets.push({ category, cents });
  }
  return { budgets, errors };
}

export async function createPlan(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = planSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const { budgets, errors } = readBudgets(form);
  if (Object.keys(errors).length) return { ok: false, fieldErrors: errors, error: 'Check the budget amounts.' };
  if (budgets.length === 0) return { ok: false, error: 'Add at least one budget category.', fieldErrors: { budget_CB_DAILY_ACTIVITY: 'Enter the therapy budget.' } };
  const d = parsed.data;
  try {
    await withTenant(ctx, async (tx) => {
      // Overlapping active plans are ended automatically, as the NDIA does when a new plan starts.
      await tx`update ndis_plans set status = 'ended' where participant_id = ${d.participantId} and status <> 'ended' and start_date < ${d.startDate}`;
      const [plan] = await tx<{ id: string }[]>`
        insert into ndis_plans (org_id, participant_id, start_date, end_date, management, reassessment_date, notes)
        values (${ctx.orgId}, ${d.participantId}, ${d.startDate}, ${d.endDate}, ${d.management}, ${d.reassessmentDate ?? null}, ${d.notes ?? null})
        returning id`;
      for (const b of budgets) {
        await tx`insert into plan_budgets (org_id, plan_id, category, label, allocated_cents)
          values (${ctx.orgId}, ${plan!.id}, ${b.category}, ${BUDGET_CATEGORIES[b.category]}, ${b.cents})`;
      }
    });
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${d.participantId}`, 'layout');
  return { ok: true, message: 'Plan saved.' };
}

const budgetUpdateSchema = z.object({
  budgetId: uuid,
  participantId: uuid,
  allocated: z.string(),
  externalSpent: z.string().optional(),
  externalSpentAsOf: isoDate.optional(),
});

export async function updateBudget(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const parsed = budgetUpdateSchema.safeParse(formObject(form));
  if (!parsed.success) return invalid(parsed.error, form);
  const allocated = parseMoneyToCents(parsed.data.allocated);
  const external = parsed.data.externalSpent ? parseMoneyToCents(parsed.data.externalSpent) : 0;
  if (allocated === null) return { ok: false, fieldErrors: { allocated: 'Enter a dollar amount.' } };
  if (external === null) return { ok: false, fieldErrors: { externalSpent: 'Enter a dollar amount.' } };
  try {
    await withTenant(ctx, (tx) => tx`
      update plan_budgets set allocated_cents = ${allocated}, external_spent_cents = ${external},
        external_spent_as_of = ${parsed.data.externalSpentAsOf ?? null}
      where id = ${parsed.data.budgetId} and org_id = ${ctx.orgId}`);
  } catch (err) {
    return { ok: false, error: friendlyDbError(err) };
  }
  revalidatePath(`/app/participants/${parsed.data.participantId}`, 'layout');
  return { ok: true, message: 'Budget updated.' };
}
