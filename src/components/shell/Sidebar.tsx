'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Search, X } from 'lucide-react';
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

export function Sidebar({ user, open, onClose, onSearch }: { user: ShellUser; open: boolean; onClose: () => void; onSearch: () => void }) {
  const pathname = usePathname();

  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <div
        className={cn('fixed inset-0 z-30 bg-ink/30 backdrop-blur-[1px] transition-opacity lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-line bg-surface transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Primary"
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/app" className="rounded-md" aria-label="Praxis home">
            <Wordmark />
          </Link>
          <button className="rounded-md p-1.5 text-ink-3 hover:bg-surface-2 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <div className="px-3 pb-2">
          <button
            onClick={onSearch}
            className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-bg px-3 text-[13px] text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2"
          >
            <Search className="size-3.5" />
            <span className="flex-1 text-left">Search or jump to…</span>
            <Kbd>⌘K</Kbd>
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-5">
              <div className="eyebrow px-2.5 pb-1.5">{group.label}</div>
              <ul className="space-y-0.5">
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
                          'group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13.5px] transition-colors',
                          active ? 'bg-surface-2 font-medium text-ink' : 'text-ink-2 hover:bg-surface-2/70 hover:text-ink',
                        )}
                      >
                        {active ? <span className="absolute inset-y-2 -left-3 w-[3px] rounded-r bg-accent" aria-hidden /> : null}
                        <Icon className={cn('size-[17px]', active ? 'text-ink' : 'text-ink-3 group-hover:text-ink-2')} strokeWidth={1.75} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-md px-2 py-2">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-bg">{initials}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium text-ink">{user.fullName}</div>
              <div className="truncate text-[12px] text-ink-3">
                {user.disciplineLabel} · {user.orgName}
              </div>
            </div>
            <form action={signOut}>
              <button type="submit" className="rounded-md p-2 text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink" aria-label="Sign out" title="Sign out">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
