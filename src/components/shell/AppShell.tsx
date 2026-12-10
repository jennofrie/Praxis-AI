'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CommandPalette, type SearchHit } from './CommandPalette';
import { Sidebar, type ShellUser } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from '@/components/ui/logo';
import Link from 'next/link';

export function AppShell({ user, search, children }: { user: ShellUser; search?: (q: string) => Promise<SearchHit[]>; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-3 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <Sidebar user={user} open={menuOpen} onClose={closeMenu} onSearch={() => setPaletteOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/90 px-5 py-3.5 backdrop-blur-md sm:px-8 lg:border-transparent lg:bg-transparent lg:px-12 lg:pt-6 lg:pb-0 lg:backdrop-blur-none">
          <Link href="/app" className="rounded-full lg:hidden" aria-label="Praxis home">
            <Wordmark size="sm" />
          </Link>
          <div className="hidden flex-1 text-sm text-ink-3 lg:block">{user.orgName}</div>
          <div className="flex-1 lg:hidden" />
          <ThemeToggle />
          <button className="flex flex-col gap-[5px] p-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <span className="h-[2px] w-6 bg-ink-display" />
            <span className="h-[2px] w-6 bg-ink-display" />
            <span className="h-[2px] w-6 bg-ink-display" />
          </button>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
          {children}
        </main>
      </div>
      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} search={search} /> : null}
    </div>
  );
}
