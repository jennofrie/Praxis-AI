'use client';

import { useActionState, useMemo, useState, useTransition } from 'react';
import { AlertTriangle, Check, Download, Loader2, Lock, Pencil, Save, ShieldCheck } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { FormMessage, FormStateProvider, SubmitButton } from '@/components/ui/form-kit';
import { CITATION, sentences, type EvidenceItem, type ReportSection } from '@/domain/evidence';
import { PLACEHOLDER } from '@/domain/report-drafting';
import type { ReportCheck } from '@/domain/report-check';
import { saveReport, signReport } from '@/server/reports/actions';
import { cn } from '@/lib/cn';

interface Props {
  id: string;
  signed: boolean;
  sections: ReportSection[];
  pack: EvidenceItem[];
  check: ReportCheck | null;
  isAuthor: boolean;
  provenance: { provider: string | null; model: string | null; routing?: string; fallbackReason?: string | null };
}

const KIND_LABEL: Record<EvidenceItem['kind'], string> = {
  participant: 'Participant',
  funding: 'Funding',
  goal: 'Goals',
  session: 'Sessions',
  measure: 'Measures',
  risk: 'Risks',
};

export function ReportStudio({ id, signed, sections: initial, pack, check: initialCheck, isAuthor, provenance }: Props) {
  const [sections, setSections] = useState(initial);
  const [check, setCheck] = useState<ReportCheck | null>(initialCheck);
  const [editing, setEditing] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [signState, signAction] = useActionState(signReport, {});
  const [attested, setAttested] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const byKey = useMemo(() => new Map(pack.map((p) => [p.key, p])), [pack]);
  const isSigned = signed || Boolean(signState.ok);
  const readOnly = isSigned || !isAuthor;

  const save = () =>
    startSaving(async () => {
      const res = await saveReport({ id, sections });
      if (res.ok && res.check) {
        setCheck(res.check);
        setDirty(false);
        setSaveError(null);
        setEditing(null);
      } else setSaveError(res.error ?? 'Could not save.');
    });

  const unknown = new Set(check?.verify.unknownCitations.map((u) => `${u.section}:${u.key}`));
  const badNumbers = new Map((check?.verify.unsupportedNumbers ?? []).map((u) => [u.sentence, u.numbers]));
  const uncited = new Set(check?.verify.uncitedClaims.map((u) => u.sentence));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        {sections.map((s) => (
          <Card key={s.id} id={`section-${s.id}`}>
            <CardHeader
              title={s.heading}
              action={
                !readOnly ? (
                  editing === s.id ? (
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Done
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setEditing(s.id)} aria-label={`Edit ${s.heading}`}>
                      <Pencil /> Edit
                    </Button>
                  )
                ) : null
              }
            />
            <CardBody>
              {editing === s.id ? (
                <div className="space-y-2">
                  <textarea
                    aria-label={`${s.heading} text`}
                    value={s.body}
                    onChange={(e) => {
                      const body = e.target.value;
                      setSections((cur) => cur.map((x) => (x.id === s.id ? { ...x, body } : x)));
                      setDirty(true);
                    }}
                    rows={Math.max(5, Math.ceil(s.body.length / 90))}
                    className="w-full rounded-md border border-line-strong bg-bg p-3 text-[14px] leading-relaxed text-ink outline-none focus:border-ink/40 focus:ring-4 focus:ring-accent/12"
                  />
                  <p className="text-[12px] text-ink-3">Cite evidence with its key in square brackets, for example [S3]. Replace every “[Clinician to complete …]”.</p>
                </div>
              ) : (
                <p className="display text-[16px] leading-[1.75] text-ink">
                  {s.body.trim() ? (
                    sentences(s.body).map((sentence, i) => {
                      const nums = badNumbers.get(sentence);
                      return (
                        <span
                          key={i}
                          className={cn(
                            nums && 'rounded-[3px] bg-danger-soft shadow-[inset_0_-2px_0_var(--danger)]',
                            !nums && uncited.has(sentence) && 'underline decoration-caution decoration-dotted decoration-2 underline-offset-4',
                          )}
                          title={nums ? `Not found in the cited evidence: ${nums.join(', ')}` : uncited.has(sentence) ? 'Factual sentence without a citation' : undefined}
                        >
                          <Sentence text={sentence} sectionId={s.id} byKey={byKey} unknown={unknown} onFocusKey={setFocusKey} />{' '}
                        </span>
                      );
                    })
                  ) : (
                    <span className="text-ink-3">Empty section.</span>
                  )}
                </p>
              )}
            </CardBody>
          </Card>
        ))}
      </div>

      <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
        <Card>
          <CardHeader
            eyebrow="Verification"
            title={isSigned ? 'Signed and locked' : check?.canSign ? 'Ready to sign' : 'Needs attention'}
            action={isSigned ? <Lock className="size-4 text-positive" /> : check?.canSign ? <ShieldCheck className="size-5 text-positive" /> : <AlertTriangle className="size-5 text-caution" />}
          />
          <CardBody className="space-y-4 text-[13px]">
            {check ? (
              <>
                <dl className="grid grid-cols-2 gap-3">
                  <Metric label="Citations" value={`${check.verify.citationCount}`} sub={`${check.verify.usedKeys.length} items used`} />
                  <Metric label="Claims cited" value={`${Math.round(check.verify.coverage * 100)}%`} sub={`${check.verify.citedClaimSentences}/${check.verify.claimSentences}`} />
                </dl>
                {check.blockers.length ? (
                  <div>
                    <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-danger">Blocking sign-off</div>
                    <ul className="space-y-1">
                      {check.blockers.map((b) => (
                        <li key={b} className="flex gap-2 text-ink-2">
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-danger" />
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-positive">
                    <Check className="size-4" /> Every citation resolves and every figure is in its cited evidence.
                  </p>
                )}
                {check.warnings.length ? (
                  <div>
                    <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-caution">Review</div>
                    <ul className="space-y-1">
                      {check.warnings.map((w) => (
                        <li key={w} className="flex gap-2 text-ink-2">
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-caution" />
                          {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {check.lint.findings.filter((f) => f.severity !== 'info').length ? (
                  <ul className="space-y-1 border-t border-line pt-3 text-[12.5px]">
                    {check.lint.findings
                      .filter((f) => f.severity !== 'info')
                      .slice(0, 6)
                      .map((f) => (
                        <li key={`${f.section}-${f.start}`} className="text-ink-2">
                          <span className={f.severity === 'block' ? 'font-semibold text-danger' : 'font-semibold text-caution'}>“{f.match}”</span> {f.message}
                        </li>
                      ))}
                  </ul>
                ) : null}
                {check.s34 ? (
                  <div className="border-t border-line pt-3">
                    <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-3">§34(1) coverage</div>
                    <ul className="space-y-1">
                      {check.s34.map((c) => (
                        <li key={c.criterion} className="flex items-center justify-between gap-2 text-[12.5px]">
                          <span className="text-ink-2">
                            ({c.criterion}) {c.short}
                          </span>
                          <Badge tone={c.covered ? 'positive' : c.discussed ? 'caution' : 'neutral'}>{c.covered ? c.evidenceKeys.join(' ') : c.discussed ? 'uncited' : 'missing'}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-ink-3">Not yet checked.</p>
            )}
            {!readOnly ? (
              <div className="space-y-2 border-t border-line pt-4">
                {saveError ? <p className="text-danger">{saveError}</p> : null}
                <Button variant="secondary" className="w-full" onClick={save} disabled={!dirty || saving}>
                  {saving ? <Loader2 className="animate-spin" /> : <Save />} {dirty ? 'Save and re-verify' : 'Saved'}
                </Button>
              </div>
            ) : null}
          </CardBody>
        </Card>

        {!isSigned && isAuthor ? (
          <Card>
            <CardHeader eyebrow="Sign-off" title="Sign and lock" />
            <CardBody>
              <form action={signAction} className="space-y-3">
                <FormStateProvider state={signState}>
                  <FormMessage state={signState} />
                  <input type="hidden" name="id" value={id} />
                  <label className="flex gap-2.5 text-[12.5px] text-ink-2">
                    <input type="checkbox" name="attest" checked={attested} onChange={(e) => setAttested(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
                    I have reviewed this report in full. It reflects my clinical judgement, every cited fact is supported by the record, and I take professional responsibility for it.
                  </label>
                  <SubmitButton className="w-full" disabled={!attested || dirty || !check?.canSign} pendingText="Signing…">
                    <Lock /> Sign report
                  </SubmitButton>
                  {dirty ? <p className="text-center text-[12px] text-caution">Save your edits first.</p> : null}
                </FormStateProvider>
              </form>
            </CardBody>
          </Card>
        ) : null}

        <Card>
          <CardBody className="space-y-2">
            {signState.ok ? <p className="rounded-md bg-positive-soft px-3 py-2 text-[12.5px] text-positive">{signState.message}</p> : null}
            <ButtonLink href={`/app/reports/${id}/pdf`} variant={isSigned ? 'primary' : 'secondary'} className="w-full" target="_blank">
              <Download /> {isSigned ? 'Download signed PDF' : 'Preview draft PDF'}
            </ButtonLink>
            <p className="text-[11.5px] text-ink-3">
              Drafted {provenance.provider === 'offline' ? 'by the offline engine' : `with ${provenance.model}`}. {provenance.routing}
              {provenance.fallbackReason ? ` (Cloud error: ${provenance.fallbackReason})` : ''}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="Evidence pack" title={`${pack.length} items`} description="Built from the record when the draft was created. Hover a citation to preview it." />
          <CardBody className="scrollbar-thin max-h-[480px] space-y-4 overflow-y-auto">
            {(Object.keys(KIND_LABEL) as EvidenceItem['kind'][]).map((kind) => {
              const items = pack.filter((p) => p.kind === kind);
              if (!items.length) return null;
              return (
                <div key={kind}>
                  <div className="eyebrow mb-1.5">{KIND_LABEL[kind]}</div>
                  <ul className="space-y-1.5">
                    {items.map((p) => (
                      <li
                        key={p.key}
                        id={`ev-${p.key}`}
                        className={cn(
                          'rounded-md border p-2 text-[12.5px] transition-colors',
                          focusKey === p.key ? 'border-accent bg-accent-soft' : check?.verify.usedKeys.includes(p.key) ? 'border-line bg-surface' : 'border-dashed border-line opacity-70',
                        )}
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="numeric shrink-0 font-medium text-ink">{p.key}</span>
                          <span className="truncate text-ink-2">{p.title}</span>
                        </div>
                        {focusKey === p.key ? <p className="mt-1 text-ink-2">{p.text}</p> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md bg-surface-2/60 p-2.5">
      <dt className="text-[11.5px] text-ink-3">{label}</dt>
      <dd className="numeric text-[18px] text-ink">{value}</dd>
      <dd className="text-[11px] text-ink-3">{sub}</dd>
    </div>
  );
}

function Sentence({
  text,
  sectionId,
  byKey,
  unknown,
  onFocusKey,
}: {
  text: string;
  sectionId: string;
  byKey: Map<string, EvidenceItem>;
  unknown: Set<string>;
  onFocusKey: (k: string | null) => void;
}) {
  // Tokenise citations and placeholders so each renders as a chip.
  const parts: React.ReactNode[] = [];
  const re = new RegExp(`${CITATION.source}|${PLACEHOLDER.source}`, 'g');
  let at = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    parts.push(text.slice(at, i));
    if (m[1]) {
      const key = m[1];
      const item = byKey.get(key);
      const bad = !item || unknown.has(`${sectionId}:${key}`);
      parts.push(
        <button
          key={`${i}-${key}`}
          type="button"
          onMouseEnter={() => onFocusKey(key)}
          onFocus={() => onFocusKey(key)}
          onClick={() => {
            onFocusKey(key);
            document.getElementById(`ev-${key}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }}
          title={item ? `${item.title}: ${item.text}` : 'This key is not in the evidence pack'}
          className={cn(
            'numeric mx-0.5 inline-flex -translate-y-px items-center rounded border px-1 align-middle text-[10.5px] font-medium',
            bad ? 'border-danger bg-danger-soft text-danger' : 'border-line-strong bg-surface-2 text-ink-2 hover:border-accent hover:text-accent',
          )}
        >
          {key}
        </button>,
      );
    } else {
      parts.push(
        <mark key={`${i}-ph`} className="rounded bg-caution-soft px-1 font-sans text-[13px] text-caution">
          {m[0]}
        </mark>,
      );
    }
    at = i + m[0].length;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}
