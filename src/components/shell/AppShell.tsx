'use client';

import { Menu } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CommandPalette, type SearchHit } from './CommandPalette';
import { Sidebar, type ShellUser } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';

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
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <Sidebar user={user} open={menuOpen} onClose={closeMenu} onSearch={() => setPaletteOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-md md:px-8">
          <button className="-ml-1 rounded-md p-2 text-ink-2 hover:bg-surface-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="flex-1 text-[13px] text-ink-3">
            <span className="hidden sm:inline">{user.orgName}</span>
          </div>
          <ThemeToggle />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 md:px-8 md:py-10">
          {children}
        </main>
      </div>
      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} search={search} /> : null}
    </div>
  );
}
