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

/**
 * NEURAL sidebar: a glass column with the brand mark, nav at the spec's 506 weight, the active
 * item in CTA glass (gold-to-blue hairline), and the account block at the foot.
 */
export function Sidebar({ user, open, onClose, onSearch }: { user: ShellUser; open: boolean; onClose: () => void; onSearch: () => void }) {
  const pathname = usePathname();

  return (
    <>
      <div
        className={cn('fixed inset-0 z-30 bg-[#02060e]/70 backdrop-blur-sm transition-opacity duration-300 lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'glass glass-blur fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col rounded-none border-y-0 border-l-0 px-4 py-6 transition-transform duration-300 lg:sticky lg:top-0 lg:h-dvh lg:w-[256px] lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Primary"
      >
        <div className="en-lift mb-8 flex items-center justify-between px-2" style={{ ['--en-delay' as string]: '0.05s' }}>
          <Link href="/app" className="rounded-full" aria-label="Praxis home">
            <Wordmark size="sm" />
          </Link>
          <button className="rounded-full p-2 text-ink-2 hover:bg-white/[0.06] lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <button
          onClick={onSearch}
          className="mb-7 flex h-11 w-full items-center gap-2.5 rounded-full border border-hair bg-white/[0.03] px-4 text-[13.5px] text-ink-3 transition-colors hover:border-hair-strong hover:text-ink"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Search</span>
          <Kbd>⌘K</Kbd>
        </button>

        <nav className="scrollbar-thin -mx-1 flex-1 overflow-y-auto px-1">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-6">
              <div className="eyebrow px-4 pb-2">{group.label}</div>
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
                          'flex items-center gap-3 rounded-full px-4 py-2.5 text-[14.5px] font-[506] transition-colors',
                          active ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05] hover:text-ink',
                        )}
                      >
                        <Icon className={cn('size-[17px] shrink-0', active ? 'text-accent' : 'text-ink-3')} strokeWidth={1.6} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-4 border-t border-hair px-4 pt-5">
          <p className="truncate text-[14.5px] font-[506] text-ink">{user.fullName}</p>
          <p className="truncate text-[12.5px] text-ink-3">
            {user.disciplineLabel} · {user.orgName}
          </p>
          <form action={signOut} className="mt-3">
            <button type="submit" className="inline-flex items-center gap-2 text-[13px] font-[506] text-feat transition-colors hover:text-accent">
              Sign out
              <svg viewBox="0 0 10 9" aria-hidden="true" className="h-[9px] w-[10px] fill-none stroke-current" strokeWidth={1.2}>
                <path d="M0 4.5 H9.1 M5.4 0.9 L9.2 4.5 L5.4 8.1" />
              </svg>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
