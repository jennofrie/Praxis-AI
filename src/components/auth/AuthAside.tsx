'use client';

import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/ui/logo';

const PRINCIPLES = [
  { quote: 'Every sentence in a report should be able to point at the session it came from.', tag: 'Evidence-locked reports' },
  { quote: 'A change of four points is not progress until it clears the reliable change threshold.', tag: 'Outcome Measures Lab' },
  { quote: 'The plan budget runs out on a date. Praxis tells you which one, months before it does.', tag: 'Funding forecaster' },
  { quote: 'A signed note is a clinical record. Corrections are amendments, never edits.', tag: 'Record integrity' },
];

/** The ink panel beside the auth forms: a slowly drawn outcome trajectory and rotating product principles. */
export function AuthAside() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % PRINCIPLES.length), 6500);
    return () => clearInterval(t);
  }, []);
  const p = PRINCIPLES[i]!;

  // A PHQ-9 trajectory: scores across eight administrations (higher is worse).
  const scores = [19, 18, 17, 15, 13, 11, 9, 7];
  const x = (n: number) => 40 + n * 60;
  // Higher scores sit lower, so improvement reads as upward movement.
  const y = (s: number) => 40 + s * 8;
  const path = scores.map((s, n) => `${n === 0 ? 'M' : 'L'}${x(n)} ${y(s)}`).join(' ');

  return (
    <div className="dark relative hidden overflow-hidden bg-bg text-ink lg:flex lg:flex-col">
      <div className="paper-grain pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative flex items-center justify-between px-12 pt-10">
        <Wordmark />
        <span className="eyebrow">For NDIS allied health</span>
      </div>

      <div className="relative flex flex-1 flex-col justify-center px-12">
        <svg viewBox="0 0 500 260" className="w-full max-w-[520px]" role="img" aria-label="Illustrative outcome trajectory improving beyond the reliable change threshold">
          {/* severity bands */}
          {[
            { from: 20, to: 27, label: 'Severe' },
            { from: 15, to: 20, label: 'Mod. severe' },
            { from: 10, to: 15, label: 'Moderate' },
            { from: 5, to: 10, label: 'Mild' },
          ].map((b, n) => (
            <g key={b.label}>
              <rect x="40" y={y(b.from)} width="420" height={(b.to - b.from) * 8} fill="currentColor" opacity={0.025 + n * 0.012} className="text-ink" />
              <text x="466" y={y((b.from + b.to) / 2) + 3} className="fill-ink-3" fontSize="9" fontFamily="var(--font-mono)">
                {b.label}
              </text>
            </g>
          ))}
          {/* reliable change envelope around baseline */}
          <rect x="40" y={y(19) - 48} width="420" height="96" fill="none" stroke="currentColor" strokeDasharray="3 5" className="text-ink-3" opacity="0.5" />
          <text x="44" y={y(13) - 7} fontSize="9" className="fill-ink-3" fontFamily="var(--font-mono)">
            ± reliable change from baseline
          </text>
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="draw-line" style={{ ['--len' as string]: 520 }} />
          {scores.map((s, n) => (
            <circle
              key={n}
              cx={x(n)}
              cy={y(s)}
              r="3.6"
              className={Math.abs(s - 19) >= 6 ? 'fill-positive' : 'fill-ink-2'}
              style={{ opacity: 0, animation: `fade .4s ease ${0.25 + n * 0.18}s forwards` }}
            />
          ))}
        </svg>

        <figure className="mt-12 max-w-[30rem]" aria-live="polite">
          <blockquote key={i} className="display animate-rise text-[28px] leading-[1.25] text-ink">
            “{p.quote}”
          </blockquote>
          <figcaption key={`c${i}`} className="mt-4 flex items-center gap-3 animate-fade">
            <span className="h-px w-8 bg-accent" />
            <span className="eyebrow text-ink-2">{p.tag}</span>
          </figcaption>
        </figure>
      </div>

      <div className="relative flex items-center gap-2 px-12 pb-10 text-[12px] text-ink-3">
        {PRINCIPLES.map((_, n) => (
          <span key={n} className={`h-[3px] rounded-full transition-all duration-500 ${n === i ? 'w-8 bg-accent' : 'w-3 bg-line-strong'}`} />
        ))}
        <span className="ml-auto">Illustrative data. No real participant information.</span>
      </div>
    </div>
  );
}
