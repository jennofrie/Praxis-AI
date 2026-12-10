'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Wordmark } from '@/components/ui/logo';
import { Kbd } from '@/components/ui/misc';
import { signOut } from '@/server/auth/actions';
import { NAV_GROUPS, isActive } from './nav';

export interface ShellUser {
  fullName: string;
  email: string;
  orgName: string;
  disciplineLabel: string;
  role: string;
}

/** Motionsites console sidebar: hairline right edge, pill links (active in solid ink), account block at the foot. */
export function Sidebar({ user, open, onClose, onSearch }: { user: ShellUser; open: boolean; onClose: () => void; onSearch: () => void }) {
  const pathname = usePathname();

  return (
    <>
      <div
        className={cn('fixed inset-0 z-30 bg-bg/70 backdrop-blur-sm transition-opacity duration-300 lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-line bg-bg px-4 py-6 transition-transform duration-300 lg:sticky lg:top-0 lg:h-dvh lg:w-[248px] lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Primary"
      >
        <div className="mb-8 flex items-center justify-between px-2">
          <Link href="/app" className="rounded-full" aria-label="Praxis home">
            <Wordmark size="sm" />
          </Link>
          <button className="rounded-full p-2 text-ink-3 hover:bg-surface-3/60 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <button
          onClick={onSearch}
          className="mb-6 flex h-11 w-full items-center gap-2.5 rounded-full border border-line-strong bg-bg px-4 text-sm text-ink-3 transition-colors hover:bg-surface-3/50 hover:text-ink"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Search</span>
          <Kbd>⌘K</Kbd>
        </button>

        <nav className="scrollbar-thin -mx-1 flex-1 overflow-y-auto px-1">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-6">
              <div className="px-4 pb-2 text-[13px] text-ink-3">{group.label}</div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] transition-colors',
                          active ? 'bg-ink text-bg' : 'text-ink hover:bg-surface-3/60',
                        )}
                      >
                        <Icon className={cn('size-[17px] shrink-0', active ? 'text-bg' : 'text-ink-3')} strokeWidth={1.6} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-4 border-t border-line px-4 pt-5">
          <p className="truncate text-[15px] text-ink">{user.fullName}</p>
          <p className="truncate text-[13px] text-ink-3">
            {user.disciplineLabel} · {user.orgName}
          </p>
          <form action={signOut} className="mt-3">
            <button type="submit" className="text-[13px] font-medium text-accent underline underline-offset-4 transition-opacity hover:opacity-70">
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
