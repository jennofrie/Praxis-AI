'use client';

import { useMemo, useState } from 'react';
import { assessChange } from '@/domain/measures/change';
import { getInstrument } from '@/domain/measures/registry';
import { bandFor } from '@/domain/measures/scoring';
import type { InstrumentId } from '@/domain/measures/types';
import { cn } from '@/lib/cn';

const CHOICES: { id: InstrumentId; base: number; curr: number }[] = [
  { id: 'phq9', base: 18, curr: 13 },
  { id: 'gad7', base: 15, curr: 9 },
  { id: 'k10', base: 31, curr: 24 },
  { id: 'barthel', base: 55, curr: 70 },
  { id: 'tug', base: 18.5, curr: 15.2 },
];

export function ChangeExplorer() {
  const [id, setId] = useState<InstrumentId>('phq9');
  const preset = CHOICES.find((c) => c.id === id)!;
  const [vals, setVals] = useState<Record<string, [number, number]>>({});
  const [base, curr] = vals[id] ?? [preset.base, preset.curr];
  const inst = getInstrument(id);
  const step = id === 'tug' ? 0.1 : id === 'barthel' ? 5 : 1;
  const max = id === 'tug' ? 40 : inst.max;
  const min = id === 'tug' ? 4 : inst.min;

  const change = useMemo(() => assessChange(inst, { total: base }, { total: curr }), [inst, base, curr]);
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  // Contiguous segments: each band runs to where the next begins, so integer bands (0–4, 5–9) leave no gaps.
  const bands = inst.bands
    .map((b, i, all) => ({ ...b, lo: Math.max(i === 0 ? min : b.min, min), hi: Math.min(i === all.length - 1 ? max : all[i + 1]!.min, max) }))
    .filter((b) => b.hi > b.lo);
  const rc = inst.reliableChange.value;

  const set = (which: 0 | 1, v: number) => setVals((s) => ({ ...s, [id]: which === 0 ? [v, curr] : [base, v] }));

  return (
    <div className="rounded-2xl border border-hair bg-white/[0.03] p-6 md:p-8">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Instrument">
        {CHOICES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === id}
            onClick={() => setId(c.id)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors',
              c.id === id ? 'glass-active border-transparent text-white' : 'border-hair-strong text-ink-2 hover:bg-white/[0.05]',
            )}
          >
            {getInstrument(c.id).shortName}
          </button>
        ))}
      </div>

      {/* number line */}
      <div className="relative mt-10 mb-12 h-12">
        <div className="absolute inset-x-0 top-4 flex h-4 overflow-hidden rounded-full">
          {bands.map((b) => (
            <div
              key={b.label}
              className="h-full border-r border-[#03060c]/70 last:border-0"
              style={{
                width: `${pos(b.hi) - pos(b.lo)}%`,
                background: `color-mix(in srgb, var(--${b.level >= 3 ? 'danger' : b.level === 2 ? 'caution' : b.level === 1 ? 'caution' : 'positive'}) ${26 + b.level * 9}%, transparent)`,
              }}
              title={b.label}
            />
          ))}
        </div>
        {/* reliable change envelope around baseline */}
        <div
          className="absolute top-2 h-8 rounded-full border border-dashed border-ink-3/70 transition-all duration-300"
          style={{ left: `${pos(Math.max(min, base - rc))}%`, width: `${pos(Math.min(max, base + rc)) - pos(Math.max(min, base - rc))}%` }}
          aria-hidden
        />
        <Marker at={pos(base)} label={`Baseline ${fmt(base)}`} tone="ink" />
        <Marker at={pos(curr)} label={`Now ${fmt(curr)}`} tone={change.direction === 'improved' ? 'positive' : change.direction === 'deteriorated' ? 'danger' : 'ink'} below />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <RangeInput label="Baseline" value={base} min={min} max={max} step={step} onChange={(v) => set(0, v)} band={bandFor(inst.bands, base).label} unit={inst.unit} />
        <RangeInput label="Latest" value={curr} min={min} max={max} step={step} onChange={(v) => set(1, v)} band={bandFor(inst.bands, curr).label} unit={inst.unit} />
      </div>

      <div
        aria-live="polite"
        className={cn(
          'mt-6 rounded-2xl border px-4 py-3.5',
          change.direction === 'improved' && 'border-positive/30 bg-positive-soft',
          change.direction === 'deteriorated' && 'border-danger/30 bg-danger-soft',
          change.direction === 'no-reliable-change' && 'border-hair bg-white/[0.03]',
        )}
      >
        <div
          className={cn(
            'text-[14px] font-medium',
            change.direction === 'improved' && 'text-positive',
            change.direction === 'deteriorated' && 'text-danger',
            change.direction === 'no-reliable-change' && 'text-ink',
          )}
        >
          {change.direction === 'improved' ? (change.clinicallySignificant ? 'Reliable and clinically significant improvement' : 'Reliable improvement') : change.direction === 'deteriorated' ? 'Reliable deterioration' : 'Within measurement error'}
        </div>
        <p className="mt-1 text-[13px] text-ink-2">{change.summary}</p>
        <p className="mt-2 text-[11.5px] text-ink-3">Threshold source: {inst.reliableChange.source}</p>
      </div>
    </div>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Marker({ at, label, tone, below }: { at: number; label: string; tone: 'ink' | 'positive' | 'danger'; below?: boolean }) {
  const color = tone === 'positive' ? 'bg-positive' : tone === 'danger' ? 'bg-danger' : 'bg-white';
  return (
    <div className="absolute top-0 h-12 -translate-x-1/2 transition-[left] duration-300" style={{ left: `${at}%` }}>
      <div className={cn('mx-auto mt-2.5 h-7 w-[3px] rounded-full', color)} />
      <div className={cn('numeric absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-ink-2', below ? 'top-11' : '-top-5')}>{label}</div>
    </div>
  );
}

function RangeInput({ label, value, min, max, step, onChange, band, unit }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; band: string; unit?: string }) {
  const id = `ce-${label.toLowerCase()}`;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[13px]">
        <label htmlFor={id} className="font-medium text-ink-2">
          {label}
        </label>
        <span className="text-ink-3">
          <span className="numeric text-ink">
            {fmt(value)}
            {unit ?? ''}
          </span>{' '}
          · {band}
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[var(--accent)]" />
    </div>
  );
}
