import { useCallback, useEffect, useState } from 'react';

// How the atlas pages read: the text size (Decision 66) and the font (Decision 67).
// Both kept in this browser, like the theme.

const SIZE_KEY = 'physics-atlas-text-size';
const FONT_KEY = 'physics-atlas-reading-font';
export const TEXT_SIZE_MIN = 100;
export const TEXT_SIZE_MAX = 200;
export const TEXT_SIZE_STEP = 10;

const clamp = (n: number) =>
  Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(n / TEXT_SIZE_STEP) * TEXT_SIZE_STEP));

/** The fonts offered, each named as the reader sees it (src/assets/fonts/fonts.css). */
export const READING_FONTS = [
  { key: 'default', label: 'Default' },
  { key: 'opendyslexic', label: 'OpenDyslexic' },
  { key: 'open-sans', label: 'Open Sans' },
  { key: 'lexend', label: 'Lexend' },
] as const;
export type ReadingFont = (typeof READING_FONTS)[number]['key'];
const isFont = (v: string | null): v is ReadingFont => READING_FONTS.some((f) => f.key === v);

function read<T>(key: string, parse: (v: string | null) => T): T {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return parse(null);
  }
}

function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode / quota — the choice just won't persist
  }
}

export function useTextSize(): { size: number; setSize: (percent: number) => void } {
  const [size, setState] = useState<number>(() => read(SIZE_KEY, (v) => (Number(v) ? clamp(Number(v)) : TEXT_SIZE_MIN)));
  useEffect(() => {
    document.documentElement.style.setProperty('--page-text-scale', String(size / 100));
    keep(SIZE_KEY, String(size));
  }, [size]);
  const setSize = useCallback((percent: number) => setState(clamp(percent)), []);
  return { size, setSize };
}

export function useReadingFont(): { font: ReadingFont; setFont: (font: ReadingFont) => void } {
  const [font, setFont] = useState<ReadingFont>(() => read(FONT_KEY, (v) => (isFont(v) ? v : 'default')));
  useEffect(() => keep(FONT_KEY, font), [font]);
  return { font, setFont };
}
