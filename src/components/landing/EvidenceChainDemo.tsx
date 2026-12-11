'use client';

import { Check, FileText, NotebookPen, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/hooks/useReducedMotion';

/**
 * The hero demonstration, a loop in four acts:
 * 1. A session note is written.
 * 2. Phrases are linked to a goal and a measure.
 * 3. The measure trend shows reliable improvement.
 * 4. A report sentence is drafted with citations, and the verifier passes it.
 * All data is fictional.
 */
const NOTE =
  'Tom prepared toast and a hot drink with two verbal prompts, down from five in August. He said he felt “less on edge” this week and used his breathing plan before the task.';
const LINKS = [
  { phrase: 'two verbal prompts', tag: 'G2', kind: 'goal' as const },
  { phrase: '“less on edge”', tag: 'GAD-7', kind: 'measure' as const },
];
const GAD = [15, 14, 12, 11, 9];

const STAGE_MS = [5200, 2600, 2800, 5200];

export function EvidenceChainDemo() {
  const [stage, setStage] = useState(0);
  const [typed, setTyped] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    let raf = 0;

    if (stage === 0) {
      const start = performance.now();
      const tick = (now: number) => {
        const n = Math.min(NOTE.length, Math.floor((now - start) / 26));
        setTyped(n);
        if (n < NOTE.length) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    const stageTimer = setTimeout(() => {
      setStage((s) => (s + 1) % 4);
      if (stage === 3) setTyped(0);
    }, STAGE_MS[stage]);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(stageTimer);
    };
  }, [stage, reduced]);

  const s = reduced ? 3 : stage;
  const shown = reduced ? NOTE.length : stage === 0 ? typed : NOTE.length;
  const linked = s >= 1;

  return (
    <div className="relative" aria-label="Animated example: a session note becomes a cited report sentence" role="img">
      {/* Note card */}
      <div className="relative rounded-2xl border border-hair bg-white/[0.03] p-5 shadow-lift">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[12px] text-ink-3">
            <NotebookPen className="size-3.5" />
            <span className="font-medium text-ink-2">Session note</span>
            <span className="numeric">S14 · 12 Nov · OT · 60 min</span>
          </div>
          <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors', s >= 1 ? 'bg-positive-soft text-positive' : 'bg-white/[0.03] text-ink-3')}>
            {s >= 1 ? 'Signed' : 'Draft'}
          </span>
        </div>
        <p className={cn('min-h-[84px] text-[14px] leading-[1.65] text-ink', stage === 0 && !reduced && 'caret')}>
          <NoteText text={NOTE.slice(0, shown)} linked={linked} />
        </p>
        <div className={cn('mt-3 flex flex-wrap gap-2 transition-all duration-500', linked ? 'opacity-100' : 'translate-y-1 opacity-0')}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2 py-1 text-[11.5px] text-accent">
            <Target className="size-3" /> G2 · Prepares a simple meal independently
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-info/25 bg-info-soft px-2 py-1 text-[11.5px] text-info">
            <span className="numeric">M4</span> GAD-7 linked
          </span>
        </div>
      </div>

      {/* Measure card */}
      <div
        className={cn(
          'relative z-10 -mt-3 ml-8 mr-[-8px] rounded-2xl border border-hair bg-white/[0.03] p-4 shadow-lift transition-all duration-700 sm:ml-16',
          s >= 2 ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-ink-2">GAD-7 · five administrations</span>
          <span className="numeric text-ink-3">15 → 9</span>
        </div>
        <MiniTrend values={GAD} play={s >= 2} />
        <div className="flex items-center gap-2 text-[12px] text-positive">
          <Check className="size-3.5" />
          Reliable improvement: Δ −6 ≥ 4 (NHS Talking Therapies criterion)
        </div>
      </div>

      {/* Report card */}
      <div
        className={cn(
          'relative z-20 -mt-3 mr-6 rounded-2xl border border-hair bg-white/[0.03] p-5 shadow-lift transition-all duration-700 sm:mr-14',
          s >= 3 ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
        <div className="mb-2 flex items-center gap-2 text-[12px] text-ink-3">
          <FileText className="size-3.5" />
          <span className="font-medium text-ink-2">Progress report · draft</span>
        </div>
        <p className="display text-[16.5px] leading-[1.55]">
          Tom now prepares a simple meal with two verbal prompts <Cite k="S14" /> compared with five at baseline <Cite k="S3" />. Anxiety
          symptoms show reliable improvement on the GAD-7, from 15 to 9 <Cite k="M4" />.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hair pt-3 text-[11.5px] text-ink-3">
          <span className="inline-flex items-center gap-1.5 text-positive">
            <Check className="size-3.5" /> Verified
          </span>
          <span className="numeric">3 claims · 3 cited · 0 unknown keys</span>
          <span className="numeric">Language: 0 issues</span>
        </div>
      </div>
    </div>
  );
}

function NoteText({ text, linked }: { text: string; linked: boolean }) {
  if (!linked) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let rest = text;
  let key = 0;
  for (const link of LINKS) {
    const i = rest.indexOf(link.phrase);
    if (i === -1) continue;
    parts.push(rest.slice(0, i));
    parts.push(
      <mark
        key={key++}
        className={cn(
          'rounded-[3px] px-0.5 text-ink transition-colors duration-500',
          link.kind === 'goal' ? 'bg-accent-soft shadow-[inset_0_-2px_0_var(--accent)]' : 'bg-info-soft shadow-[inset_0_-2px_0_var(--info)]',
        )}
      >
        {link.phrase}
      </mark>,
    );
    rest = rest.slice(i + link.phrase.length);
  }
  parts.push(rest);
  return <>{parts}</>;
}

function Cite({ k }: { k: string }) {
  return (
    <span className="numeric mx-0.5 inline-flex -translate-y-px items-center rounded border border-hair-strong bg-white/[0.03] px-1 text-[10.5px] font-medium text-ink-2 align-middle">
      {k}
    </span>
  );
}

function MiniTrend({ values, play }: { values: number[]; play: boolean }) {
  const w = 300;
  const h = 70;
  // Scaled to the series range, so the change reads clearly.
  const lo = 7;
  const hi = 19;
  const x = (i: number) => 8 + (i * (w - 16)) / (values.length - 1);
  // Higher scores sit lower, so improvement rises.
  const yy = (v: number) => 6 + ((v - lo) / (hi - lo)) * (h - 12);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${yy(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="my-2 h-[70px] w-full" aria-hidden>
      {/* Reliable change envelope: baseline 15 ± 4. Points outside it are real change. */}
      <rect x="0" y={yy(11)} width={w} height={yy(19) - yy(11)} className="fill-ink" opacity="0.045" />
      <line x1="0" x2={w} y1={yy(11)} y2={yy(11)} stroke="currentColor" strokeDasharray="2 4" className="text-ink-3" opacity="0.6" />
      {play ? (
        <path d={d} fill="none" stroke="var(--positive)" strokeWidth="2" strokeLinecap="round" className="draw-line" style={{ ['--len' as string]: 400 }} />
      ) : null}
      {play
        ? values.map((v, i) => (
            <circle key={i} cx={x(i)} cy={yy(v)} r="3" className={i === values.length - 1 ? 'fill-positive' : 'fill-ink-2'} style={{ opacity: 0, animation: `fade .3s ease ${0.2 + i * 0.25}s forwards` }} />
          ))
        : null}
    </svg>
  );
}
