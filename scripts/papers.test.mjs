import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TYPE_COLORS } from '../src/graph/typeColors.ts';
import { PAPERS } from '../src/lib/useReading.ts';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const css = readFileSync('src/App.css', 'utf8');
const luminance = (c) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const block = (selector) => css.slice(css.indexOf(`${selector} {`)).split('}')[0];
const token = (b, name) => b.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))[1];
const light = block(":root[data-theme='light']");

describe('the light papers', () => {
  for (const paper of PAPERS) {
    const own = paper.key === 'cream' ? light : block(`:root[data-theme='light'][data-paper='${paper.key}']`);
    it(`${paper.key}: the canvas draws on the page's own colour, and text and links reach 7:1 (accents 4.5:1)`, () => {
      expect(token(own, 'page')).toBe(paper.page);
      for (const surface of ['page', 'surface-solid'].map((t) => rgb(token(own, t)))) {
        for (const t of ['ink', 'ink-2', 'muted', 'accent-ink']) expect(contrast(rgb(token(light, t)), surface), t).toBeGreaterThanOrEqual(7);
        for (const t of ['gold', 'silver', 'terra-ink', 'second-ink', 'third-ink']) expect(contrast(rgb(token(light, t)), surface), t).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`${paper.key}: a name reads at 4.5:1 on the strongest circle fill of the light map (0.5)`, () => {
      for (const [type, color] of Object.entries(TYPE_COLORS)) {
        const fill = rgb(color).map((v, i) => 0.5 * v + 0.5 * rgb(paper.page)[i]);
        expect(contrast(rgb(token(light, 'ink')), fill), type).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
