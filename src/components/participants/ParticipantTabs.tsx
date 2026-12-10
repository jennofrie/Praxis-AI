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
    <nav className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Participant sections">
      {tabs.map((t) => {
        const active = t.href === base ? pathname === base : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14.5px] transition-colors',
              active ? 'glass-active text-white' : 'text-ink hover:bg-white/[0.05]',
            )}
          >
            {t.label}
            {t.count ? (
              <span className={cn('numeric rounded-full px-1.5 text-[11px]', t.alert ? 'bg-danger-soft text-danger' : active ? 'bg-white/15 text-white' : 'bg-white/[0.06] text-ink-3')}>{t.count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
