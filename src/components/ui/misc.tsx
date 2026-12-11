import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const delay = (s: string) => ({ '--en-delay': s }) as CSSProperties;

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-hair bg-white/[0.04] px-1.5 font-sans text-[10.5px] text-ink-3',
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
      {icon ? <div className="glass-active mb-5 grid size-12 place-items-center rounded-full text-feat [&_svg]:size-5">{icon}</div> : null}
      <h3 className="display text-[24px] leading-tight">{title}</h3>
      {body ? <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-2">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/** NEURAL figure: feature-weight label, large Sora figure, quiet sub-line. */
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
      <div className="eyebrow">{label}</div>
      <div className="numeric mt-3 text-[38px] font-[380] leading-none tracking-[-0.01em] text-ink-display">{value}</div>
      {sub ? (
        <div
          className={cn(
            'mt-3 text-[13px] text-ink-2',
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

/**
 * Page title with the NEURAL entrance: the eyebrow lifts in, the title opens downward (en-wipe),
 * the description and actions follow. Every workspace page uses it, so every tab arrives the
 * same way the landing page does.
 */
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
    <header className="mb-9 flex flex-wrap items-end justify-between gap-5 md:mb-11">
      <div className="min-w-0">
        {eyebrow ? (
          <div className="en-lift eyebrow mb-3 [&_a:hover]:text-ink" style={delay('0s')}>
            {eyebrow}
          </div>
        ) : null}
        <h1 className="en-wipe display text-[34px] leading-[1.12] md:text-[44px]">{title}</h1>
        {description ? (
          <p className="en-lift mt-3 max-w-2xl text-[15.5px] leading-relaxed text-ink-2" style={delay('0.35s')}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="en-settle flex shrink-0 flex-wrap items-center gap-2" style={delay('0.45s')}>
          {actions}
        </div>
      ) : null}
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
        tone === 'danger' ? 'border-danger/35 bg-danger-soft' : 'border-hair bg-white/[0.035]',
      )}
    >
      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', dot[tone])} aria-hidden />
      <div className="min-w-0">
        {title ? <div className={cn('font-[506]', tone === 'danger' ? 'text-danger' : 'text-ink')}>{title}</div> : null}
        {children ? <div className={cn(title && 'mt-0.5', 'text-ink-2')}>{children}</div> : null}
      </div>
    </div>
  );
}
