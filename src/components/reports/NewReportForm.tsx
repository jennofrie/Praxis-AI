'use client';

import { useActionState, useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import { FormMessage, FormStateProvider, SelectField, SubmitButton, TextField } from '@/components/ui/form-kit';
import { REPORT_TYPES, type ReportType } from '@/domain/report-drafting';
import { createReport } from '@/server/reports/actions';
import { cn } from '@/lib/cn';

export function NewReportForm({
  participants,
  participantId,
  defaultType,
  defaultStart,
  defaultEnd,
  aiLabel,
}: {
  participants: { id: string; name: string; consent: boolean }[];
  participantId?: string;
  defaultType?: ReportType;
  defaultStart: string;
  defaultEnd: string;
  aiLabel: string;
}) {
  const [state, action] = useActionState(createReport, {});
  const [type, setType] = useState<ReportType>(defaultType ?? 'progress');
  const [pid, setPid] = useState(participantId ?? '');
  const chosen = participants.find((p) => p.id === pid);
  return (
    <form action={action} className="space-y-6" noValidate>
      <FormStateProvider state={state}>
        <FormMessage state={state} />
        <SelectField
          name="participantId"
          label="Participant"
          placeholder="Choose…"
          defaultValue={participantId}
          onChange={(e) => setPid(e.target.value)}
          options={participants.map((p) => ({ value: p.id, label: p.name }))}
        />
        <fieldset>
          <legend className="text-[13px] font-medium text-ink-2">Report type</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(Object.keys(REPORT_TYPES) as ReportType[]).map((t) => (
              <label key={t} className={cn('cursor-pointer rounded-2xl border p-3.5 transition-colors', type === t ? 'border-ink bg-surface shadow-soft' : 'border-line hover:border-line-strong')}>
                <input type="radio" name="reportType" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
                <span className="block text-[14px] font-medium text-ink">{REPORT_TYPES[t].label}</span>
                <span className="mt-0.5 block text-[12.5px] text-ink-3">{REPORT_TYPES[t].description}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="periodStart" label="Period from" type="date" defaultValue={defaultStart} />
          <TextField name="periodEnd" label="Period to" type="date" defaultValue={defaultEnd} />
        </div>
        <div className="rounded-2xl border border-line bg-surface-2/60 p-4 text-[13px] text-ink-2">
          <div className="font-medium text-ink">How this draft is made</div>
          <p className="mt-1">
            Praxis builds a numbered evidence pack from signed notes, goals, measures, funding and risks in the period. The drafter must cite those keys; software then
            checks every citation and figure before you can sign.
          </p>
          <p className="mt-2 text-ink-3">
            Drafter: {chosen && !chosen.consent ? 'offline engine (this participant has no current AI-processing consent)' : aiLabel}.
          </p>
        </div>
        <div className="flex justify-end">
          <SubmitButton size="lg" pendingText="Building evidence pack and drafting…">
            <FileCheck2 /> Draft report
          </SubmitButton>
        </div>
      </FormStateProvider>
    </form>
  );
}
