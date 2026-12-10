import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-surface px-1 font-mono text-[10.5px] text-ink-3',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? <div className="mb-4 grid size-11 place-items-center rounded-full border border-line bg-surface-2 text-ink-3 [&_svg]:size-5">{icon}</div> : null}
      <h3 className="display text-xl text-ink">{title}</h3>
      {body ? <p className="mt-1.5 max-w-sm text-sm text-ink-3">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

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
      <div className="display mt-1.5 text-[34px] leading-none text-ink">{value}</div>
      {sub ? (
        <div
          className={cn(
            'mt-2 text-[12.5px] text-ink-3',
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
    <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
        <h1 className="display text-[32px] leading-[1.1] text-ink md:text-[38px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[14.5px] text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'caution' | 'danger' | 'positive'; title?: ReactNode; children?: ReactNode }) {
  const tones = {
    info: 'border-info/25 bg-info-soft text-info',
    caution: 'border-caution/30 bg-caution-soft text-caution',
    danger: 'border-danger/30 bg-danger-soft text-danger',
    positive: 'border-positive/25 bg-positive-soft text-positive',
  } as const;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-md border px-4 py-3 text-[13.5px]', tones[tone])}>
      {title ? <div className="font-semibold">{title}</div> : null}
      {children ? <div className={cn(title && 'mt-0.5', 'text-ink-2')}>{children}</div> : null}
    </div>
  );
}
