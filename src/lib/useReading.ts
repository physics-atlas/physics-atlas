import { useEffect, useState, useSyncExternalStore } from 'react';
import { mapFontFamily } from '../graph/conceptLayout';
import type { MapFont } from '../graph/conceptLayout';

// How the whole site reads (Decision 77): font, text size, spacing and the light
// theme's paper, set in the header's Reading menu and kept in this browser. One store,
// because the menu, the pages and the map's canvas all follow it; the page's own
// styles read it from <html> (App.css).

export const TEXT_SIZE_MIN = 100;
export const TEXT_SIZE_MAX = 200;
export const TEXT_SIZE_STEP = 10;

/** The fonts offered, each named as the reader sees it (src/assets/fonts/fonts.css); the map is laid out for each. */
export const READING_FONTS: { key: MapFont; label: string }[] = [
  { key: 'lexend', label: 'Lexend' },
  { key: 'opendyslexic', label: 'OpenDyslexic' },
  { key: 'open-sans', label: 'Open Sans' },
];
export const SPACINGS = [
  { key: 'standard', label: 'Standard' },
  { key: 'wide', label: 'Wide' },
  { key: 'widest', label: 'Widest' },
] as const;
/** `page` is App.css's --page for each: the canvas can't use CSS variables. */
export const PAPERS = [
  { key: 'cream', label: 'Cream', page: '#f8f1e0' },
  { key: 'blue', label: 'Pale blue', page: '#e6eef8' },
  { key: 'grey', label: 'Pale grey', page: '#ebebe8' },
] as const;

export type Spacing = (typeof SPACINGS)[number]['key'];
export type Paper = (typeof PAPERS)[number]['key'];
export interface Reading {
  font: MapFont;
  size: number;
  spacing: Spacing;
  paper: Paper;
}

const KEYS: Record<keyof Reading, string> = {
  font: 'physics-atlas-reading-font',
  size: 'physics-atlas-text-size',
  spacing: 'physics-atlas-spacing',
  paper: 'physics-atlas-paper',
};
/** The map's font was a choice of its own before (Decision 69). */
const OLD_MAP_FONT_KEY = 'physics-atlas-map-font';

const oneOf = <K extends string>(options: readonly { key: K }[], value: string | null, fallback: K): K =>
  options.find((o) => o.key === value)?.key ?? fallback;

export const clampSize = (n: number) =>
  Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(n / TEXT_SIZE_STEP) * TEXT_SIZE_STEP));

/** The settings as stored; anything missing or unknown falls back to the default. */
export function readingFrom(get: (key: string) => string | null): Reading {
  return {
    font: oneOf(READING_FONTS, get(KEYS.font), oneOf(READING_FONTS, get(OLD_MAP_FONT_KEY), 'lexend')),
    size: clampSize(Number(get(KEYS.size)) || TEXT_SIZE_MIN),
    spacing: oneOf(SPACINGS, get(KEYS.spacing), 'standard'),
    paper: oneOf(PAPERS, get(KEYS.paper), 'cream'),
  };
}

function apply(r: Reading) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.font = r.font;
  root.dataset.spacing = r.spacing;
  root.dataset.paper = r.paper;
  root.style.setProperty('--page-text-scale', String(r.size / 100));
}

let current = readingFrom((key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
});
apply(current);
const listeners = new Set<() => void>();

export function setReading(change: Partial<Reading>) {
  current = { ...current, ...change };
  apply(current);
  try {
    for (const key of Object.keys(change) as (keyof Reading)[]) localStorage.setItem(KEYS[key], String(current[key]));
    if (change.font) localStorage.removeItem(OLD_MAP_FONT_KEY);
  } catch {
    // private mode / quota — the choice just won't persist
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useReading = (): Reading => useSyncExternalStore(subscribe, () => current);

/**
 * Whether the map's font file is in: the map is laid out from glyph tables, so it
 * needn't wait for the font, and is drawn again in it once this turns true.
 */
export function useMapFontLoaded(font: MapFont): boolean {
  const [loaded, setLoaded] = useState<MapFont | null>(null);
  useEffect(() => {
    let live = true;
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    // Both faces the map draws in: relation names regular, concept names bold. A canvas
    // never loads a face itself — it draws in the next font of the list instead.
    Promise.all(fonts ? ['', 'bold '].map((style) => fonts.load(`${style}16px ${mapFontFamily(font)}`)) : [])
      .catch(() => undefined)
      .then(() => {
        if (live) setLoaded(font);
      });
    return () => {
      live = false;
    };
  }, [font]);
  return loaded === font;
}
