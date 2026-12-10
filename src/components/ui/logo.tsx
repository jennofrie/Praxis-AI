import { cn } from '@/lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('size-7', className)}>
      <rect width="64" height="64" rx="14" className="fill-ink" />
      <path d="M22 46V18h11.5a9.5 9.5 0 0 1 0 19H22" fill="none" className="stroke-bg" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="43" cy="46" r="4" className="fill-accent" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="display text-[21px] leading-none tracking-[-0.03em] text-ink">Praxis</span>
    </span>
  );
}
