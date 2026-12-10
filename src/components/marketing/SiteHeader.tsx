'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/ui/logo';
import { cn } from '@/lib/cn';

const LINKS = [
  { label: 'Reports', href: '/#reports' },
  { label: 'Measures', href: '/#measures' },
  { label: 'Funding', href: '/#funding' },
];

/** Motionsites header: transparent, wordmark left, comma-separated text navigation, underlined call to action. */
export function SiteHeader({ cta = { label: 'Sign in', href: '/login' }, links = LINKS }: { cta?: { label: string; href: string }; links?: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-30 flex flex-row items-center justify-between px-5 py-4 transition-[background,border-color,backdrop-filter] duration-300 sm:px-8 sm:py-5',
          scrolled && !open ? 'border-b border-surface-3 bg-bg/85 backdrop-blur-md' : 'border-b border-transparent',
        )}
      >
        <Link href="/" aria-label="Praxis home" className="rounded-full">
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="hidden flex-row text-[23px] text-ink-display md:flex">
          {links.map((link, i) => (
            <span key={link.label}>
              {i > 0 ? <span className="opacity-40">,&nbsp;</span> : null}
              <Link href={link.href} className="transition-opacity hover:opacity-60">
                {link.label}
              </Link>
            </span>
          ))}
        </nav>
        <Link href={cta.href} className="hidden text-[23px] text-ink-display underline underline-offset-2 transition-opacity hover:opacity-60 md:inline">
          {cta.label}
        </Link>
        <button
          type="button"
          className="relative z-40 flex flex-col gap-[5px] p-2 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((o) => !o)}
        >
          <span className={cn('h-[2px] w-6 bg-ink-display transition-all duration-300', open && 'translate-y-[7px] rotate-45')} />
          <span className={cn('h-[2px] w-6 bg-ink-display transition-all duration-300', open && 'opacity-0')} />
          <span className={cn('h-[2px] w-6 bg-ink-display transition-all duration-300', open && '-translate-y-[7px] -rotate-45')} />
        </button>
      </header>
      <div
        id="mobile-nav"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'fixed inset-0 z-20 flex flex-col justify-center gap-6 bg-bg/95 px-8 backdrop-blur-sm transition-opacity duration-300 md:hidden',
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        {links.map((link) => (
          <Link key={link.label} href={link.href} onClick={() => setOpen(false)} className="text-4xl tracking-tight text-ink-display">
            {link.label}
          </Link>
        ))}
        <Link href={cta.href} onClick={() => setOpen(false)} className="text-4xl tracking-tight text-ink-display underline underline-offset-4">
          {cta.label}
        </Link>
      </div>
    </>
  );
}
