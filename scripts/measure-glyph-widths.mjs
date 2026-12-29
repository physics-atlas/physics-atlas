#!/usr/bin/env node
// Measures the advance width of every character the map's names may use, in
// each of the map's fonts (Lexend, OpenDyslexic, Open Sans), and writes
// src/graph/glyphWidths.json — the tables the concept layout sizes names with,
// so it can run at build time without a browser (src/graph/conceptLayout.ts).
// The fonts are the site's own files (src/assets/fonts). A character a font
// lacks falls back to the system font: there the width is the larger of the
// system font here (Segoe UI on Windows) and Arial, so a name measured from
// the table is never shorter than it's drawn.
// Run by hand when a map font changes: `node scripts/measure-glyph-widths.mjs`
// (needs Chrome, like the smoke test).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/graph/glyphWidths.json');
const FONTS = join(ROOT, 'src/assets/fonts');
// Chrome, found as the smoke test finds it (CHROME_BIN overrides).
const CHROME =
  process.env.CHROME_BIN ??
  {
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  }[process.platform] ??
  '/usr/bin/google-chrome';
// Basic Latin, Latin-1, Latin Extended-A, Greek, general punctuation, arrows, maths.
const RANGES = [
  [0x20, 0x7e],
  [0xa0, 0x17f],
  [0x391, 0x3c9],
  [0x2010, 0x2027],
  [0x2190, 0x2199],
  [0x2200, 0x22ff],
];
const chars = RANGES.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)));

// Each map font: its family and its faces. Relation names are regular, concept names
// bold; nothing on the map is italic (Decision 77).
const face = (dir, sets) =>
  ['400', '700'].flatMap((weight) => sets.map((set) => ({ file: `${dir}/${dir}-${set}-${weight}-normal.woff2`, weight })));
const MAP_FONTS = {
  lexend: { family: 'Lexend', faces: face('lexend', ['latin', 'latin-ext']) },
  opendyslexic: { family: 'OpenDyslexic', faces: face('opendyslexic', ['latin']) },
  'open-sans': { family: 'Open Sans', faces: face('open-sans', ['latin', 'latin-ext']) },
};
const fonts = Object.fromEntries(
  Object.entries(MAP_FONTS).map(([key, { family, faces }]) => [
    key,
    { family, faces: faces.map((f) => ({ weight: f.weight, data: readFileSync(join(FONTS, f.file)).toString('base64') })) },
  ]),
);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
const tables = await page.evaluate(
  async (chars, fonts) => {
    const ctx = document.createElement('canvas').getContext('2d');
    const out = {};
    for (const [key, { family, faces }] of Object.entries(fonts)) {
      for (const f of faces) {
        const face = new FontFace(family, `url(data:font/woff2;base64,${f.data})`, { weight: f.weight });
        document.fonts.add(await face.load());
      }
      const STACKS = [`"${family}", system-ui, -apple-system, "Segoe UI", sans-serif`, `"${family}", Arial, sans-serif`];
      const widths = (weight) =>
        Object.fromEntries(
          chars.map((c) => {
            const w = Math.max(
              ...STACKS.map((stack) => {
                ctx.font = `${weight} 1000px ${stack}`;
                return ctx.measureText(c).width;
              }),
            );
            return [c, Math.ceil(w)];
          }),
        );
      out[key] = { em: 1000, normal: widths('400'), bold: widths('700') };
    }
    return out;
  },
  chars,
  fonts,
);
await browser.close();
writeFileSync(OUT, JSON.stringify(tables) + '\n');
console.log(`✓ ${chars.length} characters × ${Object.keys(tables).join(', ')} → src/graph/glyphWidths.json`);
