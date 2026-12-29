import { useCallback, useState } from 'react';

// A panel over the map that folds to its button (the legend, the community
// account): the legend is folded at first everywhere, the account only on a
// phone-sized screen, where it would cover the map — then as the reader last
// left it. The choice is a per-browser convenience; without storage it's just
// not kept.

const PHONE = '(max-width: 720px)';

function initiallyShown(key: string, foldedAtFirst: boolean): boolean {
  try {
    const kept = window.localStorage.getItem(key);
    if (kept === 'shown' || kept === 'folded') return kept === 'shown';
  } catch {
    // no storage (private window, blocked): fall back to how it starts
  }
  return !foldedAtFirst && !window.matchMedia?.(PHONE).matches;
}

/** Whether the panel is unfolded, and a way to set it (kept under `key`). `foldedAtFirst`: on a large screen too. */
export function useFold(key: string, foldedAtFirst = false): [boolean, (shown: boolean) => void] {
  const [shown, setShown] = useState(() => initiallyShown(key, foldedAtFirst));
  const set = useCallback(
    (next: boolean) => {
      setShown(next);
      try {
        window.localStorage.setItem(key, next ? 'shown' : 'folded');
      } catch {
        // not kept: it still folds for this visit
      }
    },
    [key],
  );
  return [shown, set];
}
