'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CommandPalette, type SearchHit } from './CommandPalette';
import { Sidebar, type ShellUser } from './Sidebar';
import { Wordmark } from '@/components/ui/logo';
import { NEURAL_POSTER } from '@/components/neural/media';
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
    <div className="relative isolate flex min-h-dvh">
      {/* The landing footage's still, heavily veiled: the workspace stays in the same world without motion. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative remote still; next/image would proxy it */}
        <img src={NEURAL_POSTER} alt="" className="h-full w-full object-cover opacity-[0.16]" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_30%,rgba(3,6,12,0.55)_0%,rgba(3,6,12,0.86)_60%,#03060c_100%)]" />
      </div>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-3 focus:py-2 focus:text-[#03060c]">
        Skip to content
      </a>
      <Sidebar user={user} open={menuOpen} onClose={closeMenu} onSearch={() => setPaletteOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-hair bg-[#03060c]/80 px-5 py-3 backdrop-blur-md sm:px-8 lg:hidden">
          <Link href="/app" className="rounded-full" aria-label="Praxis home">
            <Wordmark size="sm" />
          </Link>
          <div className="flex-1" />
          <button
            className="inline-flex h-9 w-12 items-center justify-center rounded-full border border-hair-strong bg-white/[0.03]"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <svg viewBox="0 0 22 14" className="w-[19px] fill-none stroke-current text-ink" strokeWidth={1.4} strokeLinecap="round" aria-hidden="true">
              <path d="M1 1 H21" />
              <path d="M1 7 H21" />
              <path d="M1 13 H21" />
            </svg>
          </button>
        </header>
        <div className="hidden px-12 pt-7 text-[13px] font-[506] text-ink-3 lg:block">{user.orgName}</div>
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
          {children}
        </main>
      </div>
      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} search={search} /> : null}
    </div>
  );
}
