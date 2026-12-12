// Learning concepts (learning goals, resources, misconceptions) are of
// secondary value on the map (Decision 62): the layout's search never sees
// them, so neither their positions nor their crossings move the physics.
// Once a group is laid out, each is set close around the concept it hangs
// off, in the freest direction, clear of other concepts and of relation names.
// Cheap and deterministic, so it runs wherever a layout is packed, shipped or not.
import { coversName, labelFrame, labelRoom } from './layoutOptimize';
import type { LabelFrame, NodeBox, Pos, Positions, Segment, SegmentLabel, SegmentLabels } from './layoutOptimize';

/** One of a learning concept's relations. */
export interface SatelliteLink {
  /** The concept at the other end */
  id: string;
  /** Whether the learning concept is the relation's source (the arrow points away) */
  out: boolean;
  label?: SegmentLabel;
}

/** A learning concept placed after its group: in this order, each after one it hangs off. */
export interface Satellite {
  id: string;
  /** Set beside the biggest of these already placed */
  links: SatelliteLink[];
}

/** Directions tried around the concept. */
const ANGLES = 24;
/**
 * Rings tried outward when every direction is taken, each a fifth of the new
 * concept's width further (at least MIN_REACH): fine enough that a big
 * proposal stops at the first free spot, not a whole circle past it.
 */
const RINGS = 16;
const RING_STEP = 0.2;
/** Clear space around a placed concept's box. */
const MARGIN = 10;
/** The shortest free line from a concept to a learning concept, beyond both circles. */
const MIN_REACH = 36;

const overlaps = (a: Pos, ab: NodeBox, b: Pos, bb: NodeBox) =>
  a.x + ab.left - MARGIN < b.x + bb.right &&
  b.x + bb.left - MARGIN < a.x + ab.right &&
  a.y + ab.top - MARGIN < b.y + bb.bottom &&
  b.y + bb.top - MARGIN < a.y + ab.bottom;

/** Whether the segment p→q passes through the circle at c. */
function crossesCircle(p: Pos, q: Pos, c: Pos, r: number): boolean {
  const dx = q.x - p.x, dy = q.y - p.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / len2));
  return Math.hypot(p.x + t * dx - c.x, p.y + t * dy - c.y) < r + 4;
}

/** The smallest angle between `a` and any of `taken` (radians, 0 to π). */
function angularGap(a: number, taken: number[]): number {
  let gap = Math.PI;
  for (const t of taken) gap = Math.min(gap, Math.abs(((a - t + 3 * Math.PI) % (2 * Math.PI)) - Math.PI));
  return gap;
}

/**
 * The group's positions with its learning concepts added around the concepts
 * they hang off. `pos` holds the group's laid-out concepts; `segments` and
 * `labels` its relations and their names, which the new concepts keep clear of.
 */
export function placeSatellites(
  pos: Positions,
  satellites: Satellite[],
  boxes: Record<string, NodeBox>,
  segments: Segment[] = [],
  labels: SegmentLabels = [],
): Positions {
  if (!satellites.length) return pos;
  const out: Positions = { ...pos };
  // Lines already drawn from each concept, to keep new ones out of their way.
  const lines = new Map<string, string[]>();
  const link = (a: string, b: string) => {
    lines.set(a, [...(lines.get(a) ?? []), b]);
    lines.set(b, [...(lines.get(b) ?? []), a]);
  };
  // The names on the lines drawn so far, with their two ends.
  const names: { frame: LabelFrame; ends: [string, string] }[] = [];
  const frameOf = (s: string, t: string, at: Positions, label?: SegmentLabel) =>
    label && at[s] && at[t] ? labelFrame(at[s], at[t], boxes[s].radius, boxes[t].radius, label) : null;
  segments.forEach(([s, t], i) => {
    link(s, t);
    const frame = frameOf(s, t, out, labels[i]);
    if (frame) names.push({ frame, ends: [s, t] });
  });
  const ends = (s: Satellite, l: SatelliteLink): [string, string] => (l.out ? [s.id, l.id] : [l.id, s.id]);

  for (const s of satellites) {
    const anchors = s.links.filter((l) => out[l.id] && boxes[l.id]);
    if (!anchors.length || !boxes[s.id]) continue;
    const anchorLink = anchors.reduce((a, b) => (boxes[b.id].radius > boxes[a.id].radius ? b : a));
    const anchor = anchorLink.id;
    const at = out[anchor];
    const box = boxes[s.id];
    const taken = (lines.get(anchor) ?? []).filter((id) => out[id]).map((id) => Math.atan2(out[id].y - at.y, out[id].x - at.x));
    const base = Math.max(labelRoom(boxes[anchor].radius, box.radius, anchorLink.label), boxes[anchor].radius + box.radius + MIN_REACH);
    const step = Math.max(MIN_REACH, RING_STEP * (box.right - box.left));
    const others = Object.keys(out).filter((id) => id !== anchor);
    let best: { p: Pos; collisions: number; gap: number } | null = null;
    for (let ring = 0; ring < RINGS; ring++) {
      const reach = base + ring * step;
      for (let k = 0; k < ANGLES; k++) {
        // Start straight down and alternate sides, so ties settle the same way every time.
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * ((2 * Math.PI) / ANGLES);
        const p = { x: at.x + reach * Math.cos(a), y: at.y + reach * Math.sin(a) };
        let collisions = 0;
        for (const id of others) {
          if (overlaps(p, box, out[id], boxes[id])) collisions++;
          else if (crossesCircle(at, p, out[id], boxes[id].radius)) collisions++;
        }
        // It mustn't cover a name already drawn…
        for (const n of names) if (coversName(n.frame, p, box)) collisions++;
        // …nor its own lines' names be covered.
        const trial = { ...out, [s.id]: p };
        for (const l of anchors) {
          const [from, to] = ends(s, l);
          const frame = frameOf(from, to, trial, l.label);
          if (!frame) continue;
          if (frame.visible < (l.label?.length ?? 0)) collisions++;
          for (const id of Object.keys(out)) if (id !== from && id !== to && coversName(frame, out[id], boxes[id])) collisions++;
        }
        const gap = angularGap(a, taken);
        if (!best || collisions < best.collisions || (collisions === best.collisions && gap > best.gap + 1e-9))
          best = { p, collisions, gap };
      }
      if (best && best.collisions === 0) break;
    }
    out[s.id] = best!.p;
    for (const l of anchors) {
      link(s.id, l.id);
      const [from, to] = ends(s, l);
      const frame = frameOf(from, to, out, l.label);
      if (frame) names.push({ frame, ends: [from, to] });
    }
  }
  return out;
}

/**
 * New concepts (proposals, a draft's ghost) set around the concepts they
 * connect to, the same way: every placed concept stays fixed, a chain of new
 * ones follows its anchor, and they keep clear of the names in `base` (the
 * relations already drawn). A big new concept lands beside its connection,
 * not wherever a local push would leave it (Decision 65). Returns the
 * positions of the ones that connect to something; the rest are left out.
 */
export function placeAround(
  fixed: Positions,
  newIds: string[],
  segments: Segment[],
  labels: SegmentLabels,
  boxes: Record<string, NodeBox>,
  base: { segments: Segment[]; labels: SegmentLabels } = { segments: [], labels: [] },
): Positions {
  const isNew = new Set(newIds);
  const linksOf = (id: string): SatelliteLink[] =>
    segments.flatMap(([s, t], i): SatelliteLink[] =>
      s === id && t !== id ? [{ id: t, out: true, label: labels[i] }] : t === id && s !== id ? [{ id: s, out: false, label: labels[i] }] : [],
    );
  // In placing order: first those tied to a placed concept, then those tied to them.
  const reached = new Set(Object.keys(fixed).filter((id) => !isNew.has(id)));
  const order: Satellite[] = [];
  for (let added = true; added; ) {
    added = false;
    for (const id of newIds) {
      if (reached.has(id)) continue;
      const links = linksOf(id);
      if (!links.some((l) => reached.has(l.id))) continue;
      order.push({ id, links });
      reached.add(id);
      added = true;
    }
  }
  const start: Positions = Object.fromEntries(Object.entries(fixed).filter(([id]) => !isNew.has(id)));
  const placed = placeSatellites(start, order, boxes, base.segments, base.labels);
  return Object.fromEntries(order.flatMap((s) => (placed[s.id] ? [[s.id, placed[s.id]]] : [])));
}
