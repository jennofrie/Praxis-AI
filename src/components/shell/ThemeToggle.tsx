'use client';

import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';

function subscribe(cb: () => void): () => void {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => obs.disconnect();
}

export function ThemeToggle({ className }: { className?: string }) {
  const dark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  );
  return (
    <button
      type="button"
      className={className ?? 'grid size-10 place-items-center rounded-full text-ink-3 transition-colors hover:bg-surface-3/60 hover:text-ink'}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle('dark', next);
        try {
          localStorage.setItem('praxis-theme', next ? 'dark' : 'light');
        } catch {
          /* storage unavailable (private mode); the theme still applies for this page */
        }
      }}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
