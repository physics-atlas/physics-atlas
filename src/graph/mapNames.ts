// Which concept names the map writes, and where, once zoomed out so far that a name
// at its own size is too small to read (Decision 77). Like a printed map: the name is
// written at a readable size, larger for a more important concept — inside a big circle
// where it fits, else beside it, more important concepts first — and one that would run
// into a name or circle already there is left out until you zoom in (Decision 78).
// Pure geometry in screen px, so it is tested without a browser.

/** A concept's name is never drawn smaller than this on screen. */
export const NAME_READABLE_PX = 14;
/** A relation's name smaller than this on screen is left out. */
export const RELATION_MIN_PX = 12;
/** The most important concepts' names, on screen. */
export const NAME_TOP_PX = 20;
/** From this importance a concept's name is bold. */
export const NAME_BOLD_IMPORTANCE = 9;
const GAP = 3;
const LINE = 1.15;

/** How large a name is written zoomed out: 14px up to importance 5, then ever faster to 20px at 10. */
export function namePx(importance: number): number {
  const above = Math.max(0, Math.min(10, importance) - 5) / 5;
  return Math.round(2 * (NAME_READABLE_PX + (NAME_TOP_PX - NAME_READABLE_PX) * above ** 2)) / 2;
}

/** A name inside its circle, under the glyph: offsets in screen px, the name's from the centre, the glyph's from the top. */
export interface InsideName {
  px: number;
  width: number;
  lines: number;
  shift: number;
  iconTop: number;
  iconSize: number;
}
/** The glyph's height over a name inside, in radii: as large as the name leaves room for. */
const GLYPHS = [0.84, 0.7, 0.55, 0.45];
const GLYPH_MIN_PX = 12;
/** How far a name may run past the rim on each side, in radii. */
const SPILL = 0.1;

/**
 * The largest size from `max` down to `min` at which a name fits inside its circle under
 * its glyph, or undefined. `wrap` gives its lines' widths at a size and wrap width.
 */
export function nameInside(r: number, max: number, min: number, wrap: (px: number, width: number) => number[]): InsideName | undefined {
  const iconTop = 0.14 * r;
  for (let px = max; px >= min; px -= 1) {
    const widths = wrap(px, 1.8 * r);
    for (const glyph of GLYPHS) {
      const iconSize = glyph * r;
      if (iconSize < GLYPH_MIN_PX) break;
      const top = -r + iconTop + iconSize + 0.08 * r;
      const fits = widths.every((w, i) => {
        const y = Math.max(Math.abs(top + i * px * LINE), Math.abs(top + (i + 1) * px * LINE));
        return y < r && w / 2 <= Math.sqrt(r * r - y * y) + SPILL * r;
      });
      if (fits)
        return { px, width: Math.max(...widths), lines: widths.length, shift: top + (widths.length * px * LINE) / 2, iconTop, iconSize };
    }
  }
  return undefined;
}

export interface MapName {
  id: string;
  /** Centre and radius of the circle on screen */
  x: number;
  y: number;
  r: number;
  importance: number;
  /** Its own size on screen: from `px` it stays where the layout put it */
  ownPx: number;
  /** The size it's written at while its own is smaller (namePx) */
  px: number;
  /** The layout writes it inside its circle: there it stays from NAME_READABLE_PX */
  ownInside?: boolean;
  /** Where it fits inside its circle (nameInside) */
  inside?: InsideName;
  /** The name's box at its own size, as offsets from the centre */
  own: { left: number; right: number; top: number; bottom: number };
  /** Its lines at NAME_READABLE_PX */
  width: number;
  lines: number;
  /** What the reader is looking at: always written */
  pinned: boolean;
}

export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export type NamePlace = 'own' | 'inside' | 'below' | 'above' | 'right' | 'left' | 'hidden';

const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
/** Whether a circle reaches into a box. */
const reaches = (n: MapName, b: Box) =>
  Math.hypot(n.x - Math.max(b.x1, Math.min(n.x, b.x2)), n.y - Math.max(b.y1, Math.min(n.y, b.y2))) < n.r;

export function placeNames(names: MapName[]): { places: Map<string, NamePlace>; sizes: Map<string, number>; boxes: Box[] } {
  const places = new Map<string, NamePlace>();
  const sizes = new Map<string, number>();
  const boxes: Box[] = [];
  const small: MapName[] = [];
  for (const n of names) {
    if (n.ownPx < n.px && n.inside) {
      const { px, width, lines, shift } = n.inside;
      const height = lines * px * LINE;
      places.set(n.id, 'inside');
      sizes.set(n.id, px);
      boxes.push({ x1: n.x - width / 2, x2: n.x + width / 2, y1: n.y + shift - height / 2, y2: n.y + shift + height / 2 });
      continue;
    }
    if (n.ownPx < (n.ownInside ? NAME_READABLE_PX : n.px)) {
      small.push(n);
      continue;
    }
    places.set(n.id, 'own');
    boxes.push({ x1: n.x + n.own.left, x2: n.x + n.own.right, y1: n.y + n.own.top, y2: n.y + n.own.bottom });
  }
  small.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.importance - a.importance || b.r - a.r || (a.id < b.id ? -1 : 1));
  for (const n of small) {
    const spotsAt = (px: number): [NamePlace, Box][] => {
      const height = n.lines * px * LINE;
      const width = (n.width * px) / NAME_READABLE_PX;
      const at = (x1: number, y1: number): Box => ({ x1, x2: x1 + width, y1, y2: y1 + height });
      return [
        ['below', at(n.x - width / 2, n.y + n.r + GAP)],
        ['above', at(n.x - width / 2, n.y - n.r - GAP - height)],
        ['right', at(n.x + n.r + GAP, n.y - height / 2)],
        ['left', at(n.x - n.r - GAP - width, n.y - height / 2)],
      ];
    };
    const free = (b: Box) => !boxes.some((o) => overlaps(b, o)) && !names.some((o) => o !== n && reaches(o, b));
    // No room at its size: smaller, before it's left out.
    let px = n.px;
    let spot = spotsAt(px).find(([, b]) => free(b));
    if (!spot) {
      px = NAME_READABLE_PX;
      spot = spotsAt(px).find(([, b]) => free(b)) ?? (n.pinned ? spotsAt(px)[0] : undefined);
    }
    places.set(n.id, spot?.[0] ?? 'hidden');
    sizes.set(n.id, px);
    if (spot) boxes.push(spot[1]);
  }
  return { places, sizes, boxes };
}

/** Whether a name written along a line (centred at x, y, turned by `angle`) runs into any of the boxes. */
export function nameCrosses(x: number, y: number, angle: number, length: number, thickness: number, boxes: Box[]): boolean {
  const half = thickness / 2;
  const steps = Math.max(1, Math.ceil(length / Math.max(half, 1)));
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const d = (i / steps - 0.5) * length;
    return [x + d * Math.cos(angle), y + d * Math.sin(angle)];
  });
  return boxes.some((b) => points.some(([px, py]) => px > b.x1 - half && px < b.x2 + half && py > b.y1 - half && py < b.y2 + half));
}
