'use client';

import { useRef } from 'react';
import { useScrubVideo } from '@/lib/hooks/useScrubVideo';
import { cn } from '@/lib/cn';

const CONTAINER = {
  background:
    'order-last lg:order-none relative lg:absolute lg:inset-0 lg:z-0 overflow-hidden pointer-events-none w-full aspect-square md:aspect-video lg:aspect-auto lg:h-full bg-surface-2 lg:bg-transparent',
  panel: 'order-last relative overflow-hidden pointer-events-none w-full aspect-square md:aspect-video lg:aspect-auto lg:h-auto lg:min-h-dvh bg-surface-2',
};

/**
 * The Motionsites chrome-figure video. The media is licensed and not committed:
 * `npm run media:sync` copies it into public/media. Without it, the poster and a soft
 * gradient stand in, so the layout never breaks.
 */
export function HeroVideo({ variant = 'background' }: { variant?: 'background' | 'panel' }) {
  const ref = useRef<HTMLVideoElement>(null);
  useScrubVideo(ref);
  return (
    <div className={cn(CONTAINER[variant], 'bg-[radial-gradient(60%_60%_at_70%_55%,#e6e7ee_0%,#f6f6f9_55%,#ffffff_100%)]')} aria-hidden="true">
      <video ref={ref} muted playsInline preload="auto" poster="/media/hero-poster.jpg" className="h-full w-full object-cover object-right lg:object-right-bottom">
        <source src="/media/hero.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
