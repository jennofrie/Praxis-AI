import { cn } from '@/lib/cn';

/** The Motionsites wordmark: name, registered mark and an asterisk glyph. */
export function Wordmark({ size = 'lg', className }: { size?: 'lg' | 'sm'; className?: string }) {
  const text = size === 'lg' ? 'text-[21px] sm:text-[26px]' : 'text-[19px]';
  const mark = size === 'lg' ? 'text-[25px] sm:text-[30px]' : 'text-[22px]';
  return (
    <span className={cn('inline-flex flex-row items-center gap-3 text-ink-display', className)}>
      <span className={cn(text, 'select-none font-medium tracking-tight')}>Praxis&reg;</span>
      <span aria-hidden="true" className={cn(mark, 'mb-1 select-none font-medium leading-none tracking-[-0.02em]')}>
        &#10033;
      </span>
    </span>
  );
}

/** Compact mark for tight spaces. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('text-[22px] font-medium leading-none text-ink-display', className)}>
      &#10033;
    </span>
  );
}
