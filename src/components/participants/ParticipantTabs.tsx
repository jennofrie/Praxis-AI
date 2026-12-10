'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export function ParticipantTabs({ id, counts }: { id: string; counts: Partial<Record<string, number>> }) {
  const pathname = usePathname();
  const base = `/app/participants/${id}`;
  const tabs = [
    { href: base, label: 'Overview' },
    { href: `${base}/goals`, label: 'Goals', count: counts.goals },
    { href: `${base}/sessions`, label: 'Session notes', count: counts.sessions },
    { href: `${base}/measures`, label: 'Measures', count: counts.measures },
    { href: `${base}/funding`, label: 'Funding' },
    { href: `${base}/reports`, label: 'Reports', count: counts.reports },
    { href: `${base}/safety`, label: 'Safety & consent', count: counts.risks, alert: (counts.risks ?? 0) > 0 },
  ];
  return (
    <nav className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1" aria-label="Participant sections">
      {tabs.map((t) => {
        const active = t.href === base ? pathname === base : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-11 shrink-0 items-center gap-2 px-3 text-[13.5px] transition-colors',
              active ? 'font-medium text-ink' : 'text-ink-3 hover:text-ink-2',
            )}
          >
            {t.label}
            {t.count ? (
              <span className={cn('numeric rounded-full px-1.5 text-[11px]', t.alert ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-ink-3')}>{t.count}</span>
            ) : null}
            {active ? <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-ink" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
