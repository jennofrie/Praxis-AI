'use client';

import { ActionForm } from '@/components/ui/ActionForm';
import { SelectField, SubmitButton, TextField } from '@/components/ui/form-kit';
import { BUDGET_CATEGORIES } from '@/domain/ndis';
import { createPlan, updateBudget } from '@/server/plans/actions';

const SHOWN = ['CB_DAILY_ACTIVITY', 'CB_HEALTH_WELLBEING', 'CB_SOCIAL_COMMUNITY', 'CB_RELATIONSHIPS', 'CAPITAL_AT', 'CAPITAL_HOME_MODS'] as const;

export function NewPlanForm({ participantId, defaultStart }: { participantId: string; defaultStart: string }) {
  return (
    <ActionForm action={createPlan} className="space-y-5">
      <input type="hidden" name="participantId" value={participantId} />
      <div className="grid gap-5 sm:grid-cols-4">
        <TextField name="startDate" label="Plan start" type="date" defaultValue={defaultStart} />
        <TextField name="endDate" label="Plan end" type="date" />
        <SelectField
          name="management"
          label="Management"
          defaultValue="plan"
          options={[
            { value: 'plan', label: 'Plan-managed' },
            { value: 'agency', label: 'NDIA-managed' },
            { value: 'self', label: 'Self-managed' },
            { value: 'combination', label: 'Combination' },
          ]}
        />
        <TextField name="reassessmentDate" label="Reassessment" type="date" />
      </div>
      <div>
        <div className="text-[13px] font-medium text-ink-2">Budgets relevant to your supports (AUD)</div>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWN.map((c) => (
            <TextField key={c} name={`budget_${c}`} label={BUDGET_CATEGORIES[c]} inputMode="decimal" placeholder="0" />
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingText="Saving…">Save plan</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function BudgetEditForm({ participantId, budgetId, allocated, external, externalAsOf }: { participantId: string; budgetId: string; allocated: number; external: number; externalAsOf: string | null }) {
  return (
    <ActionForm action={updateBudget} resetOnSuccess={false} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="budgetId" value={budgetId} />
      <TextField name="allocated" label="Allocated" defaultValue={(allocated / 100).toFixed(2)} inputMode="decimal" />
      <TextField name="externalSpent" label="Spent by other providers" hint="From the plan manager or portal." defaultValue={(external / 100).toFixed(2)} inputMode="decimal" />
      <TextField name="externalSpentAsOf" label="As of" type="date" defaultValue={externalAsOf} />
      <SubmitButton size="md" variant="secondary">
        Update
      </SubmitButton>
    </ActionForm>
  );
}
