'use client';

import { useActionState, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { FormMessage, FormStateProvider, SubmitButton, TextAreaField, TextField } from '@/components/ui/form-kit';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { getInstrument } from '@/domain/measures/registry';
import type { InstrumentId, ScoreResult } from '@/domain/measures/types';
import { administerMeasure } from '@/server/measures/actions';
import { cn } from '@/lib/cn';

export function InstrumentForm({ participantId, instrumentId, today }: { participantId: string; instrumentId: InstrumentId; today: string }) {
  const inst = getInstrument(instrumentId);
  const [state, formAction] = useActionState(administerMeasure, {});
  const [answers, setAnswers] = useState<(number | null)[]>(() => inst.items.map(() => null));
  const [seconds, setSeconds] = useState('');

  const answered = answers.filter((a) => a !== null).length;
  const complete = inst.kind === 'timed' ? Number(seconds) > 0 : answered === inst.items.length;
  const preview: ScoreResult | null = useMemo(() => {
    if (!complete) return null;
    try {
      return inst.score(inst.kind === 'timed' ? [Number(seconds.replace(',', '.'))] : (answers as number[]));
    } catch {
      return null;
    }
  }, [complete, inst, answers, seconds]);
  // Show the safety prompt the moment a critical item is endorsed, not only after the full form is done.
  const earlyCritical = instrumentId === 'phq9' && (answers[8] ?? 0) > 0;

  return (
    <form action={formAction} noValidate className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <FormStateProvider state={state}>
        <input type="hidden" name="participantId" value={participantId} />
        <input type="hidden" name="instrument" value={instrumentId} />
        <div className="space-y-6">
          <FormMessage state={state} />
          <Card>
            <CardHeader eyebrow={`${inst.kind === 'self-report' ? 'Self-report' : inst.kind === 'timed' ? 'Timed test' : 'Clinician-rated'} · ${inst.shortName}`} title={inst.name} description={inst.instructions} />
            <CardBody className="p-0">
              {inst.kind === 'timed' ? (
                <div className="grid gap-5 p-6 sm:grid-cols-[220px_1fr]">
                  <div>
                    <label htmlFor="seconds" className="text-[13px] font-medium text-ink-2">
                      Time (seconds)
                    </label>
                    <input
                      id="seconds"
                      name="seconds"
                      inputMode="decimal"
                      value={seconds}
                      onChange={(e) => setSeconds(e.target.value)}
                      placeholder="e.g. 12.4"
                      className="numeric mt-1.5 h-14 w-full rounded-xl border border-hair-strong bg-white/[0.03] px-4 text-[24px] text-ink outline-none focus:border-sky/60 focus:ring-2 focus:ring-sky/25"
                    />
                  </div>
                  <ul className="space-y-1.5 self-center text-[12.5px] text-ink-3">
                    {inst.bands.slice(0, 4).map((b) => (
                      <li key={b.label}>
                        <span className="numeric text-ink-2">
                          {b.min}–{b.max === 300 ? '' : Math.ceil(b.max)} s
                        </span>{' '}
                        {b.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ol className="divide-y divide-hair">
                  {inst.items.map((item, i) => (
                    <li key={item.id} className={cn('px-6 py-4', answers[i] === null && state.error ? 'bg-danger-soft/40' : '')}>
                      <fieldset>
                        <legend className="flex gap-3 text-[14px] text-ink">
                          <span className="numeric w-6 shrink-0 text-[12px] text-ink-3">{i + 1}</span>
                          <span>{item.text}</span>
                        </legend>
                        <div className={cn('mt-3 grid gap-1.5 pl-9', item.options.length <= 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5')}>
                          {item.options.map((o) => (
                            <label
                              key={o.value}
                              className={cn(
                                'flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-[12.5px] leading-snug transition-colors',
                                answers[i] === o.value ? 'glass-active border-transparent text-white' : 'border-hair-strong text-ink-2 hover:bg-white/[0.05]',
                              )}
                            >
                              <input
                                type="radio"
                                name={`r${i}`}
                                value={o.value}
                                checked={answers[i] === o.value}
                                onChange={() => setAnswers((a) => a.map((v, j) => (j === i ? o.value : v)))}
                                className="sr-only"
                              />
                              <span className={cn('numeric shrink-0 text-[11px]', answers[i] === o.value ? 'text-white/70' : 'text-ink-3')}>{o.value}</span>
                              {o.label}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
          <p className="text-[11.5px] text-ink-3">{inst.licence}</p>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          {earlyCritical ? (
            <div role="alert" className="rounded-2xl border border-danger/40 bg-danger-soft p-4">
              <div className="flex items-center gap-2 text-[13.5px] font-medium text-danger">
                <AlertTriangle className="size-4" /> Item 9 endorsed
              </div>
              <p className="mt-1.5 text-[13px] text-ink-2">
                Ask directly about suicidal thoughts and complete a risk assessment today. Saving this result raises a risk flag automatically.
              </p>
            </div>
          ) : null}
          <Card>
            <CardHeader eyebrow="Score" title={preview ? `${preview.total}${inst.unit ?? ''} · ${preview.band.label}` : inst.kind === 'timed' ? 'Enter the time' : `${answered} of ${inst.items.length} answered`} />
            <CardBody className="space-y-4">
              {inst.kind !== 'timed' ? (
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(answered / inst.items.length) * 100}%` }} />
                </div>
              ) : null}
              {preview?.subscales ? (
                <dl className="space-y-1.5 text-[12.5px]">
                  {Object.entries(preview.subscales).map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <dt className="capitalize text-ink-3">{k}</dt>
                      <dd className="numeric text-ink">
                        {v.score} · {v.band.label}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {preview?.critical.map((c) => (
                <p key={c.message} className="rounded-xl bg-caution-soft p-2.5 text-[12.5px] text-caution">
                  {c.message}
                </p>
              ))}
              <TextField name="administeredOn" label="Administered on" type="date" defaultValue={today} max={today} />
              <TextAreaField name="notes" label="Notes (optional)" rows={2} placeholder="Context: who completed it, any accommodations" />
              <SubmitButton className="w-full" disabled={!complete} pendingText="Saving…">
                Save result
              </SubmitButton>
              <p className="text-[11.5px] text-ink-3">Scored again on the server with the same engine. Results can be voided with a reason, but never edited.</p>
            </CardBody>
          </Card>
        </aside>
      </FormStateProvider>
    </form>
  );
}
