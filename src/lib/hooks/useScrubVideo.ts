'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Motionsites hero behaviour (ported from QC-Voice-Agent).
 * Desktop (>= 1024px): horizontal mouse movement scrubs the video; the target time moves by
 * (delta / innerWidth) * 0.8 * duration, clamped. Only one seek is in flight; `seeked` chases
 * the latest target, so fast movement never floods the decoder.
 * Below 1024px: muted looping autoplay. Reduced motion: paused on the poster frame.
 */
export function useScrubVideo(ref: RefObject<HTMLVideoElement | null>): void {
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isDesktop = () => window.innerWidth >= 1024;
    let prevX: number | null = null;
    let target = 0;
    let seeking = false;
    let lastMode: 'desktop' | 'mobile' | null = null;

    const seek = () => {
      seeking = true;
      video.currentTime = target;
    };
    const onSeeked = () => {
      seeking = false;
      if (Math.abs(video.currentTime - target) > 0.04) seek();
    };
    const onMove = (e: MouseEvent) => {
      if (reduceMotion || !isDesktop()) return;
      if (prevX === null) {
        prevX = e.clientX;
        return;
      }
      const delta = e.clientX - prevX;
      prevX = e.clientX;
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      target = Math.min(duration, Math.max(0, target + (delta / window.innerWidth) * 0.8 * duration));
      if (!seeking) seek();
    };
    const applyMode = () => {
      if (reduceMotion) {
        video.pause();
        return;
      }
      const mode = isDesktop() ? 'desktop' : 'mobile';
      if (mode === lastMode) return;
      lastMode = mode;
      if (mode === 'desktop') {
        video.autoplay = false;
        video.loop = false;
        video.pause();
        target = video.currentTime;
      } else {
        video.autoplay = true;
        video.loop = true;
        void video.play().catch(() => {});
      }
    };

    applyMode();
    video.addEventListener('seeked', onSeeked);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', applyMode);
    return () => {
      video.removeEventListener('seeked', onSeeked);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', applyMode);
    };
  }, [ref]);
}
