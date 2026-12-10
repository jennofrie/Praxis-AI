'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

/** Types `text` out one character at a time. Under reduced motion the full text shows at once. */
export function useTypewriter(text: string, speed = 38, startDelay = 600): { displayed: string; done: boolean } {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reduce) return;
    let i = 0;
    let interval: number | undefined;
    const timeout = window.setTimeout(() => {
      interval = window.setInterval(() => {
        i += 1;
        setCount(i);
        if (i >= text.length) window.clearInterval(interval);
      }, speed);
    }, startDelay);
    return () => {
      window.clearTimeout(timeout);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [text, speed, startDelay, reduce]);

  const shown = reduce ? text.length : Math.min(count, text.length);
  return { displayed: text.slice(0, shown), done: shown >= text.length };
}
