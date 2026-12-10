'use client';

import { useTypewriter } from '@/lib/hooks/useTypewriter';
import { cn } from '@/lib/cn';

/** The Motionsites headline: very large, light, tight, typed out with a blinking caret. */
export function TypedHeadline({ text, className = 'mb-8', as: Tag = 'h1' }: { text: string; className?: string; as?: 'h1' | 'h2' }) {
  const { displayed, done } = useTypewriter(text);
  return (
    <div className="animate-rise">
      <Tag
        aria-label={text.replace(/\n/g, ' ')}
        className={cn(
          'w-full select-none whitespace-pre-wrap text-5xl font-normal leading-[1.08] tracking-[-0.04em] text-ink-display md:text-6xl lg:text-[76px]',
          className,
        )}
      >
        <span aria-hidden="true">{displayed}</span>
        {!done ? <span aria-hidden="true" className="animate-blink ml-[2px] inline-block h-[1.1em] w-[2px] bg-ink-display align-middle" /> : null}
      </Tag>
    </div>
  );
}
