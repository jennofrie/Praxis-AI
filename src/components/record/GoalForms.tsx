'use client';

import { useState } from 'react';
import { ActionForm } from '@/components/ui/ActionForm';
import { SelectField, SubmitButton, TextAreaField, TextField, useFieldState } from '@/components/ui/form-kit';
import { GAS_LEVELS } from '@/domain/gas';
import { GOAL_DOMAINS } from '@/domain/ndis';
import { createGoal, reviewGoal } from '@/server/goals/actions';
import { cn } from '@/lib/cn';

export function NewGoalForm({ participantId }: { participantId: string }) {
  return (
    <ActionForm action={createGoal} className="space-y-5">
      <input type="hidden" name="participantId" value={participantId} />
      <div className="grid gap-5 md:grid-cols-[2fr_1fr_1fr]">
        <TextField name="title" label="Goal (clinical wording)" placeholder="Prepares a simple hot meal independently" />
        <SelectField name="domain" label="Domain" placeholder="Choose…" options={Object.entries(GOAL_DOMAINS).map(([value, label]) => ({ value, label }))} />
        <SelectField name="gasWeight" label="Weight" defaultValue="1" hint="Importance × difficulty." options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <TextField name="participantWords" label="In the participant’s words" placeholder="“I want to cook for my mum.”" className="md:col-span-2" />
        <TextField name="targetDate" label="Review by" type="date" />
      </div>
      <TextField name="baseline" label="Baseline" placeholder="Needs 5+ verbal prompts and physical assistance with the kettle" />
      <fieldset>
        <legend className="text-[13px] font-medium text-ink-2">Goal Attainment Scale</legend>
        <p className="mt-0.5 text-[12.5px] text-ink-3">Describe each outcome level in observable terms. 0 is the expected outcome at review.</p>
        <div className="mt-3 overflow-hidden rounded-2xl border border-hair">
          {[...GAS_LEVELS].reverse().map((l) => {
            const name = l.level === -2 ? 'levelM2' : l.level === -1 ? 'levelM1' : l.level === 0 ? 'level0' : l.level === 1 ? 'levelP1' : 'levelP2';
            return <GasRow key={l.level} name={name} level={l.level} label={l.label} />;
          })}
        </div>
      </fieldset>
      <div className="flex justify-end">
        <SubmitButton pendingText="Adding…">Add goal</SubmitButton>
      </div>
    </ActionForm>
  );
}

function GasRow({ name, level, label }: { name: string; level: number; label: string }) {
  const { error, value } = useFieldState(name);
  return (
    <div className={cn('grid grid-cols-[64px_1fr] items-center border-b border-hair last:border-0', level === 0 && 'bg-white/[0.03]')}>
      <div className="numeric px-3 text-center text-[15px] font-medium text-ink">{level > 0 ? `+${level}` : level}</div>
      <div className="border-l border-hair p-2">
        <input
          name={name}
          defaultValue={value}
          aria-label={`${label} (${level})`}
          aria-invalid={Boolean(error)}
          placeholder={label}
          className="h-9 w-full rounded-full bg-transparent px-2 text-[13.5px] text-ink outline-none placeholder:text-ink-3 focus:bg-surface aria-[invalid=true]:bg-danger-soft"
        />
      </div>
    </div>
  );
}

export function GoalReviewForm({ participantId, goalId, scale, today }: { participantId: string; goalId: string; scale: Record<string, string> | null; today: string }) {
  const [level, setLevel] = useState<number | null>(null);
  const describe = (l: number) => (scale ? scale[l === -2 ? 'levelM2' : l === -1 ? 'levelM1' : l === 0 ? 'level0' : l === 1 ? 'levelP1' : 'levelP2'] : undefined);
  return (
    <ActionForm action={reviewGoal} className="space-y-3" onSuccess={() => setLevel(null)}>
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="goalId" value={goalId} />
      <fieldset>
        <legend className="sr-only">Attainment level</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {[-2, -1, 0, 1, 2].map((l) => (
            <label
              key={l}
              className={cn(
                'numeric flex h-9 cursor-pointer items-center justify-center rounded-full border text-[13px] transition-colors',
                level === l ? 'glass-active border-transparent text-white' : 'border-hair-strong text-ink-2 hover:bg-white/[0.05]',
              )}
              title={describe(l)}
            >
              <input type="radio" name="gasLevel" value={l} className="sr-only" onChange={() => setLevel(l)} />
              {l > 0 ? `+${l}` : l}
            </label>
          ))}
        </div>
        {level !== null && describe(level) ? <p className="mt-1.5 text-[12.5px] text-ink-2">{describe(level)}</p> : null}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
        <TextField name="reviewDate" label="Date" type="date" defaultValue={today} />
        <TextAreaField name="note" label="Evidence for this rating" rows={2} placeholder="What you observed" />
      </div>
      <div className="flex justify-end">
        <SubmitButton size="sm" variant="secondary" disabled={level === null} pendingText="Saving…">
          Record attainment
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
