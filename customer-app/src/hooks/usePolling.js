import { useEffect, useRef } from 'react';

/**
 * Calls `fn` every `intervalMs` while `enabled`, pausing when the tab is hidden
 * and firing once immediately when it becomes visible again.
 */
export function usePolling(fn, intervalMs, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;

  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const tick = () => {
      if (document.visibilityState === 'visible') saved.current();
    };
    const start = () => {
      clearInterval(timer);
      timer = setInterval(tick, intervalMs);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        saved.current();
        start();
      } else clearInterval(timer);
    };
    start();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs, enabled]);
}
