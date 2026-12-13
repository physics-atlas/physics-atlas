import { useEffect, useState } from 'react';

/**
 * `value`, with a change passed on only once it has held for `ms` — so work
 * that follows it (redrawing the map) runs once typing pauses, not on every
 * key. A change `urgent(shown, next)` says can't wait is passed on at once.
 */
export function useSettled<T>(value: T, urgent: (shown: T, next: T) => boolean, ms = 250): T {
  const [shown, setShown] = useState(value);
  const now = shown !== value && urgent(shown, value);
  useEffect(() => {
    if (shown === value) return;
    const timer = window.setTimeout(() => setShown(value), now ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [value, shown, now, ms]);
  return now ? value : shown;
}
