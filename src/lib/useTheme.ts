import { useCallback, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'physics-atlas-theme';
const PREFERS_DARK = '(prefers-color-scheme: dark)';

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

/** Follows the device's light/dark setting until the reader picks one here (Decision 77). */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const [chosen, setChosen] = useState<Theme | null>(stored);
  const [device, setDevice] = useState<Theme>(() => (window.matchMedia(PREFERS_DARK).matches ? 'dark' : 'light'));

  useEffect(() => {
    const query = window.matchMedia(PREFERS_DARK);
    const follow = () => setDevice(query.matches ? 'dark' : 'light');
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, []);

  const setTheme = useCallback((theme: Theme) => {
    setChosen(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // private mode / quota — theme just won't persist
    }
  }, []);

  return { theme: chosen ?? device, setTheme };
}
