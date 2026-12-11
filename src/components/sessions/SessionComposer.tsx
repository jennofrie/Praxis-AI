'use client';

import { useActionState, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, Loader2, Lock, ShieldCheck, Wand2 } from 'lucide-react';
import { structureNote, type StructureResult } from '@/server/ai/features/structure-note';
import { getInstrument } from '@/domain/measures/registry';
import { FormMessage, FormStateProvider, SelectField, SubmitButton, TextField } from '@/components/ui/form-kit';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { lintClinicalText, lintSummary } from '@/domain/compliance/language';
import { computeBillingLine, formatMoney, parseMoneyToCents, priceLimitFor, type Remoteness } from '@/domain/pricing';
import { SESSION_MODES } from '@/domain/ndis';
import { saveSession } from '@/server/sessions/actions';
import type { SupportItem } from '@/server/catalogue';
import type { SessionDetail } from '@/server/sessions/queries';
import { cn } from '@/lib/cn';

export interface ComposerParticipant {
  id: string;
  name: string;
  remoteness: Remoteness;
}

export interface ComposerGoal {
  id: string;
  label: string;
  title: string;
}

interface Props {
  participants: ComposerParticipant[];
  participantId: string | null;
  goals: ComposerGoal[];
  supportItems: SupportItem[];
  discipline: string;
  today: string;
  session?: SessionDetail;
}

const DURATIONS = [30, 45, 60, 90];

export function SessionComposer({ participants, participantId, goals, supportItems, discipline, today, session }: Props) {
  const router = useRouter();
  const [state, formAction] = useActionState(saveSession, {});
  const values = state.values;
  const [note, setNote] = useState(values?.note ?? session?.note ?? '');
  const [soapOpen, setSoapOpen] = useState(Boolean(session?.soap));
  const [soap, setSoap] = useState({
    s: values?.soapS ?? session?.soap?.s ?? '',
    o: values?.soapO ?? session?.soap?.o ?? '',
    a: values?.soapA ?? session?.soap?.a ?? '',
    p: values?.soapP ?? session?.soap?.p ?? '',
  });
  const [duration, setDuration] = useState<number>(Number(values?.durationMinutes ?? session?.durationMinutes ?? 60));
  const [billable, setBillable] = useState(values ? values.billable === 'on' : (session?.billable ?? true));
  const defaultItem = session?.supportItemCode ?? supportItems.find((i) => i.discipline === discipline)?.code ?? supportItems[0]?.code ?? '';
  const [itemCode, setItemCode] = useState(values?.supportItemCode ?? defaultItem);
  const [rate, setRate] = useState(values?.rate ?? (session?.rateCents ? (session.rateCents / 100).toFixed(2) : ''));
  const [attested, setAttested] = useState(false);
  const [selectedGoals, setSelectedGoals] = useState<string[]>(() =>
    values ? (values.goalIds ?? '').split(',').filter(Boolean) : (session?.goalIds ?? []),
  );
  const [aiStructured, setAiStructured] = useState(Boolean(session?.aiStructured));
  const [structure, setStructure] = useState<StructureResult | null>(null);
  const [structuring, startStructuring] = useTransition();

  const runStructurer = () => {
    if (!participantId) return;
    startStructuring(async () => {
      const res = await structureNote({ participantId, note });
      setStructure(res);
      if (res.ok && res.data) {
        setSoap(res.data.soap);
        setSoapOpen(true);
        setAiStructured(true);
        setSelectedGoals((g) => [...new Set([...g, ...res.data!.goalLinks.map((l) => l.goalId)])]);
      }
    });
  };

  const participant = participants.find((p) => p.id === participantId);
  const item = supportItems.find((i) => i.code === itemCode);
  const limit = item && participant ? priceLimitFor(item, participant.remoteness) : null;
  const rateCents = rate ? parseMoneyToCents(rate) : limit;
  const line = useMemo(() => {
    if (!limit || !rateCents || !duration) return null;
    try {
      return computeBillingLine({ minutes: duration, rateCents, priceLimitCents: limit });
    } catch {
      return null;
    }
  }, [limit, rateCents, duration]);

  const fullText = [note, soap.s, soap.o, soap.a, soap.p].join('\n');
  const findings = useMemo(() => lintClinicalText(fullText), [fullText]);
  const summary = lintSummary(findings);
  // This component renders its own provider, so it reads errors from the action state directly.
  const fe = state.fieldErrors ?? {};
  const noteError = fe.note;
  const participantError = fe.participantId;
  const durationError = fe.durationMinutes;
  const itemError = fe.supportItemCode;
  const rateError = fe.rate;

  return (
    <form action={formAction} noValidate className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <FormStateProvider state={state}>
        <div className="space-y-6">
          <FormMessage state={state} />
          {session ? <input type="hidden" name="id" value={session.id} /> : null}
          <input type="hidden" name="aiStructured" value={aiStructured ? '1' : ''} />

          <Card>
            <CardHeader eyebrow="Session" title="Who, when and how" />
            <CardBody className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field id="f-participantId" label="Participant" className="sm:col-span-2" error={participantError}>
                <Select
                  id="f-participantId"
                  name="participantId"
                  value={participantId ?? ''}
                  disabled={Boolean(session)}
                  onChange={(e) => router.push(`/app/sessions/new?participant=${e.target.value}`)}
                >
                  <option value="" disabled>
                    Choose a participant…
                  </option>
                  {participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {session ? <input type="hidden" name="participantId" value={session.participantId} /> : null}
              <TextField name="sessionDate" label="Date" type="date" defaultValue={session?.sessionDate ?? today} max={today} />
              <TextField name="startTime" label="Start" type="time" defaultValue={session?.startTime ?? ''} />
              <div className="sm:col-span-2">
                <Field id="f-durationMinutes" label="Duration (minutes)" error={durationError}>
                  <div className="flex gap-1.5">
                    {DURATIONS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDuration(d)}
                        className={cn('h-10 flex-1 rounded-full border text-[13px]', duration === d ? 'glass-active border-transparent text-white' : 'border-hair-strong text-ink-2 hover:bg-white/[0.05]')}
                      >
                        {d}
                      </button>
                    ))}
                    <input
                      id="f-durationMinutes"
                      name="durationMinutes"
                      type="number"
                      min={5}
                      max={600}
                      value={duration || ''}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="h-10 w-20 rounded-full border border-hair-strong bg-white/[0.03] px-2 text-center text-sm"
                      aria-label="Custom duration in minutes"
                    />
                  </div>
                </Field>
              </div>
              <SelectField name="mode" label="Mode" defaultValue={session?.mode ?? 'face_to_face'} options={Object.entries(SESSION_MODES).map(([value, label]) => ({ value, label }))} />
              <TextField name="location" label="Location" defaultValue={session?.location ?? ''} placeholder="Home, clinic, school…" />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Clinical note"
              title="What happened"
              description="Write naturally. Praxis checks language as you type; a signed note is locked."
              action={
                <button
                  type="button"
                  onClick={runStructurer}
                  disabled={!participantId || structuring || note.trim().length < 20}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hair-strong px-3 text-[12.5px] font-medium text-ink-2 transition-colors hover:bg-white/[0.05] disabled:opacity-50"
                >
                  {structuring ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
                  Structure note
                </button>
              }
            />
            <CardBody className="space-y-4">
              <Field id="f-note" label="Session note" error={noteError}>
                <Textarea
                  id="f-note"
                  name="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={9}
                  placeholder="Observations, what the participant did, assistance needed, their words, outcomes against goals, plan for next session…"
                  aria-invalid={Boolean(noteError)}
                />
              </Field>
              {structure ? <StructurerPanel result={structure} participantId={participantId} /> : null}
              <button type="button" onClick={() => setSoapOpen((o) => !o)} className="text-[13px] font-medium text-ink-2 hover:text-ink">
                {soapOpen ? '− Hide SOAP structure' : '+ Structure as SOAP'}
              </button>
              {soapOpen ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ['s', 'soapS', 'Subjective', 'What the participant and others reported'],
                      ['o', 'soapO', 'Objective', 'What you observed and measured'],
                      ['a', 'soapA', 'Assessment', 'Your clinical interpretation, linked to goals'],
                      ['p', 'soapP', 'Plan', 'Next steps, home program, review date'],
                    ] as const
                  ).map(([k, name, label, ph]) => (
                    <Field key={k} id={`f-${name}`} label={label}>
                      <Textarea id={`f-${name}`} name={name} rows={4} value={soap[k]} onChange={(e) => setSoap((s) => ({ ...s, [k]: e.target.value }))} placeholder={ph} />
                    </Field>
                  ))}
                </div>
              ) : (
                (['soapS', 'soapO', 'soapA', 'soapP'] as const).map((n, i) => <input key={n} type="hidden" name={n} value={soap[(['s', 'o', 'a', 'p'] as const)[i]!]} />)
              )}
            </CardBody>
          </Card>

          {goals.length ? (
            <Card>
              <CardHeader eyebrow="Goals" title="Goals addressed" description="Linked goals become evidence for progress reports." />
              <CardBody className="flex flex-wrap gap-2">
                {goals.map((g) => {
                  const checked = selectedGoals.includes(g.id);
                  return (
                    <label key={g.id} className="group cursor-pointer">
                      <input
                        type="checkbox"
                        name="goalIds"
                        value={g.id}
                        checked={checked}
                        onChange={(e) => setSelectedGoals((cur) => (e.target.checked ? [...cur, g.id] : cur.filter((x) => x !== g.id)))}
                        className="peer sr-only"
                      />
                      <span className="inline-flex items-center gap-2 rounded-xl border border-hair-strong px-3 py-2 text-[13px] text-ink-2 transition-colors peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                        <span className="numeric text-[11px] text-ink-3">{g.label}</span>
                        {g.title}
                      </span>
                    </label>
                  );
                })}
              </CardBody>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <Card>
            <CardHeader eyebrow="Compliance Guard" title={findings.length === 0 ? 'Language is clean' : `${findings.length} suggestion${findings.length > 1 ? 's' : ''}`} />
            <CardBody className="space-y-2.5">
              {findings.length === 0 ? (
                <p className="flex items-center gap-2 text-[13px] text-positive">
                  <ShieldCheck className="size-4" /> Person-first and quantified.
                </p>
              ) : (
                <>
                  <div className="flex gap-3 text-[12px] text-ink-3">
                    <span className={cn(summary.block && 'font-medium text-danger')}>{summary.block} blocking</span>
                    <span>{summary.warn} warnings</span>
                    <span>{summary.info} to consider</span>
                  </div>
                  <ul className="scrollbar-thin max-h-72 space-y-2 overflow-y-auto">
                    {findings.map((f) => (
                      <li key={`${f.ruleId}-${f.start}`} className="rounded-xl border border-hair p-2.5 text-[12.5px]">
                        <span className={cn('font-medium', f.severity === 'block' ? 'text-danger' : f.severity === 'warn' ? 'text-caution' : 'text-info')}>“{f.match}”</span>{' '}
                        <span className="text-ink-2">{f.message}</span>
                        {f.suggestion ? <div className="mt-1 text-ink-3">Try: {f.suggestion}</div> : null}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader eyebrow="Billing" title={billable && line ? formatMoney(line.amountCents) : billable ? 'Billable' : 'Not billable'} />
            <CardBody className="space-y-4">
              <label className="flex items-center justify-between gap-3 text-[13px] text-ink-2">
                Billable session
                <input type="checkbox" name="billable" checked={billable} onChange={(e) => setBillable(e.target.checked)} className="size-4 accent-[var(--accent)]" />
              </label>
              {billable ? (
                <>
                  <Field id="f-supportItemCode" label="Support item" error={itemError}>
                    <Select id="f-supportItemCode" name="supportItemCode" value={itemCode} onChange={(e) => setItemCode(e.target.value)}>
                      {supportItems.map((i) => (
                        <option key={i.code} value={i.code}>
                          {i.code} · {i.name.replace('Assessment, Recommendation, Therapy or Training – ', '')}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field id="f-rate" label="Hourly rate" hint={limit ? `Price limit for this participant: ${formatMoney(limit)}` : undefined} error={rateError}>
                    <input
                      id="f-rate"
                      name="rate"
                      inputMode="decimal"
                      value={rate}
                      placeholder={limit ? (limit / 100).toFixed(2) : ''}
                      onChange={(e) => setRate(e.target.value)}
                      className="h-10 w-full rounded-full border border-hair-strong bg-white/[0.03] px-3 text-sm"
                    />
                  </Field>
                  {line ? (
                    <div className="rounded-xl bg-white/[0.03] p-3 text-[12.5px] text-ink-2">
                      <span className="numeric">{line.hours.toFixed(2)} h</span> × <span className="numeric">{formatMoney(rateCents ?? 0)}</span> ={' '}
                      <span className="numeric font-medium text-ink">{formatMoney(line.amountCents)}</span>
                      {line.overLimit ? <div className="mt-1 font-medium text-danger">Above the price limit. This cannot be saved.</div> : null}
                    </div>
                  ) : null}
                  {item ? <p className="text-[11.5px] text-ink-3">{item.sourceNote}</p> : null}
                </>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-3">
              <label className="flex gap-2.5 text-[12.5px] text-ink-2">
                <input type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
                I confirm this note is an accurate record of the session. I understand that signing locks it, and corrections become amendments.
              </label>
              <SubmitButton name="intent" value="sign" className="w-full" disabled={!attested || summary.block > 0 || !participantId} pendingText="Signing…">
                <Lock /> Sign and lock
              </SubmitButton>
              <SubmitButton name="intent" value="draft" variant="secondary" className="w-full" disabled={!participantId} pendingText="Saving…">
                Save draft
              </SubmitButton>
              {summary.block > 0 ? <p className="text-center text-[12px] text-danger">Resolve blocking language to sign.</p> : null}
            </CardBody>
          </Card>
        </aside>
      </FormStateProvider>
    </form>
  );
}

function StructurerPanel({ result, participantId }: { result: StructureResult; participantId: string | null }) {
  if (!result.ok) return <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12.5px] text-danger">{result.error}</p>;
  const d = result.data!;
  return (
    <div className="space-y-2 rounded-2xl border border-hair bg-white/[0.03] p-3 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2 text-ink-2">
        <Wand2 className="size-3.5" />
        <span className="font-medium text-ink">Structured {result.provider === 'offline' ? 'offline' : `with ${result.model}`}</span>
        <span className="text-ink-3">· {result.routing}</span>
      </div>
      <p className="text-ink-3">Review the SOAP sections below before signing. Nothing has been saved yet.</p>
      {result.injectionFlags?.length ? (
        <p className="flex items-center gap-1.5 text-caution">
          <AlertTriangle className="size-3.5" /> The note contains text that looks like instructions to an AI. It was treated as data and ignored.
        </p>
      ) : null}
      {d.suggestedMeasures.length ? (
        <p className="text-ink-2">
          Suggested measures:{' '}
          {d.suggestedMeasures.map((m, i) => (
            <span key={m}>
              {i ? ', ' : ''}
              <Link className="font-medium underline" href={`/app/measures/new?participant=${participantId}&instrument=${m}`} target="_blank">
                {getInstrument(m).shortName}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {d.riskCues.length ? (
        <div className="rounded-xl border border-danger/30 bg-danger-soft p-2.5">
          <div className="font-medium text-danger">Possible risk in this note</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-2">
            {d.riskCues.map((r) => (
              <li key={r.text}>
                <span className="font-medium">{r.severity}:</span> “{r.text}”
              </li>
            ))}
          </ul>
          <Link className="mt-1.5 inline-block font-medium text-danger underline" href={`/app/participants/${participantId}/safety`} target="_blank">
            Review in the risk register
          </Link>
        </div>
      ) : null}
    </div>
  );
}
