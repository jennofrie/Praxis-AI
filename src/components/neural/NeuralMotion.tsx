'use client';

import { useEffect } from 'react';

/**
 * The two scripts from the NEURAL specification (section 11):
 * (a) pause the background video under reduced motion, tracking the setting live;
 * (b) retire the CSS entrance once its last tween ends (4s safety net), so a later breakpoint
 *     change can never replay it. `lastId` names the element whose animation ends last.
 */
export function NeuralMotion({ scope = '.neural', lastId = 'foot2' }: { scope?: string; lastId?: string }): null {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(scope);
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const video = root?.querySelector<HTMLVideoElement>('video.art');
    let unsubscribe = () => {};
    if (query && video) {
      const sync = () => {
        if (query.matches) video.pause();
        else void video.play().catch(() => {});
      };
      sync();
      query.addEventListener('change', sync);
      unsubscribe = () => query.removeEventListener('change', sync);
    }
    const last = document.getElementById(lastId);
    const done = () => {
      window.clearTimeout(timer);
      last?.removeEventListener('animationend', done);
      root?.classList.add('is-entered');
    };
    const timer = window.setTimeout(done, 4000);
    last?.addEventListener('animationend', done);
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      last?.removeEventListener('animationend', done);
    };
  }, [scope, lastId]);
  return null;
}
