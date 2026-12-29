import { describe, expect, it } from 'vitest';
import { nameCrosses, NAME_READABLE_PX, placeNames } from './mapNames';
import type { MapName } from './mapNames';

const name = (id: string, x: number, y: number, extra: Partial<MapName> = {}): MapName => ({
  id, x, y, r: 20, importance: 8, ownPx: 6, own: { left: -20, right: 20, top: -20, bottom: 20 }, width: 80, lines: 1, pinned: false, ...extra,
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

describe('nameCrosses', () => {
  const box = [{ x1: 0, y1: 0, x2: 50, y2: 20 }];
  it('sees a turned name that runs into a box, and one that misses it', () => {
    expect(nameCrosses(25, 40, Math.PI / 2, 60, 12, box)).toBe(true);
    expect(nameCrosses(25, 40, 0, 60, 12, box)).toBe(false);
  });
});
