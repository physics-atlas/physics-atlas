import { describe, expect, it } from 'vitest';
import { nameCrosses, nameInside, namePx, NAME_READABLE_PX, NAME_TOP_PX, placeNames } from './mapNames';
import type { MapName } from './mapNames';

const name = (id: string, x: number, y: number, extra: Partial<MapName> = {}): MapName => ({
  id, x, y, r: 20, importance: 8, ownPx: 6, px: NAME_READABLE_PX, own: { left: -20, right: 20, top: -20, bottom: 20 }, width: 80, lines: 1, pinned: false, ...extra,
});

describe('placeNames', () => {
  it('leaves a name that is readable at its own size where the layout put it', () => {
    expect(placeNames([name('a', 0, 0, { ownPx: NAME_READABLE_PX })]).places.get('a')).toBe('own');
  });
  it('writes a small one below its circle, or above when the space below is taken', () => {
    const { places } = placeNames([name('a', 0, 0), name('b', 10, 50, { importance: 9 })]);
    expect(places.get('b')).toBe('below');
    expect(places.get('a')).toBe('above');
  });
  it('writes it beside the circle when below and above are both taken', () => {
    const { places } = placeNames([name('a', 0, 0), name('south', 0, 42, { importance: 9 }), name('north', 0, -42, { importance: 9 })]);
    expect(places.get('a')).toBe('right');
  });
  it('leaves out the less important of two names with no room for both, never a pinned one', () => {
    const crowd = [name('top', 0, 0, { importance: 10 }), name('low', 0, 38, { importance: 7 }), name('under', 0, 76), name('east', 60, 38, { importance: 9 }), name('west', -60, 38, { importance: 9 })];
    const { places, boxes } = placeNames(crowd);
    expect([...places.values()].filter((p) => p !== 'hidden')).toHaveLength(boxes.length);
    // Below, above and beside it are taken: the name waits until you zoom in.
    expect(places.get('low')).toBe('hidden');
    expect(placeNames(crowd.map((n) => ({ ...n, pinned: n.id === 'low' }))).places.get('low')).not.toBe('hidden');
  });
});

describe('a name says how important its concept is (Decision 78)', () => {
  it('grows from 14px to 20px with importance, never the other way', () => {
    const sizes = Array.from({ length: 10 }, (_, i) => namePx(i + 1));
    expect(sizes[0]).toBe(NAME_READABLE_PX);
    expect(sizes[9]).toBe(NAME_TOP_PX);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(namePx(10) - namePx(8)).toBeGreaterThanOrEqual(3);
  });
  it('is written at 14px where its own size has no room, before it is left out', () => {
    const wall = [name('a', 0, 0, { px: 20, width: 80 }), ...[-1, 1].flatMap((s) => [name(`v${s}`, 0, s * 60, { importance: 9, r: 19 }), name(`h${s}`, s * 90, 0, { importance: 9, r: 45 })])];
    const { places, sizes } = placeNames(wall);
    expect(places.get('a')).not.toBe('hidden');
    expect(sizes.get('a')).toBe(NAME_READABLE_PX);
  });
  it('stays inside a big circle at its own size from 14px, and beside a small one until it reaches its size', () => {
    expect(placeNames([name('a', 0, 0, { ownPx: 15, px: 20, ownInside: true })]).places.get('a')).toBe('own');
    expect(placeNames([name('a', 0, 0, { ownPx: 15, px: 20 })]).places.get('a')).toBe('below');
  });
});

describe('nameInside', () => {
  const wrap = (chars: number) => (px: number) => [chars * px * 0.6];
  it('writes a name inside its circle where it fits, the glyph above it', () => {
    const fit = nameInside(60, 20, 14, wrap(6))!;
    expect(fit.px).toBe(20);
    expect(fit.shift - (fit.px * 1.15) / 2).toBeGreaterThan(-60 + fit.iconTop + fit.iconSize);
  });
  it('takes a smaller size before giving up, and gives up below the smallest', () => {
    expect(nameInside(40, 20, 14, wrap(9))!.px).toBeLessThan(20);
    expect(nameInside(20, 20, 14, wrap(9))).toBeUndefined();
  });
});

describe('nameCrosses', () => {
  const box = [{ x1: 0, y1: 0, x2: 50, y2: 20 }];
  it('sees a turned name that runs into a box, and one that misses it', () => {
    expect(nameCrosses(25, 40, Math.PI / 2, 60, 12, box)).toBe(true);
    expect(nameCrosses(25, 40, 0, 60, 12, box)).toBe(false);
  });
});
