'use client';

import { useMemo, useState } from 'react';
import { lintClinicalText, lintSummary, type LintFinding } from '@/domain/compliance/language';
import { cn } from '@/lib/cn';

const SAMPLE =
  'The patient is wheelchair-bound and suffers from chronic pain. He was non-compliant with his home program but made significant progress in therapy. With more treatment he will definitely become independent.';

const SEV = {
  block: { label: 'Blocks sign-off', mark: 'bg-danger-soft shadow-[inset_0_-2px_0_var(--danger)]', dot: 'bg-danger', text: 'text-danger' },
  warn: { label: 'Warning', mark: 'bg-caution-soft shadow-[inset_0_-2px_0_var(--caution)]', dot: 'bg-caution', text: 'text-caution' },
  info: { label: 'Consider', mark: 'bg-info-soft shadow-[inset_0_-2px_0_var(--info)]', dot: 'bg-info', text: 'text-info' },
} as const;

export function LanguageLintDemo() {
  const [text, setText] = useState(SAMPLE);
  const findings = useMemo(() => lintClinicalText(text), [text]);
  const summary = lintSummary(findings);

  const applyFix = (f: LintFinding) => {
    if (!f.suggestion || f.suggestion.includes('…') || f.suggestion.includes('/') || f.suggestion.includes('(')) return;
    setText((t) => t.slice(0, f.start) + f.suggestion + t.slice(f.end));
  };

  return (
    <div className="grid gap-6 rounded-2xl border border-hair bg-white/[0.03] p-6 md:grid-cols-[1.1fr_1fr] md:p-8">
      <div>
        <label htmlFor="lint-input" className="eyebrow">
          Try it: edit the note
        </label>
        <textarea
          id="lint-input"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1200))}
          rows={5}
          className="mt-3 w-full resize-none rounded-2xl border border-hair-strong bg-white/[0.035] p-4 text-[14px] leading-relaxed text-ink outline-none focus:border-sky/60 focus:ring-2 focus:ring-sky/25"
        />
        <div className="mt-4 rounded-2xl border border-hair bg-white/[0.035] p-4 text-[14px] leading-[1.75] text-ink" aria-label="Annotated preview">
          <Annotated text={text} findings={findings} />
        </div>
        <div className="mt-3 flex gap-4 text-[12px] text-ink-3">
          {(['block', 'warn', 'info'] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', SEV[s].dot)} />
              <span className="numeric text-ink-2">{summary[s]}</span> {SEV[s].label.toLowerCase()}
            </span>
          ))}
        </div>
      </div>
      <ul className="scrollbar-thin max-h-[440px] space-y-2.5 overflow-y-auto pr-1" aria-live="polite">
        {findings.length === 0 ? (
          <li className="rounded-2xl border border-positive/30 bg-positive-soft p-4 text-[13.5px] text-positive">
            Clean. Person-first, quantified and defensible.
          </li>
        ) : null}
        {findings.map((f) => {
          const fixable = Boolean(f.suggestion) && !/[…/(]/.test(f.suggestion ?? '');
          return (
            <li key={`${f.ruleId}-${f.start}`} className="rounded-2xl border border-hair p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className={cn('text-[11px] font-medium uppercase tracking-[0.08em]', SEV[f.severity].text)}>{SEV[f.severity].label}</span>
                <span className="numeric text-[11px] text-ink-3">{f.ruleId}</span>
              </div>
              <p className="mt-1.5 text-[13px] text-ink">
                <span className="font-medium">“{f.match}”</span>: {f.message}
              </p>
              {f.suggestion ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-[12px] text-ink-3">
                    Try: <span className="text-ink-2">{f.suggestion}</span>
                  </span>
                  {fixable ? (
                    <button onClick={() => applyFix(f)} className="shrink-0 rounded-full border border-hair-strong px-2 py-1 text-[11.5px] font-medium text-ink-2 hover:bg-white/[0.05]">
                      Apply
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Annotated({ text, findings }: { text: string; findings: LintFinding[] }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const f of findings) {
    if (f.start < at) continue;
    out.push(text.slice(at, f.start));
    out.push(
      <mark key={`${f.ruleId}-${f.start}`} className={cn('rounded-[3px] px-0.5 text-ink', SEV[f.severity].mark)} title={f.message}>
        {text.slice(f.start, f.end)}
      </mark>,
    );
    at = f.end;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}
