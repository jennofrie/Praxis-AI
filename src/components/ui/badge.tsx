import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type Tone = 'neutral' | 'accent' | 'positive' | 'caution' | 'danger' | 'info';

const dotTone: Record<Tone, string> = {
  neutral: 'bg-ink-3',
  accent: 'bg-accent',
  positive: 'bg-positive',
  caution: 'bg-caution',
  danger: 'bg-danger',
  info: 'bg-info',
};

/** NEURAL status pill: hairline, faint glass fill, feature-weight text, colour carried by a small dot. */
export function Badge({ tone = 'neutral', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  const showDot = dot ?? tone !== 'neutral';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-hair bg-white/[0.04] px-2.5 py-1 text-xs font-[534] text-feat [&_svg]:size-3',
        tone === 'danger' && 'border-danger/35 bg-danger-soft text-danger',
        className,
      )}
    >
      {showDot ? <span className={cn('size-1.5 shrink-0 rounded-full', dotTone[tone])} aria-hidden /> : null}
      {children}
    </span>
  );
}
