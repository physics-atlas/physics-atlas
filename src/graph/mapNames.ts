// Which concept names the map writes, and where, once zoomed out so far that a name
// at its own size is too small to read (Decision 77). Like a printed map: the name is
// written at a readable size beside its circle, more important concepts first, and one
// that would run into a name or circle already there is left out until you zoom in.
// Pure geometry in screen px, so it is tested without a browser.

/** A concept's name is never drawn smaller than this on screen. */
export const NAME_READABLE_PX = 14;
/** A relation's name smaller than this on screen is left out. */
export const RELATION_MIN_PX = 12;
const GAP = 3;
const LINE = 1.15;

export interface MapName {
  id: string;
  /** Centre and radius of the circle on screen */
  x: number;
  y: number;
  r: number;
  importance: number;
  /** Its own size on screen: at NAME_READABLE_PX or more it stays where the layout put it */
  ownPx: number;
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
export type NamePlace = 'own' | 'below' | 'above' | 'right' | 'left' | 'hidden';

const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
/** Whether a circle reaches into a box. */
const reaches = (n: MapName, b: Box) =>
  Math.hypot(n.x - Math.max(b.x1, Math.min(n.x, b.x2)), n.y - Math.max(b.y1, Math.min(n.y, b.y2))) < n.r;

export function placeNames(names: MapName[]): { places: Map<string, NamePlace>; boxes: Box[] } {
  const places = new Map<string, NamePlace>();
  const boxes: Box[] = [];
  const small: MapName[] = [];
  for (const n of names) {
    if (n.ownPx < NAME_READABLE_PX) {
      small.push(n);
      continue;
    }
    places.set(n.id, 'own');
    boxes.push({ x1: n.x + n.own.left, x2: n.x + n.own.right, y1: n.y + n.own.top, y2: n.y + n.own.bottom });
  }
  small.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.importance - a.importance || b.r - a.r || (a.id < b.id ? -1 : 1));
  for (const n of small) {
    const height = n.lines * NAME_READABLE_PX * LINE;
    const at = (x1: number, y1: number): Box => ({ x1, x2: x1 + n.width, y1, y2: y1 + height });
    const spots: [NamePlace, Box][] = [
      ['below', at(n.x - n.width / 2, n.y + n.r + GAP)],
      ['above', at(n.x - n.width / 2, n.y - n.r - GAP - height)],
      ['right', at(n.x + n.r + GAP, n.y - height / 2)],
      ['left', at(n.x - n.r - GAP - n.width, n.y - height / 2)],
    ];
    const free = (b: Box) => !boxes.some((o) => overlaps(b, o)) && !names.some((o) => o !== n && reaches(o, b));
    const spot = spots.find(([, b]) => free(b)) ?? (n.pinned ? spots[0] : undefined);
    places.set(n.id, spot?.[0] ?? 'hidden');
    if (spot) boxes.push(spot[1]);
  }
  return { places, boxes };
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
