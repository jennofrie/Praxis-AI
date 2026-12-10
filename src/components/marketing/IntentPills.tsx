'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { cn } from '@/lib/cn';

const SERVICES = [
  { label: 'Session notes', route: '/app/sessions/new' },
  { label: 'Outcome measures', route: '/app/measures/new' },
  { label: 'NDIS reports', route: '/app/reports/new' },
  { label: 'Funding forecasts', route: '/app/funding' },
  { label: 'Compliance', route: '/app/compliance' },
] as const;

type Service = (typeof SERVICES)[number]['label'];

/** "What do you need today?": the Motionsites pill selector. Let's Go opens the first choice (signing in first if needed). */
export function IntentPills({ signedIn }: { signedIn: boolean }) {
  const [chosen, setChosen] = useState<Service[]>([]);
  const router = useRouter();
  const toggle = (s: Service) => setChosen((xs) => (xs.includes(s) ? xs.filter((x) => x !== s) : [...xs, s]));
  const go = () => {
    const first = SERVICES.find((s) => s.label === chosen[0]);
    if (!first) return;
    router.push(signedIn ? first.route : `/login?next=${encodeURIComponent(first.route)}`);
  };

  return (
    <div className="max-w-2xl animate-rise [animation-delay:200ms]">
      <h2 className="mb-2 text-2xl font-medium tracking-tight text-ink-display">What do you need today?</h2>
      <p className="mb-8 text-ink-3">Select all that apply</p>
      <div className="flex flex-wrap gap-3">
        {SERVICES.map(({ label }) => {
          const active = chosen.includes(label);
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(label)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-5 py-3 text-[15px] font-medium transition-colors active:scale-[0.97]',
                active ? 'bg-ink text-bg shadow-md shadow-emerald-950/5' : 'border border-surface-3 bg-surface text-ink hover:bg-surface-3/55',
              )}
            >
              {active ? <Check className="pop size-4" aria-hidden /> : null}
              {label}
            </button>
          );
        })}
      </div>
      <div className="mt-6 min-h-[72px]" aria-live="polite">
        {chosen.length === 0 ? (
          <p className="animate-fade text-xs italic text-ink-3">Please click to select services above.</p>
        ) : (
          <div className="animate-rise flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-3 bg-surface-2 px-5 py-4">
            <p className="text-sm text-ink">Ready to open: {chosen.join(', ')}</p>
            <button type="button" onClick={go} className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-accent">
              Let&apos;s Go <ArrowRight className="size-3.5" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
