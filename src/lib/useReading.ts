import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_MAP_FONT, MAP_FONTS } from '../graph/conceptLayout';
import type { MapFont } from '../graph/conceptLayout';

// How the atlas pages read: the text size (Decision 66) and the font (Decision 67).
// Both kept in this browser, like the theme.

const SIZE_KEY = 'physics-atlas-text-size';
const FONT_KEY = 'physics-atlas-reading-font';
export const TEXT_SIZE_MIN = 100;
export const TEXT_SIZE_MAX = 200;
export const TEXT_SIZE_STEP = 10;

const clamp = (n: number) =>
  Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(n / TEXT_SIZE_STEP) * TEXT_SIZE_STEP));

/**
 * The fonts offered, each named as the reader sees it (src/assets/fonts/fonts.css).
 * The site's own font is Lexend (Decision 69), so it's the default here.
 */
export const READING_FONTS = [
  { key: 'default', label: 'Lexend (default)' },
  { key: 'opendyslexic', label: 'OpenDyslexic' },
  { key: 'open-sans', label: 'Open Sans' },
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
  // 'lexend' was its own choice before Lexend became the default.
  const [font, setFont] = useState<ReadingFont>(() => read(FONT_KEY, (v) => (isFont(v) ? v : 'default')));
  useEffect(() => keep(FONT_KEY, font), [font]);
  return { font, setFont };
}

const MAP_FONT_KEY = 'physics-atlas-map-font';
const isMapFont = (v: string | null): v is MapFont => MAP_FONTS.some((f) => f.key === v);

/**
 * The concept map's font (Decision 69), kept in this browser. The map is laid
 * out from glyph tables, so it needn't wait for the font; `loaded` turns true
 * once the font's file is in, and the map is drawn again in it.
 */
export function useMapFont(): { font: MapFont; setFont: (font: MapFont) => void; loaded: boolean } {
  const [font, setFont] = useState<MapFont>(() => read(MAP_FONT_KEY, (v) => (isMapFont(v) ? v : DEFAULT_MAP_FONT)));
  const [loaded, setLoaded] = useState<MapFont | null>(null);
  useEffect(() => {
    keep(MAP_FONT_KEY, font);
    let live = true;
    const family = MAP_FONTS.find((f) => f.key === font)!.label;
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    // Every face the map draws in: concept names upright, relation names italic, and both
    // bold when hovered or highlighted. A canvas never loads a face itself — it draws in
    // the next font of the list instead — so each is loaded before the map redraws.
    const faces = ['', 'italic ', 'bold ', 'italic bold '].map((style) => `${style}16px "${family}"`);
    Promise.all(fonts ? faces.map((f) => fonts.load(f)) : [])
      .catch(() => undefined)
      .then(() => {
        if (live) setLoaded(font);
      });
    return () => {
      live = false;
    };
  }, [font]);
  return { font, setFont, loaded: loaded === font };
}
