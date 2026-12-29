// The concept map's layout as a pure function of the graph — no Cytoscape,
// no DOM — so the build works it out once (scripts/build-layout.mjs →
// src/data/conceptLayout.json) and every visitor gets it ready-made. Names
// are sized from a measured glyph table (glyphWidths.json) rather than the
// visitor's own font, so the result is the same on every machine.
import glyphs from './glyphWidths.json';
import type { ConceptGraph, GraphEdge, GraphNode } from '../data/types';
import {
  assumedConceptIds,
  buildConceptIndex,
  edgeWeight,
  effectiveImportance,
  INSIDE_LABEL_RADIUS,
  labelSize,
  nodeRadius,
  normalizeRelationship,
  relationFontSize,
} from './concepts';
import { arrangeComponent, better, clearance, createRng, layoutKey, packComponents, scoreLayout, SPACING, untangle } from './layoutOptimize';
import { clearLines } from './evenLayout';
import { placeSatellites } from './satellites';
import type { Satellite } from './satellites';
import { LEARNING_TYPES } from './typeColors';
import type { NodeBox, Positions, Segment, SegmentLabel, SegmentLabels } from './layoutOptimize';

/** A line's width in model px when zoomed in. */
export const EDGE_WIDTH = 1.5;
/** Cytoscape hides a name smaller than this on screen ('min-zoomed-font-size'). */
export const MIN_LABEL_PX = 9;
/** The arrowheads' 'arrow-scale'. */
export const ARROW_SCALE = 0.8;
/** Where a specific concept's name (under its circle) wraps. */
const NODE_LABEL_WIDTH = 140;
/** The gap between a circle and the name under it ('text-margin-y'). */
export const NODE_LABEL_MARGIN = 4;
/** Arrangements tried per component; the best one is kept. */
export const SEARCH_SEEDS = 24;
/**
 * Whether the clustered arrangement is offered (Decision 47). Off for now: on
 * one 112-concept group its search made a build take ~15 minutes, and Even
 * reads better. Off, the build skips its search, the map shows Even only and
 * the control bar has no arrangement switch. The code stays; `true` brings it back.
 */
export const CLUSTERED_LAYOUT = false;
const COMPONENT_GAP = 120 * SPACING;
const LONE_NODE_GAP = 40 * SPACING;
const LEARNING = new Set<string>(LEARNING_TYPES);

type Measure = (line: string, font: number, bold: boolean) => number;

/**
 * The map's fonts (Decision 69): Lexend, or OpenDyslexic for readers who find
 * it easier. Each has its own glyph table and its own layout — OpenDyslexic
 * runs about 40% wider, so its map is laid out with more room.
 */
export const MAP_FONTS = [
  { key: 'lexend', label: 'Lexend', family: '"Lexend", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { key: 'opendyslexic', label: 'OpenDyslexic', family: '"OpenDyslexic", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { key: 'open-sans', label: 'Open Sans', family: '"Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif' },
] as const;
export type MapFont = (typeof MAP_FONTS)[number]['key'];
export const DEFAULT_MAP_FONT: MapFont = 'lexend';
export const mapFontFamily = (font: MapFont): string => MAP_FONTS.find((f) => f.key === font)!.family;

const FALLBACK_EM = 0.6;

/** A line's width in px in a map font, from its glyph table (unknown characters at 0.6 em). */
export function glyphMeasureFor(font: MapFont): Measure {
  const table = glyphs[font];
  return (line, size, bold) => {
    const widths = (bold ? table.bold : table.normal) as Record<string, number>;
    let w = 0;
    for (const c of line) w += widths[c] ?? FALLBACK_EM * table.em;
    return (w * size) / table.em;
  };
}

/** The default font's measure (Lexend). */
export const glyphMeasure: Measure = glyphMeasureFor(DEFAULT_MAP_FONT);

/** How a concept's circle and name are drawn — shared with GraphView's styles. */
export function nodeLabelLayout(node: GraphNode, degree: number) {
  const importance = effectiveImportance(node, degree);
  const radius = nodeRadius(node, degree);
  const inside = radius >= INSIDE_LABEL_RADIUS;
  return {
    radius,
    importance,
    inside,
    fontSize: labelSize(importance, radius),
    // A big concept's name sits inside its circle, in its lower half.
    labelWidth: inside ? 1.5 * radius : NODE_LABEL_WIDTH,
    // Room for the badge line: inside, the circle's full width.
    labelWidthWide: inside ? 2 * radius : 220,
    labelShift: inside ? 0.4 * radius : NODE_LABEL_MARGIN,
  };
}

/** Cytoscape's 'text-wrap: wrap': greedy, at whitespace, a too-long word on its own line. */
export function wrapWidths(text: string, font: number, max: number, measure: Measure, bold = false): number[] {
  const out: number[] = [];
  for (const line of text.split('\n')) {
    if (measure(line, font, bold) <= max) {
      out.push(measure(line, font, bold));
      continue;
    }
    let sub = '';
    for (const m of line.matchAll(/(\S+)(\s*)/g)) {
      const [, word, sep] = m;
      const test = sub ? sub + word + sep : word;
      if (measure(test, font, bold) <= max) sub = sub ? test : word + sep;
      else {
        if (sub) out.push(measure(sub, font, bold));
        sub = word + sep;
      }
    }
    if (sub.trim()) out.push(measure(sub, font, bold));
  }
  return out;
}

/**
 * Where a relation's name wraps, in em (× its font size, so the same words
 * share a line at any size): a short name stays on one line; a longer one
 * wraps at RELATION_WRAP_EM, into RELATION_MAX_LINES lines at most — wider if
 * it must. Shorter names along the line let them be drawn larger (Decision 69).
 * A status line under it ("(proposed)") never wraps.
 */
export const RELATION_WRAP_EM = 7;
export const RELATION_MAX_LINES = 3;
export function relationWrapEm(text: string, measure: Measure): number {
  const SIZE = 100;
  const [name, ...status] = text.split('\n');
  const full = measure(name, SIZE, false);
  const longestWord = Math.max(0, ...name.split(/\s+/).map((w) => measure(w, SIZE, false)));
  let max = Math.max(longestWord, Math.min(full, RELATION_WRAP_EM * SIZE));
  while (max < full && wrapWidths(name, SIZE, max, measure).length > RELATION_MAX_LINES) max *= 1.05;
  return Math.max(max, ...status.map((l) => measure(l, SIZE, false))) / SIZE;
}

/** How many lines a name wraps to at a font size and wrap width. */
export function wrappedLineCount(text: string, font: number, max: number, measure: Measure = glyphMeasure, bold = false): number {
  return wrapWidths(text, font, max, measure, bold).length;
}

/** Inside a big circle, the type glyph sits above the name: 42% of the
 *  circle, its top edge at a quarter of the radius. When a name wrapping to
 *  several lines would reach up into it, the glyph first rises toward the rim,
 *  then shrinks (down to 40% of its size) — the name matters more than the
 *  glyph. Offsets in px from the circle's top. */
export function insideIcon(radius: number, labelShift: number, lines: number, fontSize: number) {
  const full = 0.84 * radius;
  const top = 0.255 * radius;
  const highest = 0.12 * radius;
  // The name's top edge, less its outline and a gap that grows with the font.
  const bottom = radius + labelShift - (lines * fontSize) / 2 - 0.3 * fontSize - 6;
  const size = Math.max(0.4 * full, Math.min(full, bottom - highest));
  return { iconSize: size, iconTop: Math.max(highest, Math.min(top, bottom - size)) };
}

/** A concept's label-inclusive extent, as offsets from its centre (NodeBox). */
export function conceptNodeBox(node: GraphNode, degree: number, measure: Measure = glyphMeasure): NodeBox {
  const { radius, inside, fontSize, labelWidth, labelShift } = nodeLabelLayout(node, degree);
  const lines = wrapWidths(node.label, fontSize, labelWidth, measure, true);
  // A name near the wrap width may stay on one line in a narrower font than
  // the table's: the box takes the wrapped height and the unwrapped width.
  const oneLine = Math.max(0, ...node.label.split('\n').map((l) => measure(l, fontSize, true)));
  const widest = Math.ceil(Math.max(...lines, Math.min(oneLine, labelWidth)));
  if (inside) {
    // Inside the circle on its plate (4px padding) — a name with a word too
    // long to wrap runs past the rim.
    const half = Math.max(radius, widest / 2 + 4);
    const bottom = Math.max(radius, labelShift + (lines.length * fontSize) / 2 + 4);
    return { radius, left: -half, right: half, top: -radius, bottom };
  }
  const half = Math.max(radius, widest / 2);
  return { radius, left: -half, right: half, top: -radius, bottom: radius + NODE_LABEL_MARGIN + lines.length * fontSize };
}

/** The text a relation is drawn with: its name, and the status (if any) on a second line. */
export function relationText(edge: GraphEdge, status?: string): string {
  const relation = normalizeRelationship(edge.relationship) ?? edge.relationship.trim();
  return [relation, status ? `(${status})` : ''].filter(Boolean).join('\n');
}

/**
 * A relation's name as the layout needs it: in the font it's drawn in
 * (relationFontSize), wrapped where Cytoscape wraps it, plus its plate
 * and the arrowhead that shifts it.
 */
export function relationLabelBox(
  text: string,
  radii: [number, number],
  importances: [number, number],
  measure: Measure = glyphMeasure,
): SegmentLabel | undefined {
  if (!text.trim()) return undefined;
  const { px } = edgeWeight(radii, importances);
  const font = relationFontSize(radii, importances);
  const widths = wrapWidths(text, font, relationWrapEm(text, measure) * font, measure);
  const length = Math.max(0, ...widths);
  const lines = widths.length;
  // The arrowhead, as Cytoscape sizes it (max((width·13.37)^0.9, 29) × arrow-scale),
  // at the zoom where the name first shows — the farthest out, where lines
  // and so arrows are widest in model px; closer in it only gets smaller.
  const legibleZoom = MIN_LABEL_PX / font;
  const width = Math.max(EDGE_WIDTH, px / legibleZoom);
  const arrow = ARROW_SCALE * Math.max((width * 13.37) ** 0.9, 29);
  // The plate (text-background-padding 2) on every side.
  return { length: length + 4, thickness: lines * font * 1.2 + 4, arrow };
}

export interface ConceptComponent {
  ids: string[];
  segments: Segment[];
  /** Each segment's relation name — its line gets the room the name needs */
  labels: SegmentLabels;
  /** Concept → what it assumes: pulled close, never drawn */
  ties: Segment[];
  /** Learning concepts set around the group once it's laid out (Decision 62), in placing order */
  satellites?: Satellite[];
}

export interface ConceptLayoutInput {
  /** Connected groups, largest first (relations and assumptions both connect) */
  components: ConceptComponent[];
  /** Concepts with neither: they share one row */
  loneIds: string[];
  boxes: Record<string, NodeBox>;
  /** Each concept's importance as the map uses it: when zooming in reveals it */
  importance: Record<string, number>;
  /** Changes whenever anything the layout depends on does */
  key: string;
}

/**
 * Everything the layout needs from the graph: components, boxes, names — the
 * names measured in the map's font. The key doesn't depend on the font: each
 * font's layout is shipped under the same key.
 */
export function conceptLayoutInput(graph: ConceptGraph, font: MapFont = DEFAULT_MAP_FONT): ConceptLayoutInput {
  const measure = glyphMeasureFor(font);
  const index = buildConceptIndex(graph);
  const degree = (id: string) => index.degree.get(id) ?? 0;
  const boxes = Object.fromEntries(graph.nodes.map((n) => [n.id, conceptNodeBox(n, degree(n.id), measure)]));
  const importance = Object.fromEntries(graph.nodes.map((n) => [n.id, nodeLabelLayout(n, degree(n.id)).importance]));
  const ties: Segment[] = graph.nodes.flatMap((n) =>
    assumedConceptIds(n).filter((a) => index.byId.has(a)).map((a) => [n.id, a] as Segment),
  );
  const edges = graph.edges.filter((e) => index.byId.has(e.source) && index.byId.has(e.target));
  const pairs: Segment[] = [...edges.map((e) => [e.source, e.target] as Segment), ...ties];
  // Components join through relations and through assumptions (ties): an
  // assumed concept is laid out next to what assumes it, though no line is drawn.
  const groupsOf = (ids: string[]) => {
    const parent = new Map(ids.map((id) => [id, id]));
    const find = (x: string): string => {
      while (parent.get(x) !== x) {
        parent.set(x, parent.get(parent.get(x)!)!);
        x = parent.get(x)!;
      }
      return x;
    };
    for (const [a, b] of pairs) if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
    const groups = new Map<string, string[]>();
    for (const id of ids) groups.set(find(id), [...(groups.get(find(id)) ?? []), id]);
    return [...groups.values()];
  };
  // Learning concepts are left out of the search (Decision 62): a group of the
  // others is laid out alone, and the learning concepts reachable from it are
  // its satellites, placed around it afterwards (placeSatellites).
  const learning = new Set<string>(graph.nodes.filter((n) => LEARNING.has(n.type)).map((n) => n.id));
  const neighbours = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  }
  const cores = groupsOf(graph.nodes.filter((n) => !learning.has(n.id)).map((n) => n.id))
    .filter((ids) => ids.length > 1)
    .sort((a, b) => b.length - a.length);
  const claimed = new Set(cores.flat());
  const satelliteIds = cores.map((ids) => {
    const order: string[] = [];
    const queue = [...ids];
    while (queue.length) {
      const id = queue.shift()!;
      for (const n of neighbours.get(id) ?? [])
        if (learning.has(n) && !claimed.has(n)) {
          claimed.add(n);
          order.push(n);
          queue.push(n);
        }
    }
    return order;
  });
  // The rest (concepts alone but for learning concepts, and learning concepts
  // on their own) are laid out as before.
  const rest = groupsOf(graph.nodes.map((n) => n.id).filter((id) => !claimed.has(id)));
  const all = [
    ...cores.map((ids, i) => ({ ids, satellites: satelliteIds[i] })),
    ...rest.map((ids) => ({ ids, satellites: [] as string[] })),
  ].sort((a, b) => b.ids.length + b.satellites.length - a.ids.length - a.satellites.length);
  const l = (n: GraphNode) => nodeLabelLayout(n, degree(n.id));
  const nameBox = (e: GraphEdge) => {
    const [s, t] = [index.byId.get(e.source)!, index.byId.get(e.target)!];
    return relationLabelBox(relationText(e), [l(s).radius, l(t).radius], [l(s).importance, l(t).importance], measure);
  };
  const components = all
    .filter(({ ids }) => ids.length > 1)
    .map(({ ids, satellites }) => {
      const inside = new Set(ids);
      const own = edges.filter((e) => inside.has(e.source) && inside.has(e.target));
      return {
        ids,
        segments: own.map((e) => [e.source, e.target] as Segment),
        labels: own.map(nameBox),
        ties: ties.filter(([a, b]) => inside.has(a) && inside.has(b)),
        satellites: satellites.map((id) => {
          const lines = edges
            .filter((e) => (e.source === id || e.target === id) && e.source !== e.target)
            .map((e) => ({ id: e.source === id ? e.target : e.source, out: e.source === id, label: nameBox(e) }));
          // An assumption draws no line, but may still be what it's set beside.
          const assumed = (neighbours.get(id) ?? [])
            .filter((n) => !lines.some((l) => l.id === n))
            .map((n) => ({ id: n, out: true }));
          return { id, links: [...lines, ...assumed] };
        }),
      };
    });
  const loneIds = all.filter(({ ids }) => ids.length === 1).map(({ ids }) => ids[0]);
  // The key is built from the data the sizes come from, never from measured
  // sizes: Node (the build) and a browser can differ in a float's last digit.
  const shape = graph.nodes.map((n) => [n.type, n.generality, n.importance, degree(n.id), n.label].join('/'));
  const names = components.flatMap((c) => edges.filter((e) => c.ids.includes(e.source)).map((e) => relationText(e)));
  const key = layoutKey(
    graph.nodes.map((n) => n.id),
    components.flatMap((c) => [...c.segments, ...c.ties.map(([a, b]) => [a, `assumes:${b}`] as Segment)]),
    `concepts|${shape.join('|')}|${names.join('|')}`,
  );
  return { components, loneIds, boxes, importance, key };
}

/** The seeds a component's search tries, the quick first arrangement first. */
export const searchSeeds = (comp: number, ids: string[]): number[] => [
  1 + comp,
  ...(ids.length >= 3 ? Array.from({ length: SEARCH_SEEDS }, (_, k) => 1 + comp + 7919 * (k + 1)) : []),
];

/** One arrangement of one component, from one seed. */
export function arrangeConceptComponent(input: ConceptLayoutInput, comp: number, seed: number) {
  const c = input.components[comp];
  return arrangeComponent(c.ids, c.segments, input.boxes, createRng(seed), c.labels, c.ties);
}

/** The whole search, every component and seed: what the build ships. */
export function searchConceptLayout(input: ConceptLayoutInput): Positions[] {
  return input.components.map((c, i) => {
    const candidates = searchSeeds(i, c.ids).map((seed) => arrangeConceptComponent(input, i, seed));
    // The best few go on to have their crossings taken out (untangle): it's
    // slower than the search, and the order can change once it's done.
    const order = (a: (typeof candidates)[number], b: (typeof candidates)[number]) =>
      better(a.score, b.score) ? -1 : better(b.score, a.score) ? 1 : 0;
    const finalists = candidates.sort(order).slice(0, UNTANGLE_FINALISTS);
    const best = finalists.map((f) => untangle(c.segments, f.pos, input.boxes, c.labels)).sort(order)[0];
    // Then concepts sitting on a line are moved off it — kept only if no crossing is added (Decision 47).
    const cleared = clearLines(c.segments, best.pos, input.boxes, c.labels);
    return better(scoreLayout(c.segments, cleared, input.boxes, c.labels), best.score) ? cleared : best.pos;
  });
}

/** How many of the search's best arrangements are untangled before one is chosen. */
const UNTANGLE_FINALISTS = 4;

/**
 * The components side by side for a viewport of this aspect (width ÷
 * height), with the unconnected concepts in a row of their own — big ones
 * keep their clearance there too.
 */
export function packConceptLayout(input: ConceptLayoutInput, components: Positions[], aspect: number): Positions {
  const { boxes } = input;
  const row: Positions = {};
  let x = 0;
  input.loneIds.forEach((id, i) => {
    if (i > 0) {
      const prev = boxes[input.loneIds[i - 1]], b = boxes[id];
      const circles = clearance(prev.radius, b.radius) - prev.radius - b.radius;
      x += Math.max(LONE_NODE_GAP, circles);
    }
    row[id] = { x: x - boxes[id].left, y: 0 };
    x += boxes[id].right - boxes[id].left;
  });
  // Between groups too: two big circles on facing edges keep their clearance.
  const biggest = Math.max(0, ...Object.values(boxes).map((b) => b.radius));
  const gap = Math.max(COMPONENT_GAP, clearance(biggest, biggest) - 2 * biggest);
  const full = components.map((pos, i) =>
    placeSatellites(pos, input.components[i]?.satellites ?? [], boxes, input.components[i]?.segments, input.components[i]?.labels),
  );
  return packComponents([...full, ...(input.loneIds.length ? [row] : [])], boxes, aspect, gap);
}
