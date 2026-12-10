import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line-strong bg-surface px-1.5 font-sans text-[10.5px] text-ink-3',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      {icon ? <div className="mb-5 grid size-12 place-items-center rounded-full border border-line-strong bg-surface-2 text-ink-2 [&_svg]:size-5">{icon}</div> : null}
      <h3 className="display text-[26px] leading-tight">{title}</h3>
      {body ? <p className="mt-2 max-w-sm text-[15px] text-ink-2">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/** Motionsites stat: quiet label, large light tabular figure. */
export function Stat({
  label,
  value,
  sub,
  tone,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'positive' | 'caution' | 'danger';
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-sm text-ink-3">{label}</div>
      <div className="numeric mt-2 text-[40px] font-light leading-none tracking-tight text-ink-display">{value}</div>
      {sub ? (
        <div
          className={cn(
            'mt-3 text-[13px] text-ink-3',
            tone === 'positive' && 'text-positive',
            tone === 'caution' && 'text-caution',
            tone === 'danger' && 'text-danger',
          )}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
}

/** Page title in the Motionsites voice: large, light, tight, near-black. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-5 md:mb-10">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-3 text-sm text-ink-3 [&_a:hover]:text-ink">{eyebrow}</div> : null}
        <h1 className="display text-4xl leading-[1.05] md:text-5xl">{title}</h1>
        {description ? <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'caution' | 'danger' | 'positive'; title?: ReactNode; children?: ReactNode }) {
  const dot = { info: 'bg-info', caution: 'bg-caution', danger: 'bg-danger', positive: 'bg-positive' } as const;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-2xl border px-4 py-3.5 text-sm',
        tone === 'danger' ? 'border-danger/25 bg-danger-soft' : 'border-line bg-surface-2',
      )}
    >
      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', dot[tone])} aria-hidden />
      <div className="min-w-0">
        {title ? <div className={cn('font-medium', tone === 'danger' ? 'text-danger' : 'text-ink')}>{title}</div> : null}
        {children ? <div className={cn(title && 'mt-0.5', 'text-ink-2')}>{children}</div> : null}
      </div>
    </div>
  );
}
