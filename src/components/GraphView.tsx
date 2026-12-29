import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import cytoscape from 'cytoscape';
import type { ConceptGraph, GraphEdge, GraphNode, NodeType } from '../data/types';
import type { ConceptOverlay } from '../community/proposals';
import type { MapExit } from '../maps/exits';
import type { DraftShape } from '../community/draft';
import { assumedConceptIds, buildConceptIndex, EDGE_LABEL_FONT, edgeWeight, IMPORTANCE_MAX, labelSize, lonelyLine, relationFontAt, relationFontSize, revealZoomAt } from '../graph/concepts';
import type { ConceptIndex } from '../graph/concepts';
import { TYPE_COLORS } from '../graph/typeColors';
import { typeIconUri } from '../graph/typeIcons';
import { better, createRng, labelCovers, placeNew, removeOverlaps } from '../graph/layoutOptimize';
import type { NodeBox, Pos, Positions, Segment, SegmentLabel, SegmentLabels } from '../graph/layoutOptimize';
import {
  ARROW_SCALE,
  arrangeConceptComponent,
  CLUSTERED_LAYOUT,
  conceptLayoutInput,
  DEFAULT_MAP_FONT,
  EDGE_WIDTH,
  glyphMeasureFor,
  mapFontFamily,
  insideIcon,
  MIN_LABEL_PX,
  nodeLabelLayout,
  packConceptLayout,
  relationLabelBox,
  relationText,
  relationWrapEm,
  searchSeeds,
  wrappedLineCount,
  wrapWidths,
} from '../graph/conceptLayout';
import type { MapFont } from '../graph/conceptLayout';
import { NAME_BOLD_IMPORTANCE, nameCrosses, nameInside, namePx, NAME_READABLE_PX, placeNames, RELATION_MIN_PX } from '../graph/mapNames';
import type { MapName } from '../graph/mapNames';
import { PAPERS, useMapFontLoaded, useReading } from '../lib/useReading';
import type { Paper } from '../lib/useReading';
import shippedLayout from '../data/conceptLayout.json';
import { quickEvenLayout } from '../graph/evenLayout';
import { placeAround } from '../graph/satellites';
import { reducedMotion } from '../lib/motion';

const ICON_BOOST_PX = 14;
/** A highlighted line's width in model px (hover, path, proposal); EDGE_WIDTH otherwise. */
const EDGE_WIDTH_EMPH = 2.5;
/** Highlighted (hover, path, selection) and hovered-line names, as multiples of it. */
const EDGE_FONT_EMPH = 1.15;
const EDGE_FONT_HOVER = 1.35;
/** A circle wider than this share of the view has been zoomed past: it fades to an outline. */
const PAST_VIEW = 0.9;
/** Classes that keep a concept on screen at any zoom — what the user is looking at. */
// Proposals (.overlay) and the confirmed concepts they attach to stay visible
// while the proposed layer is on — a proposal must never look disconnected.
// So do the draft, what it connects to, and the concepts it points the proposer at.
const PINNED = [
  'chosen',
  'sel-assumed',
  'edge-sel-end',
  'goal-node',
  'sel-pre',
  'sel-post',
  'path-node',
  'overlay',
  'anchor-pinned',
  'draft',
  'draft-anchor',
  'draft-near',
  'draft-subject',
  'edit-proposed',
  'conflict-match',
  // Comment mode: what has open comments shows at any zoom, so its mark can be seen.
  'comment-pinned',
  // Picking for a personal map: the picks, the map's concepts and what would link a pick.
  'pick-on',
  'pick-in',
  'pick-link',
  // A type filter: the chosen kinds show at any zoom, even the small ones.
  'type-match',
];
/**
 * A type filter lifts what it keeps while it's on (Decision 72): each kept concept and
 * relation counts as this much more important (a thicker line, a larger relation name), and
 * a kept concept's name is drawn this much larger, growing zoomed out to stay readable,
 * up to FILTER_GROW_MAX times its own size.
 */
const FILTER_IMPORTANCE_BOOST = 2;
const FILTER_TEXT = 1.2;
const FILTER_READABLE_PX = 14;
/** Where a concept's name wraps when it's written beside its circle zoomed out, in screen px. */
const NAME_WRAP_PX = 130;
/** Still for this long, the map counts as at rest: names and lines take their size at the new zoom. */
const REST_MS = 150;
const FILTER_GROW_MAX = 4;
/** Neither layer of reviewed content: the proposals and the proposer's own draft. */
const NOT_CONFIRMED = '.overlay, .draft';
const NEAR_COUNT = 6;
/** How close (model px) a concept must be to the ghost to count as near it. */
const NEAR_RADIUS = 450;

export interface Picking {
  picked: Set<string>;
  inMap: Set<string>;
  unconnected: Set<string>;
  linkIds: Set<string>;
}

/** How far a stub to the atlas reaches past its concept's circle, in screen px. */
const EXIT_STUB = 44;

/**
 * Directions (radians, model space) for k stubs off a concept: each in turn takes the
 * widest gap from its relations on the map and the stubs before it, leaning away from
 * the map's middle so stubs point outwards.
 */
function stubAngles(n: cytoscape.NodeSingular, k: number, middle: { x: number; y: number }): number[] {
  const p = n.position();
  const taken = n
    .neighborhood('node')
    .filter((m) => m.visible())
    .map((m) => {
      const q = (m as cytoscape.NodeSingular).position();
      return Math.atan2(q.y - p.y, q.x - p.x);
    });
  const away = Math.atan2(p.y - middle.y, p.x - middle.x);
  const apart = (a: number, b: number) => {
    const d = Math.abs(a - b) % (2 * Math.PI);
    return Math.min(d, 2 * Math.PI - d);
  };
  const out: number[] = [];
  for (let i = 0; i < k; i++) {
    let best = away;
    let bestScore = -Infinity;
    for (let c = 0; c < 48; c++) {
      const a = (c / 48) * 2 * Math.PI - Math.PI;
      const near = [...taken, ...out];
      const gap = near.length ? Math.min(...near.map((b) => apart(a, b))) : Math.PI;
      const score = Math.min(gap, Math.PI / 2) + 0.35 * Math.cos(a - away);
      if (score > bestScore) [best, bestScore] = [a, score];
    }
    out.push(best);
  }
  return out;
}

export interface CommentMark {
  kind: 'node' | 'edge';
  id: string;
  /** Open threads on it */
  count: number;
  /** What it is, in words, for the button's name */
  label: string;
}

interface GraphViewProps {
  /**
   * The typed concept graph — circles sized by generality, 1-hop hover,
   * relation-labelled edges, map-style zoom level of detail.
   */
  concepts: ConceptGraph;
  selectedId: string | null;
  /** Nodes to emphasize (e.g. a goal's learning path); others dim. */
  highlightIds: Set<string> | null;
  /** Concepts marked as learned — shown with a ✓ label badge. */
  doneIds?: Set<string>;
  /** Bump `tick` to animate-center the viewport on `id` (e.g. after a search). */
  focus?: { id: string | null; tick: number };
  /**
   * Clicking a node sticks its direct connections (what leads into it, what
   * it leads to) until another node is clicked. When false, the
   * `highlightIds` set drives the dim (a goal's learning path).
   */
  directionalSelect?: boolean;
  /** Light theme swaps the ink/edge palette (canvas can't use CSS vars). */
  theme?: 'dark' | 'light';
  /** The golden-marked goal concept. */
  goalId?: string | null;
  /**
   * Animate-fit the viewport to these nodes whenever the set changes; going
   * back to null leaves the view where it is.
   */
  fitIds?: Set<string> | null;
  /** Screen px covered by overlay panels on each side, kept clear by `fitIds`. */
  fitInsets?: Insets;
  onSelect: (id: string | null) => void;
  /**
   * The canvas's accessible name. The canvas itself isn't keyboard-operable,
   * so name the keyboard route (search, a list view) here.
   */
  label?: string;
  /**
   * Proposed concepts and relations drawn on top of the confirmed graph
   * (concept variant). They're placed around their connections without
   * moving any confirmed node, and never enter the layout cache.
   */
  overlay?: ConceptOverlay | null;
  /** Which layers show. Hidden confirmed concepts that a proposal attaches to stay as faint context. */
  layers?: { confirmed: boolean; overlay: boolean };
  /** More buttons for the map's control bar (e.g. layer toggles). */
  extraControls?: ReactNode;
  /**
   * The proposals being drafted (concept variant): a ghost per new concept,
   * which the proposer can drag to see where it fits, edits previewed on the
   * confirmed concept, and their relations. Confirmed concepts never move for
   * them, and ghost positions are never reported as data.
   */
  draft?: DraftOverlay | null;
  /**
   * The confirmed concepts nearest a ghost, nearest first — after it's placed,
   * re-placed or dragged. `byHand`: the proposer has dragged it; `ghostId`:
   * which one (dragging a ghost makes its draft the active one).
   */
  onDraftNear?: (ids: string[], byHand: boolean, ghostId: string) => void;
  /** Bump to move the active ghost into the middle of the view. */
  draftRecall?: number;
  /**
   * Fun mode: concepts without a relation say so in a speech bubble (a button
   * that selects them), and proposals of the fluff type show.
   */
  fun?: boolean;
  /**
   * Fun mode's fluff concepts and their relations, drawn on top of `concepts`
   * like the proposals: placed around what they connect to, never moving a
   * confirmed concept, never in the layout cache.
   */
  fluff?: ConceptGraph | null;
  /**
   * Comment marks (personal maps, comment mode): a small numbered circle on each
   * concept and relation with open comment threads — a button that opens them.
   */
  marks?: CommentMark[];
  onMark?: (mark: CommentMark) => void;
  /**
   * Picking concepts for a personal map (Decision 58): the picks, what the map holds
   * already, the picks that would float alone there and what would link them, each
   * said in words in the concept's label as well as drawn.
   */
  picking?: Picking;
  /**
   * A personal map's relations that continue on the atlas (Decision 60): a short
   * dashed stub off the concept, away from its relations in the map, ending in a
   * button that opens the other concept on the atlas.
   */
  exits?: MapExit[];
  onExit?: (exit: MapExit) => void;
  /** Highlight concepts of these types: the rest fade (and every relation not between two of them); null: none */
  typeFilter?: Set<NodeType> | null;
  /** The relation whose card is open: drawn like a hovered one, its two concepts with it. */
  selectedEdgeId?: string | null;
  /** Clicking a line selects its relation (null: clicking off it). */
  onSelectEdge?: (id: string | null) => void;
  /** Which arrangement of the map shows (Decision 47); switching glides between them. */
  arrangement?: Arrangement;
}

export interface DraftOverlay {
  drafts: DraftShape[];
  /** The draft the editor shows: its ghost glows strongest and gets the suggestions */
  activeKey: string | null;
  /** Concepts offered as connections — marked "＋ Connect?" */
  nearIds: string[];
  /** Existing concepts with a name like the draft's — marked "≈ Similar name" */
  conflictIds: string[];
}

const ZOOM_STEP = 1.5;
/** How far out the map zooms, as a share of the whole-map view: smaller, never lost to a speck. */
const MIN_ZOOM_OF_OVERVIEW = 0.5;
/** Zoomed out past this share of the whole-map view, "Take me back!" offers the way home. */
const LOST_ZOOM_OF_OVERVIEW = 0.75;
/** How far (px) a press on a concept moves before it pans the map instead of tapping it. */
const PAN_SLOP = 8;
const NO_IDS: string[] = [];
const NO_SHAPES: DraftShape[] = [];
/** What an edit draft overrides on the confirmed concept while it's previewed. */
const SUBJECT_KEYS = ['title', 'label', 'badge', 'color', 'size', 'radius', 'importance', 'fontSize', 'fontSizeEmph', 'type', 'icon', 'assumes'];
const DRAFT_BADGE = 'Draft · not submitted';
/** The zoom the editor opens at, at least: mid-importance names are readable (15px × 0.75 ≥ 9px). */
const DRAFT_ZOOM = 0.75;

interface Insets {
  left: number;
  right: number;
  bottom: number;
}

const NO_INSETS: Insets = { left: 0, right: 0, bottom: 0 };
const FIT_PADDING = 48;
const FIT_MAX_ZOOM = 1.3;

const fitZoom = (bb: { w: number; h: number }, w: number, h: number) =>
  Math.min(FIT_MAX_ZOOM, w / Math.max(bb.w, 1), h / Math.max(bb.h, 1));

/**
 * Call before reading bounds. Cytoscape applies style changes lazily, and its
 * bounds code decides whether a label needs re-measuring before it applies
 * them — so the first read after a label, badge or font change measures the
 * old label and keeps that box, and the renderer then draws the name clipped
 * and stretched into it. Reading any style applies the pending changes first.
 */
function settleStyles(eles: cytoscape.Collection | cytoscape.NodeCollection) {
  eles.forEach((e) => {
    e.numericStyle('font-size');
  });
}

/**
 * A concept's box with its name at its own size and place, as offsets from its centre:
 * what counts when the view is fitted, also while the name is written larger zoomed out.
 */
function ownBox(n: cytoscape.NodeSingular): NodeBox {
  const radius = n.data('radius') as number;
  const font = n.data('fontSize') as number;
  const widths = wrapWidths(String(n.data('label')), font, n.data('labelWidth') as number, glyphMeasureFor(mapFont), true);
  const half = Math.max(radius, ...widths.map((w) => w / 2));
  const height = widths.length * font * 1.15;
  const bottom = n.hasClass('label-inside') ? Math.max(radius, (n.data('labelShift') as number) + height / 2) : radius + 4 + height;
  return { radius, left: -half, right: half, top: -radius, bottom };
}

/** The bounds of `eles`, names at their own size. */
function boundsOf(eles: cytoscape.CollectionReturnValue): { x1: number; y1: number; w: number; h: number } {
  const out = eles.filter('node.name-out');
  if (out.empty()) return eles.boundingBox();
  const boxes = out.toArray().map((e) => {
    const n = e as cytoscape.NodeSingular;
    const [p, b] = [n.position(), ownBox(n)];
    return { x1: p.x + b.left, x2: p.x + b.right, y1: p.y + b.top, y2: p.y + b.bottom };
  });
  const rest = eles.not(out);
  if (rest.nonempty()) boxes.push(rest.boundingBox());
  const [x1, y1] = [Math.min(...boxes.map((b) => b.x1)), Math.min(...boxes.map((b) => b.y1))];
  return { x1, y1, w: Math.max(...boxes.map((b) => b.x2)) - x1, h: Math.max(...boxes.map((b) => b.y2)) - y1 };
}

/** The zoom at which the whole graph fits — the level-of-detail reference. */
function overviewZoom(cy: cytoscape.Core, insets: Insets): number {
  const w = Math.max(cy.width() - insets.left - insets.right - 2 * FIT_PADDING, 1);
  const h = Math.max(cy.height() - insets.bottom - 2 * FIT_PADDING, 1);
  settleStyles(cy.elements());
  return fitZoom(boundsOf(cy.elements()), w, h);
}

/**
 * A relation's name plus what's proposed for it, in words — a removal by an
 * open proposal, or by the proposer's own draft. Restores the plain name when
 * neither applies any more.
 */
function refreshEdgeNotes(cy: cytoscape.Core) {
  cy.edges().forEach((e) => {
    const marked = e.hasClass('removal-proposed') || e.hasClass('removal-draft');
    if (!marked && e.data('relationBase') === undefined) return;
    if (e.data('relationBase') === undefined) e.data('relationBase', e.data('relation'));
    const notes = [
      e.hasClass('removal-proposed') ? '(removal proposed)' : '',
      e.hasClass('removal-draft') ? '(your draft removes this)' : '',
    ].filter(Boolean);
    e.data('relation', [e.data('relationBase'), ...notes].join('\n'));
  });
}

/** The model point in the middle of the canvas area the panels leave visible. */
function visibleCentre(cy: cytoscape.Core, insets: Insets): Pos {
  const pan = cy.pan();
  const zoom = cy.zoom();
  const x = insets.left + (cy.width() - insets.left - insets.right) / 2;
  const y = (cy.height() - insets.bottom) / 2;
  return { x: (x - pan.x) / zoom, y: (y - pan.y) / zoom };
}

/** Whether `eles` are fully on screen, clear of the panels. */
function inView(cy: cytoscape.Core, eles: cytoscape.CollectionReturnValue, insets: Insets): boolean {
  settleStyles(eles);
  const bb = eles.renderedBoundingBox({ includeLabels: true });
  return bb.x1 >= insets.left && bb.x2 <= cy.width() - insets.right && bb.y1 >= 0 && bb.y2 <= cy.height() - insets.bottom;
}

/** cy.fit() with asymmetric side insets, so the fit lands beside overlay panels. */
function fitBeside(
  cy: cytoscape.Core,
  eles: cytoscape.CollectionReturnValue,
  insets: Insets,
  animate = true,
) {
  // Too little room left between the panels: give up the left one first (the
  // card on the right is what the user just opened); on narrow screens the
  // panels cover the canvas anyway — fit the full width.
  if (insets.left + insets.right > cy.width() * 0.75) insets = { ...insets, left: 0 };
  if (insets.right > cy.width() * 0.75) insets = { ...insets, right: 0 };
  settleStyles(eles);
  const bb = boundsOf(eles);
  const w = cy.width() - insets.left - insets.right - 2 * FIT_PADDING;
  const h = cy.height() - insets.bottom - 2 * FIT_PADDING;
  if (w <= 0 || h <= 0 || eles.empty()) return;
  const zoom = fitZoom(bb, w, h);
  const pan = {
    x: insets.left + FIT_PADDING + (w - bb.w * zoom) / 2 - bb.x1 * zoom,
    y: FIT_PADDING + (h - bb.h * zoom) / 2 - bb.y1 * zoom,
  };
  cy.stop();
  if (!animate || reducedMotion()) cy.viewport({ zoom, pan });
  else cy.animate({ zoom, pan }, { duration: 700, easing: 'ease-in-out-cubic' });
}

/** How strongly circles are filled: lighter on paper, so a name reads on its fill without an outline (Decision 77). */
const LIGHT_FILL: Record<string, number> = { 0.55: 0.35, 0.6: 0.4, 0.7: 0.42, 0.85: 0.5 };

const styleFor = (light: boolean, font: MapFont, paper: Paper) => {
  const fill = (opacity: number) => (light ? (LIGHT_FILL[opacity] ?? opacity) : opacity);
  const family = mapFontFamily(font);
  const ink = light ? '#1c2333' : '#eef2fb';
  const surface = light ? PAPERS.find((p) => p.key === paper)!.page : '#070b14';
  // Relation names: full-contrast ink, told apart from the bold concept names by
  // their weight and background plate rather than by a dimmer grey.
  const relationInk = light ? '#2f3a52' : '#e3e9f6';
  const fadeDuration = reducedMotion() ? '0s' : '0.3s';
  // A line's opacity follows the more important of its two concepts
  // (data(strength), 0–1); arrowheads share it.
  const edge = light ? 'rgb(70, 90, 135)' : 'rgb(160, 180, 224)';
  const edgeArrow = light ? 'rgb(60, 78, 120)' : 'rgb(178, 196, 236)';
  const edgeOpacity = light ? 'mapData(strength, 0, 1, 0.42, 0.75)' : 'mapData(strength, 0, 1, 0.3, 0.65)';
  // An educational resource's lines: about half as strong, so the academic content leads.
  const quietEdgeOpacity = light ? 'mapData(strength, 0, 1, 0.2, 0.38)' : 'mapData(strength, 0, 1, 0.14, 0.32)';
  const onpath = light ? 'rgba(47, 111, 196, 0.85)' : 'rgba(143, 183, 255, 0.85)';
  const onpathArrow = light ? 'rgba(47, 111, 196, 0.9)' : 'rgba(143, 183, 255, 0.9)';
  const silver = light ? '#7d8db0' : '#cdd6e8';
  const silverEdge = light ? 'rgba(100, 115, 145, 0.85)' : 'rgba(205, 214, 232, 0.85)';
  const silverArrow = light ? 'rgba(100, 115, 145, 0.9)' : 'rgba(205, 214, 232, 0.9)';
  const gold = light ? '#b0821e' : '#e6b566';
  const goldEdge = light ? 'rgba(176, 130, 30, 0.85)' : 'rgba(230, 181, 102, 0.85)';
  const goldArrow = light ? 'rgba(176, 130, 30, 0.9)' : 'rgba(230, 181, 102, 0.9)';
  // The draft: the app's accent (focus-ring) colour, which no node type uses.
  const accent = light ? '#2f6fc4' : '#8fb7ff';
  return [
  {
    selector: 'node',
    style: {
      'background-color': 'data(color)',
      'background-opacity': 0.16,
      'border-width': 1.5,
      'border-color': 'data(color)',
      'border-opacity': 0.85,
      label: 'data(label)',
      color: ink,
      'font-family': family,
      'text-valign': 'center',
      'text-halign': 'center',
      'text-wrap': 'wrap',
      // Tween highlight/dim changes instead of snapping — the "flowing" feel.
      'transition-property': 'opacity, background-opacity, border-width, border-color',
      'transition-duration': '0.3s',
      'transition-timing-function': 'ease-in-out',
    },
  },
  {
    selector: 'node.concept-node',
    style: {
      shape: 'ellipse',
      width: 'data(size)',
      height: 'data(size)',
      padding: '0px',
      'background-opacity': fill(0.55),
      'text-valign': 'bottom',
      'text-margin-y': 4,
      'text-max-width': 'data(labelWidth)',
      // More important concepts get bigger names, like a map's city labels;
      // names too small to read on screen are dropped.
      'font-size': 'data(fontSize)',
      'font-weight': 'bold',
      'min-zoomed-font-size': MIN_LABEL_PX,
      // Names are outlined in the page colour instead of sitting on a plate:
      // readable over lines, fills and other names, without boxing them in.
      'text-outline-color': surface,
      'text-outline-width': 2.4,
      'text-outline-opacity': 1,
      // Every glow (hover, selection, edge ends) follows the circle.
      'underlay-shape': 'ellipse',
      'transition-property': 'opacity, text-opacity, background-opacity, border-width, border-color',
      'transition-duration': fadeDuration,
    },
  },
  {
    selector: 'node.concept-node[icon]',
    style: {
      'background-image': 'data(icon)',
      'background-width': '76%',
      'background-height': '76%',
      'background-image-opacity': 0.95,
    },
  },
  { selector: `node.concept-node[importance < ${NAME_BOLD_IMPORTANCE}]`, style: { 'font-weight': 'normal' } },
  // A big concept: its name inside the circle, outlined a little heavier to
  // stay readable over the fill, the glyph above it.
  {
    selector: 'node.concept-node.label-inside',
    style: {
      'text-valign': 'center',
      'text-margin-y': 'data(labelShift)',
      'text-outline-width': light ? 0 : 3,
      'background-position-y': 'data(iconTop)',
      'background-width': 'data(iconSize)',
      'background-height': 'data(iconSize)',
    },
  },
  // Zoomed out, the circle is only a few px across — let the glyph fill more of it.
  {
    selector: 'node.concept-node[icon].icon-boost',
    style: { 'background-width': '86%', 'background-height': '86%', 'background-position-y': '50%' },
  },
  // Proposed layer — status by outline pattern and the badge line in the
  // label, never by fill: the fill still says the concept's type. Defined
  // before the selection/hover states, which only change width and colour,
  // so the pattern survives them.
  {
    selector: 'node.overlay',
    style: {
      'border-style': 'dashed',
      // room for the badge line ("Proposed · ✓2 ✗0 ?1") at the selected font size
      'text-max-width': 'data(labelWidthWide)',
      'border-width': 3,
      'border-color': ink,
      'border-opacity': 1,
      'background-opacity': 0.3,
    },
  },
  { selector: 'node.overlay.status-changes', style: { 'border-style': 'double', 'border-width': 6 } },
  {
    selector: 'edge.overlay',
    style: {
      'line-style': 'dashed',
      'line-dash-pattern': [8, 5],
      width: 'data(widthEmph)',
      'line-color': ink,
      'target-arrow-color': ink,
      'line-opacity': 0.75,
    },
  },
  { selector: 'edge.overlay.status-changes', style: { 'line-style': 'dotted' } },
  // The proposer's draft: dashed outline with a steady glow (it never pulses —
  // nothing here animates on its own), and the badge "Draft · not submitted".
  {
    selector: 'node.draft',
    style: {
      'border-style': 'dashed',
      'border-width': 3,
      'border-color': accent,
      'border-opacity': 1,
      'background-opacity': 0.3,
      'text-max-width': 'data(labelWidthWide)',
      'underlay-color': accent,
      'underlay-opacity': 0.22,
      'underlay-padding': 10,
      'underlay-shape': 'ellipse',
    },
  },
  {
    selector: 'edge.draft',
    style: {
      'line-style': 'dashed',
      'line-dash-pattern': [6, 4],
      width: 'data(widthEmph)',
      'line-color': accent,
      'target-arrow-color': accent,
      'line-opacity': 0.95,
    },
  },
  // The draft the editor shows glows strongest; the others stay dashed but quieter.
  { selector: 'node.draft.draft-active', style: { 'border-width': 4, 'underlay-opacity': 0.38, 'underlay-padding': 12 } },
  { selector: 'edge.draft.draft-idle', style: { 'line-opacity': 0.55, width: 'data(width)' } },
  // An edit draft previews on the confirmed concept itself ("✎ Editing · draft").
  {
    selector: 'node.draft-subject',
    style: {
      'border-style': 'dashed',
      'border-width': 4,
      'border-color': accent,
      'border-opacity': 1,
      'underlay-color': accent,
      'underlay-opacity': 0.3,
      'underlay-padding': 10,
      'underlay-shape': 'ellipse',
      'text-max-width': 'data(labelWidthWide)',
    },
  },
  // Removals: dotted, with the reason in words on the line ("(removal proposed)").
  {
    selector: 'edge.removal-draft',
    style: { 'line-style': 'dotted', 'line-color': accent, 'target-arrow-color': accent, 'line-opacity': 1, width: 'data(widthEmph)' },
  },
  // Someone else's open edit: the confirmed concept gets a dashed ink outline
  // and "✎ Edit proposed · ✓…" in its label.
  {
    selector: 'node.edit-proposed',
    style: { 'border-style': 'dashed', 'border-width': 3, 'border-color': ink, 'border-opacity': 1, 'text-max-width': 'data(labelWidthWide)' },
  },
  { selector: 'edge.removal-proposed', style: { 'line-style': 'dotted', 'line-color': ink, 'line-opacity': 0.75 } },
  // Offered as a connection ("＋ Connect?" in the label) / named like the draft ("≈ Similar name").
  {
    selector: 'node.draft-near',
    style: {
      'underlay-color': accent,
      'underlay-opacity': 0.16,
      'underlay-padding': 7,
      'underlay-shape': 'ellipse',
      'text-max-width': 'data(labelWidthWide)',
    },
  },
  // Picking for a personal map: a pick gets a thick outline (dashed while it would float
  // alone), the map's concepts a thin one, and what would link a pick a soft glow.
  {
    selector: 'node.pick-on',
    style: {
      'text-max-width': 'data(labelWidthWide)',
      'border-width': 4,
      'border-color': accent,
      'border-opacity': 1,
      'underlay-color': accent,
      'underlay-opacity': 0.24,
      'underlay-padding': 8,
      'underlay-shape': 'ellipse',
      'font-weight': 'bold',
    },
  },
  { selector: 'node.pick-alone', style: { 'border-style': 'dashed' } },
  // The map's concepts: a soft halo, wide and faint, around a thin outline.
  {
    selector: 'node.pick-in',
    style: {
      'text-max-width': 'data(labelWidthWide)',
      'border-width': 2,
      'border-color': ink,
      'border-opacity': 0.85,
      'outline-width': 5,
      'outline-color': ink,
      'outline-opacity': 0.28,
      'outline-offset': 2,
      'underlay-color': ink,
      'underlay-opacity': 0.14,
      'underlay-padding': 16,
      'underlay-shape': 'ellipse',
    },
  },
  {
    selector: 'node.pick-link',
    style: {
      'text-max-width': 'data(labelWidthWide)',
      'underlay-color': gold,
      'underlay-opacity': 0.22,
      'underlay-padding': 7,
      'underlay-shape': 'ellipse',
    },
  },
  {
    selector: 'node.conflict-match',
    style: {
      'text-max-width': 'data(labelWidthWide)',
      'border-width': 4,
      'border-color': gold,
      'border-opacity': 1,
      'underlay-color': gold,
      'underlay-opacity': 0.2,
      'underlay-padding': 8,
      'underlay-shape': 'ellipse',
    },
  },
  {
    selector: 'node.chosen',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'border-width': 3,
      'background-opacity': 0.35,
      'font-weight': 'bold',
      'underlay-color': 'data(color)',
      'underlay-opacity': 0.18,
      'underlay-padding': 8,
    },
  },
  {
    selector: 'node.goal-node',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'border-width': 3.5,
      'border-color': gold,
      'background-opacity': 0.4,
      'underlay-color': gold,
      'underlay-opacity': 0.25,
      'underlay-padding': 10,
      'font-weight': 'bold',
      'z-index': 5,
    },
  },
  { selector: 'node.dimmed', style: { opacity: 0.16 } },
  { selector: 'node.done', style: { 'background-opacity': 0.06, 'border-style': 'dashed' } },
  {
    selector: 'edge',
    style: {
      'curve-style': 'bezier',
      width: 'data(width)',
      'line-color': edge,
      'line-opacity': edgeOpacity,
      'target-arrow-shape': 'triangle',
      'target-arrow-color': edgeArrow,
      'arrow-scale': ARROW_SCALE,
      'transition-property': 'opacity, width, line-color, target-arrow-color',
      'transition-duration': '0.3s',
      'transition-timing-function': 'ease-in-out',
    },
  },
  {
    selector: 'edge.concept-edge',
    style: {
      label: 'data(relation)',
      color: relationInk,
      'font-size': 'data(fontSize)',
      // Cytoscape drops a label whose on-screen size falls below this, so
      // relation names vanish when zoomed out instead of piling up.
      'min-zoomed-font-size': MIN_LABEL_PX,
      'font-family': family,
      'text-rotation': 'autorotate',
      'text-wrap': 'wrap',
      'text-max-width': 'data(labelMax)',
      'text-background-color': surface,
      'text-background-opacity': light ? 1 : 0.9,
      'text-background-padding': 2,
      'transition-duration': fadeDuration,
    },
  },
  { selector: 'edge.concept-edge.quiet-edge', style: { 'line-opacity': quietEdgeOpacity } },
  {
    selector: 'edge.onpath',
    style: {
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': onpath,
      'target-arrow-color': onpathArrow,
    },
  },
  { selector: 'edge.dimmed', style: { opacity: 0.08 } },
  // A name a circle still covers (the layout couldn't clear it) stays hidden
  // until its relation is highlighted — the states below bring it back.
  { selector: 'edge.label-covered, edge.name-small', style: { 'text-opacity': 0 } },
  // Zoomed out, a name with no room beside more important ones (graph/mapNames.ts).
  { selector: 'node.name-hidden', style: { 'text-opacity': 0 } },
  // Persistent selection tree (a click) — same silver/gold coding as hover,
  // but sticky. Defined before hover so a live hover still wins on top.
  { selector: 'node.sel-soft', style: { opacity: 0.4 } },
  { selector: 'edge.sel-soft', style: { opacity: 0.14 } },
  // A type filter (Decision 63): the chosen kinds keep full strength, unmarked, and
  // so do the lines between two of them (even quiet ones); everything else fades.
  { selector: 'node.type-faded', style: { opacity: 0.18 } },
  { selector: 'edge.type-faded', style: { opacity: 0.08 } },
  { selector: 'edge.type-link', style: { 'line-opacity': 1 } },
  {
    selector: 'node.sel-pre',
    style: { 'border-width': 2.5, 'border-color': silver, 'background-opacity': 0.3 },
  },
  {
    selector: 'edge.sel-pre',
    style: {
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': silverEdge,
      'target-arrow-color': silverArrow,
    },
  },
  {
    selector: 'node.sel-post',
    style: { 'border-width': 2.5, 'border-color': gold, 'background-opacity': 0.3 },
  },
  {
    selector: 'edge.sel-post',
    style: {
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': goldEdge,
      'target-arrow-color': goldArrow,
    },
  },
  // A clicked concept is a sub-view: the rest fades (a fifth less than a goal
  // path's dim, so the map behind stays visible), and its neighbours stay
  // readable even where the zoom fade hid them.
  { selector: 'node.concept-node.sel-soft', style: { opacity: 0.33 } },
  { selector: 'edge.concept-edge.sel-soft', style: { opacity: 0.26 } },
  {
    selector: 'node.concept-node.sel-pre, node.concept-node.sel-post',
    style: { opacity: 1, 'text-opacity': 1, 'background-opacity': fill(0.7) },
  },
  // What the selected concept assumes (and what assumes it): no line, so a dotted outline.
  {
    selector: 'node.concept-node.sel-assumed',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'background-opacity': fill(0.6),
      'border-style': 'dotted',
      'border-width': 3,
      'border-color': silver,
      'border-opacity': 1,
    },
  },
  {
    selector: 'edge.concept-edge.sel-pre, edge.concept-edge.sel-post',
    style: {
      'text-opacity': 1,
      opacity: 1,
      color: ink,
      'font-size': 'data(fontSizeEmph)',
      'text-max-width': 'data(labelMaxEmph)',
      'font-weight': 'bold',
      'text-background-opacity': 1,
      'z-index': 15,
    },
  },
  // Hover states — defined last so they win over dimmed/onpath/sel while active.
  // Others recede but stay clearly visible. Direction is color-coded:
  // silver = prerequisites (what it stands on), gold = what it unlocks.
  { selector: 'node.hover-soft', style: { opacity: 0.45 } },
  { selector: 'edge.hover-soft', style: { opacity: 0.18 } },
  // Zoom level of detail — after every dim so a hidden concept stays hidden,
  // before the hover highlights so hovering a concept still pops out its
  // hidden neighbours. Pinned concepts never get the class (see PINNED).
  {
    selector: 'node.zoom-hidden',
    style: { opacity: 0, 'text-opacity': 0, events: 'no', 'transition-duration': fadeDuration },
  },
  { selector: 'edge.zoom-hidden', style: { opacity: 0, events: 'no', 'transition-duration': fadeDuration } },
  // Zoomed past a big concept: only a faint outline is left, and it no longer
  // catches clicks meant for the concepts around it.
  {
    selector: 'node.zoom-past',
    style: {
      'background-opacity': 0.05,
      // Faint, but still there: the type's glyph doesn't vanish as you zoom past it.
      'background-image-opacity': 0.22,
      'border-opacity': 0.3,
      'text-opacity': 0,
      events: 'no',
      'transition-duration': fadeDuration,
    },
  },
  // Layer toggles: a hidden layer is gone; confirmed concepts a proposal
  // attaches to stay as faint context.
  { selector: 'node.layer-context', style: { opacity: 0.35 } },
  { selector: '.layer-hidden', style: { display: 'none' } },
  {
    selector: 'node.hover-pre',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'border-width': 2.5,
      'border-color': silver,
      'background-opacity': 0.3,
    },
  },
  {
    selector: 'edge.hover-pre',
    style: {
      opacity: 1,
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': silverEdge,
      'target-arrow-color': silverArrow,
    },
  },
  {
    selector: 'node.hover-post',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'border-width': 2.5,
      'border-color': gold,
      'background-opacity': 0.3,
    },
  },
  {
    selector: 'edge.hover-post',
    style: {
      opacity: 1,
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': goldEdge,
      'target-arrow-color': goldArrow,
    },
  },
  {
    selector: 'node.hovered',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'border-width': 3,
      'background-opacity': 0.4,
      'font-weight': 'bold',
      'z-index': 10,
      'underlay-color': 'data(color)',
      'underlay-opacity': 0.22,
      'underlay-padding': 10,
    },
  },
  {
    selector: 'edge.concept-edge.onpath, edge.concept-edge.hover-pre, edge.concept-edge.hover-post',
    style: {
      'text-opacity': 1,
      color: ink,
      'font-size': 'data(fontSizeEmph)',
      'text-max-width': 'data(labelMaxEmph)',
      'font-weight': 'bold',
      'text-background-opacity': 1,
      'z-index': 15,
    },
  },
  // Hovering a line: its relation name grows and the two concepts it joins
  // pop out, their names in bold with a heavier outline.
  {
    selector: 'edge.concept-edge.edge-hovered, edge.concept-edge.edge-selected',
    style: {
      'text-opacity': 1,
      opacity: 1,
      width: 'data(widthEmph)',
      'line-opacity': 1,
      'line-color': onpath,
      'target-arrow-color': onpathArrow,
      color: ink,
      'font-size': 'data(fontSizeHover)',
      'text-max-width': 'data(labelMaxHover)',
      'font-weight': 'bold',
      'text-background-opacity': 1,
      'text-background-padding': 3,
      'z-index': 20,
    },
  },
  // Circles are sized by generality — keep the grow small and the fill
  // strong, or small circles vanish on hover.
  { selector: 'node.concept-node.hovered', style: { padding: '3px', 'font-size': 'data(fontSizeEmph)' } },
  {
    selector: 'node.concept-node.chosen, node.concept-node.hovered',
    style: { 'background-opacity': fill(0.85) },
  },
  {
    selector: 'node.concept-node.edge-end, node.concept-node.edge-sel-end',
    style: {
      opacity: 1,
      'text-opacity': 1,
      'background-opacity': fill(0.85),
      'border-width': 3,
      color: ink,
      'font-size': 'data(fontSizeEmph)',
      'font-weight': 'bold',
      'text-margin-y': 6,
      'text-outline-width': 3.6,
      'underlay-color': 'data(color)',
      'underlay-opacity': 0.22,
      'underlay-padding': 8,
      'z-index': 20,
    },
  },
  // A name written inside its circle stays where it is, under the glyph.
  {
    selector: 'node.concept-node.label-inside.edge-end, node.concept-node.label-inside.edge-sel-end',
    style: { 'text-margin-y': 'data(labelShift)', 'text-outline-width': light ? 0 : 3.6 },
  },
  // Zoomed out, a name too small at its own size is written beside its circle at a
  // readable one, whatever else is on it (placed in applyFade).
  {
    selector: 'node.concept-node.name-out',
    style: {
      'text-valign': 'bottom',
      'text-margin-y': 'data(nameGap)',
      'font-size': 'data(nameFont)',
      'text-max-width': 'data(nameWidth)',
      'text-outline-width': 'data(nameOutline)',
    },
  },
  { selector: 'node.concept-node.name-out.name-above', style: { 'text-valign': 'top', 'text-margin-y': 'data(nameGapUp)' } },
  {
    selector: 'node.concept-node.name-out.name-right',
    style: { 'text-valign': 'center', 'text-halign': 'right', 'text-margin-y': 0, 'text-margin-x': 'data(nameGap)' },
  },
  {
    selector: 'node.concept-node.name-out.name-left',
    style: { 'text-valign': 'center', 'text-halign': 'left', 'text-margin-y': 0, 'text-margin-x': 'data(nameGapUp)' },
  },
  {
    selector: 'node.concept-node[icon].name-out',
    style: { 'background-width': '76%', 'background-height': '76%', 'background-position-y': '50%' },
  },
  // Inside a big circle where it fits, under a glyph that makes room for it.
  {
    selector: 'node.concept-node.name-out.name-inside',
    style: {
      'text-valign': 'center',
      'text-margin-y': 'data(nameShift)',
      'text-outline-width': light ? 0 : 'data(nameOutline)',
      'background-width': 'data(nameIconSize)',
      'background-height': 'data(nameIconSize)',
      'background-position-y': 'data(nameIconTop)',
    },
  },
  // Kept by a type filter: a larger name, whatever else is on it (set in applyFade).
  {
    selector: 'node.concept-node.type-match[fontSizeFilter]',
    style: { 'font-size': 'data(fontSizeFilter)', 'text-max-width': 'data(labelWidthFilter)' },
  },
] as unknown as cytoscape.StylesheetJson;
};

// Concept layout: worked out once at build time (scripts/build-layout.mjs
// runs src/graph/conceptLayout.ts) and shipped in src/data/conceptLayout.json;
// here its groups are only packed side by side for this viewport. Should the
// shipped layout not match the graph (content edited without a rebuild), the
// same search runs here instead: a quick first arrangement shows at once, then
// one seeded arrangement per tick in the background, and the map glides to
// the best one.
// (Typed by hand: the generated JSON's inferred type changes with every graph.)
const SHIPPED = shippedLayout as unknown as { key: string; components: Positions[]; even?: Partial<Record<MapFont, Positions[]>> };
const layoutCache = new Map<string, Positions[]>();

/**
 * The font the map is drawn in (Decision 69), set by GraphView before it builds
 * the map: the layout, the names' wrapping and the covered-name checks all
 * measure in it.
 */
let mapFont: MapFont = DEFAULT_MAP_FONT;

/** The glyph table can run a hair narrower than the browser draws: wrap a little wider than measured. */
const WRAP_SLACK = 1.04;
/** Emphasised names are bold, a little wider again. */
const BOLD_WIDTH = 1.08;
/** Where a relation's name wraps at a size, plain, emphasised and hovered (each drawn larger). */
const labelMaxes = (wrapEm: number, font: number) => ({
  labelMax: Math.ceil(wrapEm * font * WRAP_SLACK),
  labelMaxEmph: Math.ceil(wrapEm * font * EDGE_FONT_EMPH * WRAP_SLACK * BOLD_WIDTH),
  labelMaxHover: Math.ceil(wrapEm * font * EDGE_FONT_HOVER * WRAP_SLACK * BOLD_WIDTH),
});
const evenCache = new Map<string, Positions[]>();

/**
 * The map's two arrangements (Decision 47): `clustered` — specific concepts
 * gather around the general one they hang off; `even` — no gravity, every
 * concept a comfortable distance from the rest, no concept on a line.
 */
export type Arrangement = 'clustered' | 'even';

/** The Even arrangement, packed for this viewport: shipped, cached, or worked out quickly here. */
function evenPositions(cy: cytoscape.Core, graph: ConceptGraph): Positions {
  const input = conceptLayoutInput(graph, mapFont);
  const aspect = cy.width() / Math.max(cy.height(), 1) || 1.6;
  const cacheKey = `${mapFont}|${input.key}`;
  let components = SHIPPED.key === input.key ? SHIPPED.even?.[mapFont] : evenCache.get(cacheKey);
  if (!components) {
    components = quickEvenLayout(input);
    evenCache.set(cacheKey, components);
  }
  return packConceptLayout(input, components, aspect);
}

/** The clustered arrangement as it stands now: shipped, the best searched so far, or a first quick one. */
function clusteredPositions(cy: cytoscape.Core, graph: ConceptGraph): Positions {
  const input = conceptLayoutInput(graph, mapFont);
  const aspect = cy.width() / Math.max(cy.height(), 1) || 1.6;
  const ready =
    (SHIPPED.key === input.key ? SHIPPED.components : layoutCache.get(input.key)) ??
    input.components.map((c, i) => arrangeConceptComponent(input, i, searchSeeds(i, c.ids)[0]).pos);
  return packConceptLayout(input, ready, aspect);
}

/**
 * Cytoscape draws elements from bitmaps cached at fixed zoom steps, and while
 * you zoom it shows the nearest coarser one and sharpens it frames later —
 * names and glyphs look fuzzy, and a glyph cached before its image loaded
 * stays missing. So at rest everything is drawn directly, always sharp; while
 * the map moves the bitmaps are used, as drawing every name afresh each frame
 * is too slow on a weaker computer (Decision 78). These are Cytoscape
 * internals, so each is only touched when it's there.
 */
function sharpAtRest(cy: cytoscape.Core, moving: () => boolean) {
  type Cache = { getElement?: unknown; getLayers?: unknown };
  const data = (cy as unknown as { renderer?: () => { data?: Record<string, Cache | undefined> } }).renderer?.()?.data;
  if (!data) return;
  for (const key of ['eleTxrCache', 'lblTxrCache', 'slbTxrCache', 'tlbTxrCache']) {
    const cache = data[key];
    const cached = cache?.getElement;
    if (typeof cached === 'function') cache!.getElement = (...args: unknown[]) => (moving() ? cached.apply(cache, args) : null);
  }
  // Whole layers of them cost more to build when a zoom starts than they save.
  if (typeof data.lyrTxrCache?.getLayers === 'function') data.lyrTxrCache.getLayers = () => null;
}

/**
 * Concepts the reader dragged ("Move concepts"), per arrangement: offsets
 * from where the layout puts them, so they survive a window resize (the
 * layout is packed for the viewport). Kept for this browser tab only
 * (sessionStorage) — never data, never shared.
 */
const movesKey = (arrangement: Arrangement) => `physics-atlas-moved-${arrangement}`;

function readMoves(arrangement: Arrangement): Positions {
  try {
    const raw = sessionStorage.getItem(movesKey(arrangement));
    return raw ? (JSON.parse(raw) as Positions) : {};
  } catch {
    return {};
  }
}

function writeMoves(arrangement: Arrangement, moves: Positions) {
  try {
    if (Object.keys(moves).length) sessionStorage.setItem(movesKey(arrangement), JSON.stringify(moves));
    else sessionStorage.removeItem(movesKey(arrangement));
  } catch {
    // private mode / quota — the moves just last until the page reloads
  }
}

/** Layout positions with the reader's moves for that arrangement added. */
function withMoves(positions: Positions, arrangement: Arrangement): Positions {
  const moves = readMoves(arrangement);
  const out = { ...positions };
  for (const [id, d] of Object.entries(moves)) {
    const p = out[id];
    if (p) out[id] = { x: p.x + d.x, y: p.y + d.y };
  }
  return out;
}

/** The arrangement's own positions, without the reader's moves. */
function layoutPositions(cy: cytoscape.Core, graph: ConceptGraph, arrangement: Arrangement): Positions {
  return arrangement === 'even' ? evenPositions(cy, graph) : clusteredPositions(cy, graph);
}

/** The concepts a reader may drag: confirmed ones (not fun-mode extras, proposals or the draft). */
function movableNodes(cy: cytoscape.Core, graph: ConceptGraph) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  return cy.nodes('.concept-node').filter((n) => ids.has(n.id()) && !n.hasClass('draft'));
}

function setPositions(cy: cytoscape.Core, positions: Positions) {
  cy.batch(() => {
    cy.nodes().forEach((n) => {
      const p = positions[n.id()];
      if (p) n.position(p);
    });
  });
}

/**
 * Lays the concept graph out and returns a cancel function for the
 * background search (no-op when the layout was shipped or cached).
 */
function layoutConcepts(
  cy: cytoscape.Core,
  graph: ConceptGraph,
  onImproved: (positions: Positions) => void,
  arrangement: Arrangement = 'clustered',
): () => void {
  if (arrangement === 'even') {
    setPositions(cy, withMoves(evenPositions(cy, graph), 'even'));
    return () => {};
  }
  const input = conceptLayoutInput(graph, mapFont);
  const aspect = cy.width() / Math.max(cy.height(), 1) || 1.6;
  const pack = (components: Positions[]) => withMoves(packConceptLayout(input, components, aspect), 'clustered');
  const ready = SHIPPED.key === input.key ? SHIPPED.components : layoutCache.get(input.key);
  if (ready) {
    setPositions(cy, pack(ready));
    return () => {};
  }

  const best = input.components.map((c, i) => arrangeConceptComponent(input, i, searchSeeds(i, c.ids)[0]));
  setPositions(cy, pack(best.map((b) => b.pos)));
  const jobs = input.components.flatMap((c, i) => searchSeeds(i, c.ids).slice(1).map((seed) => ({ comp: i, seed })));
  let improved = false;
  let timer = 0;
  const step = () => {
    if (cy.destroyed()) return;
    const job = jobs.shift();
    if (job === undefined) {
      const final = best.map((b) => b.pos);
      layoutCache.set(input.key, final);
      if (improved) onImproved(pack(final));
      return;
    }
    const candidate = arrangeConceptComponent(input, job.comp, job.seed);
    if (better(candidate.score, best[job.comp].score)) {
      best[job.comp] = candidate;
      improved = true;
    }
    timer = window.setTimeout(step, 0);
  };
  timer = window.setTimeout(step, 300);
  return () => window.clearTimeout(timer);
}

/** A node's label: goal/learned markers, its name, and a status badge on a second line. */
function nodeLabel(title: string, { goal = false, done = false, badge }: { goal?: boolean; done?: boolean; badge?: string }) {
  return `${goal ? '★ ' : ''}${done ? '✓ ' : ''}${title}${badge ? `\n${badge}` : ''}`;
}

function conceptNodeElement(n: GraphNode, degree: number, iconColor: string, classes = '', badge?: string) {
  const { radius, importance, inside, fontSize, labelWidth, labelWidthWide, labelShift } = nodeLabelLayout(n, degree);
  const label = nodeLabel(n.label, { badge });
  const fontSizeEmph = Math.max(fontSize, 15);
  const icon = inside
    ? insideIcon(radius, labelShift, wrappedLineCount(label, fontSizeEmph, labelWidth, glyphMeasureFor(mapFont), true), fontSizeEmph)
    : undefined;
  return {
    data: {
      id: n.id,
      title: n.label,
      badge,
      label,
      color: TYPE_COLORS[n.type],
      size: 2 * radius,
      radius,
      importance,
      fontSize,
      // Hover emphasis grows a small name but never shrinks a big one.
      fontSizeEmph,
      labelWidth,
      ...icon,
      labelWidthWide,
      labelShift,
      type: n.type,
      icon: typeIconUri(n.type, iconColor) ?? undefined,
      // The concepts its assumptions point to (for the highlight and layout ties).
      assumes: assumedConceptIds(n),
    },
    classes: `concept-node${inside ? ' label-inside' : ''} ${classes}`.trim(),
    // Only the draft can be dragged; everything else is placed by the layout.
    grabbable: false,
  };
}

function conceptEdgeElement(e: GraphEdge, classes = '', status?: string) {
  const wrapEm = relationWrapEm(relationText(e, status), glyphMeasureFor(mapFont));
  return {
    // width and strength are recomputed with the zoom (applyFade); these hold until then.
    data: {
      id: e.id,
      source: e.source,
      target: e.target,
      relation: relationText(e, status),
      width: EDGE_WIDTH,
      widthEmph: EDGE_WIDTH_EMPH,
      strength: 0,
      fontSize: EDGE_LABEL_FONT,
      fontSizeEmph: EDGE_LABEL_FONT * EDGE_FONT_EMPH,
      fontSizeHover: EDGE_LABEL_FONT * EDGE_FONT_HOVER,
      // Where its name wraps, in em of its font (Decision 69); labelMax follows the size (applyFade).
      wrapEm,
      ...labelMaxes(wrapEm, EDGE_LABEL_FONT),
    },
    classes: `concept-edge ${classes}`.trim(),
  };
}

function conceptElements(
  graph: ConceptGraph,
  index: ConceptIndex,
  iconColor: string,
): cytoscape.ElementDefinition[] {
  // Learning goals' and educational resources' lines recede: they point to
  // aims and material, not the physics itself (Decisions 61, 62).
  const quiet = new Set(graph.nodes.filter((n) => n.type === 'resource' || n.type === 'learning_goal').map((n) => n.id));
  return [
    ...graph.nodes.map((n) => conceptNodeElement(n, index.degree.get(n.id) ?? 0, iconColor)),
    ...graph.edges.map((e) => conceptEdgeElement(e, quiet.has(e.source) || quiet.has(e.target) ? 'quiet-edge' : '')),
  ];
}

/** Proposed concepts and relations, drawn on top of the confirmed graph (`.overlay`). */
function overlayElements(overlay: ConceptOverlay, iconColor: string): cytoscape.ElementDefinition[] {
  const degree = new Map<string, number>();
  for (const { edge } of overlay.edges)
    for (const end of [edge.source, edge.target]) degree.set(end, (degree.get(end) ?? 0) + 1);
  return [
    ...overlay.nodes.map(({ node, status, badge, proposalId }) => {
      const el = conceptNodeElement(node, degree.get(node.id) ?? 0, iconColor, `overlay status-${status}`, badge);
      return { ...el, data: { ...el.data, proposalId } };
    }),
    ...overlay.edges.map(({ edge, status, proposalId }) => {
      const el = conceptEdgeElement(edge, `overlay status-${status}`, status === 'changes' ? 'changes' : 'proposed');
      return { ...el, data: { ...el.data, proposalId } };
    }),
  ];
}

/**
 * A relation's name as it's drawn here (relationLabelBox, in the map font's
 * glyph table, the font the map is drawn in) — for placing proposals and the
 * covered-name safety net.
 */
function relationLabel(e: cytoscape.EdgeSingular): SegmentLabel | undefined {
  if (e.empty()) return undefined;
  const [s, t] = [e.source(), e.target()];
  return relationLabelBox(
    String(e.data('relation') ?? ''),
    [s.data('radius') as number, t.data('radius') as number],
    [s.data('importance') as number, t.data('importance') as number],
    glyphMeasureFor(mapFont),
  );
}

const relationLabels = (cy: cytoscape.Core, edgeIds: string[]): SegmentLabels =>
  edgeIds.map((id) => {
    const e = cy.$id(id);
    return e.nonempty() && e.isEdge() ? relationLabel(e as cytoscape.EdgeSingular) : undefined;
  });

/**
 * New concepts placed beside what they connect to (placeAround), keeping clear
 * of the names of the relations among `fixed`; one connected to nothing yet
 * falls back to placeNew's column.
 */
function placeBeside(
  cy: cytoscape.Core,
  fixed: Positions,
  newIds: string[],
  segments: Segment[],
  labels: SegmentLabels,
  boxes: Record<string, NodeBox>,
  rng: () => number,
): Positions {
  const drawn = cy
    .edges()
    .toArray()
    .filter((e) => Boolean(fixed[(e as cytoscape.EdgeSingular).source().id()] && fixed[(e as cytoscape.EdgeSingular).target().id()])) as cytoscape.EdgeSingular[];
  const base = {
    segments: drawn.map((e) => [e.source().id(), e.target().id()] as Segment),
    labels: drawn.map((e) => relationLabel(e)),
  };
  const beside = placeAround(fixed, newIds, segments, labels, boxes, base);
  const rest = newIds.filter((id) => !beside[id]);
  return rest.length ? { ...beside, ...placeNew({ ...fixed, ...beside }, rest, segments, boxes, rng, labels) } : beside;
}

/** How much larger a name may be tried, zoomed out (Decision 68): the steps, smallest first. */
const NAME_GROWTH = [1.25, 1.5, 1.75, 2, 2.5, 3];

/**
 * For every shown relation, the concepts whose circle (or name) covers its name — by edge
 * id — and its room: how many times larger its name can be drawn before a concept that
 * doesn't cover it already would (1 when it can't grow).
 */
function relationCovers(cy: cytoscape.Core): { covers: Map<string, string[]>; room: Map<string, number> } {
  const edges = cy
    .edges()
    .toArray()
    .filter((e) => !e.hasClass('layer-hidden')) as cytoscape.EdgeSingular[];
  const segments = edges.map((e) => [e.source().id(), e.target().id()] as Segment);
  const labels = edges.map((e) => relationLabel(e));
  const pos: Positions = {};
  cy.nodes()
    .not('.layer-hidden')
    .forEach((n) => {
      pos[n.id()] = { ...n.position() };
    });
  const boxes = nodeBoxes(cy.nodes());
  const covers = labelCovers(segments, labels, pos, boxes);
  const room = new Map<string, number>();
  let growing = edges.map((_, i) => i).filter((i) => labels[i]);
  for (const k of NAME_GROWTH) {
    if (!growing.length) break;
    const bigger = growing.map((i) => {
      const l = labels[i]!;
      return { ...l, length: l.length * k, thickness: l.thickness * k };
    });
    const found = labelCovers(
      growing.map((i) => segments[i]),
      bigger,
      pos,
      boxes,
    );
    growing = growing.filter((i, j) => {
      const before = covers.get(i) ?? [];
      const fits = (found.get(j) ?? []).every((id) => before.includes(id));
      if (fits) room.set(edges[i].id(), k);
      return fits;
    });
  }
  return { covers: new Map([...covers].map(([i, ids]) => [edges[i].id(), ids])), room };
}

/** Label-inclusive extents of the given nodes, as offsets from each centre. */
function nodeBoxes(nodes: cytoscape.NodeCollection): Record<string, NodeBox> {
  const boxes: Record<string, NodeBox> = {};
  settleStyles(nodes);
  nodes.forEach((n) => {
    if (n.hasClass('name-out')) {
      boxes[n.id()] = ownBox(n);
      return;
    }
    const p = n.position();
    const bb = n.boundingBox({ includeLabels: true });
    boxes[n.id()] = { radius: n.width() / 2, left: bb.x1 - p.x, right: bb.x2 - p.x, top: bb.y1 - p.y, bottom: bb.y2 - p.y };
  });
  return boxes;
}

export default function GraphView({
  concepts,
  selectedId,
  highlightIds,
  doneIds,
  focus,
  directionalSelect = false,
  theme = 'dark',
  goalId = null,
  fitIds = null,
  fitInsets,
  onSelect,
  label = 'Interactive map',
  overlay = null,
  layers,
  extraControls,
  draft = null,
  onDraftNear,
  draftRecall = 0,
  fun = false,
  fluff = null,
  selectedEdgeId = null,
  onSelectEdge,
  arrangement: chosenArrangement = 'clustered',
  marks,
  onMark,
  picking,
  typeFilter = null,
  exits,
  onExit,
}: GraphViewProps) {
  // With the clustered arrangement switched off, every map shows Even.
  const arrangement: Arrangement = CLUSTERED_LAYOUT ? chosenArrangement : 'even';
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const arrangementRef = useRef(arrangement);
  arrangementRef.current = arrangement;
  /** Glides the map (with fluff and proposals) to new confirmed positions, then re-fits. */
  const glideToRef = useRef<((positions: Positions) => void) | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onSelectEdgeRef = useRef(onSelectEdge);
  onSelectEdgeRef.current = onSelectEdge;
  const applyFadeRef = useRef<(() => void) | null>(null);
  /** Positions for the overlay given confirmed positions — null when there's no overlay. */
  const placeOverlayRef = useRef<((confirmed: Positions) => Positions) | null>(null);
  /** The same for fun mode's fluff layer. */
  const placeFluffRef = useRef<((confirmed: Positions) => Positions) | null>(null);
  /** The lonely concepts' speech bubbles (fun mode), and what moves them with the map. */
  const [lonely, setLonely] = useState<{ id: string; label: string; importance: number }[]>([]);
  const bubbleRefs = useRef(new Map<string, HTMLButtonElement>());
  /** Comment marks, by "kind:id", placed with the bubbles. */
  const markRefs = useRef(new Map<string, HTMLButtonElement>());
  const exitRefs = useRef(new Map<string, HTMLButtonElement>());
  const exitLineRefs = useRef(new Map<string, SVGLineElement>());
  const placeBubblesRef = useRef<(() => void) | null>(null);
  /** Relation names a circle still covers, by edge id (with who covers them) — the safety net. */
  const coversRef = useRef(new Map<string, string[]>());
  /** How far each relation's name can grow zoomed out without a new circle covering it (Decision 68). */
  const roomRef = useRef(new Map<string, number>());
  /** Re-measures the covers after anything moves, then re-applies the zoom level of detail. */
  const refreshCovers = () => {
    const cy = cyRef.current;
    if (!cy) return;
    ({ covers: coversRef.current, room: roomRef.current } = relationCovers(cy));
    applyFadeRef.current?.();
  };
  const fitIdsRef = useRef(fitIds);
  fitIdsRef.current = fitIds;
  const fitInsetsRef = useRef(fitInsets);
  fitInsetsRef.current = fitInsets;
  const viewportTouchedRef = useRef(false);
  const onDraftNearRef = useRef(onDraftNear);
  onDraftNearRef.current = onDraftNear;
  /** Where each ghost sits (session only — never data), and whether the proposer dragged it there. */
  const draftPlaceRef = useRef(new Map<string, { pos: Pos; byHand: boolean; anchors: string }>());
  const activeGhostRef = useRef<string | null>(null);
  /** Confirmed concepts previewed as edited, with what they showed before. */
  const subjectBaseRef = useRef(new Map<string, Record<string, unknown>>());
  // The whole-graph fit keeps only the bottom strip (legend) clear — side
  // panels belong to a selection and are gone when nothing is selected.
  // "Show all" switches the zoom level of detail off — everything visible at
  // any zoom, for learners who'd rather not hunt for detail by zooming.
  // The map's font (Decision 69): the module-level `mapFont` the layout and
  // the names measure in follows it; once its file is in, the map redraws in it.
  const { font, paper } = useReading();
  const paperRef = useRef(paper);
  paperRef.current = paper;
  const fontLoaded = useMapFontLoaded(font);
  mapFont = font;
  useEffect(() => {
    const cy = cyRef.current;
    if (!fontLoaded || !cy) return;
    cy.style().update();
    refreshCovers();
  }, [fontLoaded, font]);
  // Another paper only recolours the map: no rebuild, the view stays where it is.
  useEffect(() => {
    if (theme === 'light') cyRef.current?.style(styleFor(true, mapFont, paper));
  }, [paper, theme]);
  const [showAll, setShowAll] = useState(false);
  const showAllRef = useRef(showAll);
  showAllRef.current = showAll;
  useEffect(() => {
    applyFadeRef.current?.();
  }, [showAll]);
  // Zoomed far out, or panned until none of the map is on screen.
  const [lost, setLost] = useState(false);
  const overviewInsets = (): Insets => ({
    left: 0,
    right: 0,
    bottom: fitInsetsRef.current?.bottom ?? 0,
  });

  /** Tells the editor which confirmed concepts sit nearest a ghost (the active one by default). */
  const reportNear = (ghostId = activeGhostRef.current) => {
    const cy = cyRef.current;
    const ghost = ghostId ? cy?.$id(ghostId) : undefined;
    if (!cy || !ghostId || !ghost || ghost.empty()) return;
    const p = ghost.position();
    const d = (n: cytoscape.NodeSingular) => Math.hypot(n.position().x - p.x, n.position().y - p.y);
    const near = cy
      .nodes()
      .not(NOT_CONFIRMED)
      .filter((n) => !n.hasClass('layer-hidden') && d(n as cytoscape.NodeSingular) <= NEAR_RADIUS)
      .toArray()
      .sort((a, b) => d(a as cytoscape.NodeSingular) - d(b as cytoscape.NodeSingular))
      .slice(0, NEAR_COUNT)
      .map((n) => n.id());
    onDraftNearRef.current?.(near, draftPlaceRef.current.get(ghostId)?.byHand ?? false, ghostId);
  };

  // Switching arrangement: the whole map glides to the other one and is framed again.
  const shownArrangement = useRef(arrangement);
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || shownArrangement.current === arrangement) return;
    shownArrangement.current = arrangement;
    viewportTouchedRef.current = false;
    glideToRef.current?.(withMoves(layoutPositions(cy, concepts, arrangement), arrangement));
    setMovedCount(Object.keys(readMoves(arrangement)).length);
  }, [arrangement, concepts]);

  // "Move concepts": while on, a drag on a confirmed concept moves it instead
  // of panning (off by default — on a phone the circles cover most of the
  // map, and a finger needs somewhere to pan). Each move is kept as an offset
  // for this arrangement; "Reset positions" glides back to the layout.
  const [rearrange, setRearrange] = useState(false);
  const rearrangeRef = useRef(rearrange);
  rearrangeRef.current = rearrange;
  const [movedCount, setMovedCount] = useState(() => Object.keys(readMoves(arrangement)).length);
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const nodes = movableNodes(cy, concepts);
    if (rearrange) nodes.grabify();
    else nodes.ungrabify();
  }, [rearrange, concepts]);
  const resetPositions = () => {
    const cy = cyRef.current;
    writeMoves(arrangementRef.current, {});
    setMovedCount(0);
    if (cy) glideToRef.current?.(layoutPositions(cy, concepts, arrangementRef.current));
  };

  // (Re)build the graph when the concept set or the theme changes
  useEffect(() => {
    const elements = conceptElements(concepts, buildConceptIndex(concepts), theme === 'light' ? '#1c2333' : '#ffffff');

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: styleFor(theme === 'light', mapFont, paperRef.current),
      wheelSensitivity: 1,
    });
    let moving = false;
    sharpAtRest(cy, () => moving);
    // Rebuilt on a theme or graph change: "Move concepts" carries over.
    if (rearrangeRef.current) movableNodes(cy, concepts).grabify();
    // A user pan/zoom before the background layout search finishes means the
    // improved layout should not re-fit the viewport under them.
    viewportTouchedRef.current = false;
    cy.on('scrollzoom dragpan pinchzoom', () => {
      viewportTouchedRef.current = true;
    });
    const glideTo = (improved: Positions) => {
      // Fluff and proposals follow the confirmed graph into its better arrangement.
      const withFluff = { ...improved, ...(placeFluffRef.current?.(improved) ?? {}) };
      const positions = { ...withFluff, ...(placeOverlayRef.current?.(withFluff) ?? {}) };
      const reduced = reducedMotion();
      const refit = () => {
        const ids = fitIdsRef.current;
        if (!viewportTouchedRef.current) {
          if (ids) fitBeside(cy, cy.nodes().filter((n) => ids.has(n.id())), fitInsetsRef.current ?? NO_INSETS);
          else fitBeside(cy, cy.elements(), overviewInsets());
        }
        // The overview zoom moved with the layout, even if the viewport didn't.
        refreshCovers();
        limitZoom();
      };
      if (reduced) {
        setPositions(cy, positions);
        refit();
        return;
      }
      const glide = cy.layout({
        name: 'preset',
        // The draft keeps its place; the proposer put it there.
        positions: (n: cytoscape.NodeSingular) => positions[n.id()] ?? n.position(),
        fit: false,
        animate: true,
        animationDuration: 600,
        animationEasing: 'ease-in-out-cubic',
      } as cytoscape.LayoutOptions);
      glide.one('layoutstop', refit);
      glide.run();
    };
    glideToRef.current = glideTo;
    const cancelLayoutSearch = layoutConcepts(
      cy,
      concepts,
      // A better clustered arrangement found in the background only matters while it's shown.
      (improved) => {
        if (arrangementRef.current === 'clustered') glideTo(improved);
      },
      arrangementRef.current,
    );
    fitBeside(cy, cy.elements(), overviewInsets(), false);
    ({ covers: coversRef.current, room: roomRef.current } = relationCovers(cy));

    // The map zooms out only a little past the whole-map view, so it can't
    // shrink out of sight; past LOST_ZOOM_OF_OVERVIEW of it, or panned until
    // none of the map is on screen, "Take me back!" shows. The limit follows
    // the whole-map view as the layout and the window change.
    let overview = cy.zoom();
    let lostFrame = 0;
    const checkLost = () => {
      lostFrame = 0;
      // From the circles alone: Cytoscape's own bounds would measure every name again.
      const { x1, y1, x2, y2 } = cy.extent();
      const offScreen = !cy.nodes().toArray().some((n) => {
        if (n.hasClass('zoom-hidden') || n.hasClass('layer-hidden')) return false;
        const p = n.position();
        const r = (n.data('radius') as number | undefined) ?? 0;
        return p.x + r > x1 && p.x - r < x2 && p.y + r > y1 && p.y - r < y2;
      });
      setLost(cy.zoom() < overview * LOST_ZOOM_OF_OVERVIEW || offScreen);
    };
    const limitZoom = () => {
      overview = overviewZoom(cy, overviewInsets());
      cy.minZoom(Math.min(overview * MIN_ZOOM_OF_OVERVIEW, cy.zoom()));
      checkLost();
    };
    limitZoom();
    cy.on('viewport', () => {
      if (!lostFrame) lostFrame = window.requestAnimationFrame(checkLost);
    });
    cy.on('resize', limitZoom);

    // Map-style level of detail: as you zoom out, less important concepts
    // (and the lines to them) disappear, leaving the landmarks; zooming in
    // brings them back. Thresholds are relative to the whole-map overview, so
    // they hold however large the graph grows. Worked out when the map comes to
    // rest, not on every frame of a zoom: each new size makes Cytoscape style and
    // measure that name or line again (Decision 78).
    let restTimer = 0;
    let fadedAt = 0;
    const measure = glyphMeasureFor(mapFont);
    // Concept names at a readable size zoomed out, and no relation name too small to
    // read or written over one (Decision 77). Cytoscape's own cutoff rounds the zoom up
    // to a power of two, so it lets names through at little more than half the size.
    const writeNames = (z: number) => {
      const shown = (e: cytoscape.NodeSingular | cytoscape.EdgeSingular) =>
        !['zoom-hidden', 'zoom-past', 'layer-hidden'].some((c) => e.hasClass(c));
      const names: MapName[] = [];
      cy.nodes('.concept-node').forEach((n) => {
        // A type filter sizes the small concepts' names itself.
        if (!shown(n) || n.data('fontSizeFilter') !== undefined) {
          n.removeClass('name-out name-inside name-above name-right name-left name-hidden');
          return;
        }
        const own = ownBox(n);
        const label = String(n.data('label'));
        const importance = n.data('importance') as number;
        const bold = importance >= NAME_BOLD_IMPORTANCE;
        const widths = wrapWidths(label, NAME_READABLE_PX, NAME_WRAP_PX, measure, bold);
        const ownPx = (n.data('fontSize') as number) * z;
        const px = namePx(importance);
        const ownInside = n.hasClass('label-inside');
        names.push({
          id: n.id(),
          x: n.position('x') * z,
          y: n.position('y') * z,
          r: own.radius * z,
          importance,
          ownPx,
          px,
          ownInside,
          inside:
            ownInside && ownPx < px
              ? nameInside(own.radius * z, px, Math.max(NAME_READABLE_PX, ownPx), (size, max) => wrapWidths(label, size, max, measure, bold))
              : undefined,
          own: { left: own.left * z, right: own.right * z, top: own.top * z, bottom: own.bottom * z },
          width: Math.max(...widths),
          lines: widths.length,
          pinned: PINNED.some((c) => n.hasClass(c)),
        });
      });
      const { places, sizes, boxes } = placeNames(names);
      for (const { id, width: at14, inside } of names) {
        const n = cy.$id(id);
        const place = places.get(id)!;
        const px = sizes.get(id) ?? NAME_READABLE_PX;
        const width = place === 'inside' ? inside!.width : (at14 * px) / NAME_READABLE_PX;
        // The same label at the same zoom and size needs no new styles.
        const key = `${z}|${px}|${width}|${place === 'inside'}`;
        if (place !== 'own' && n.data('nameKey') !== key)
          n.data({
            nameKey: key,
            nameFont: px / z,
            ...(place === 'inside' && {
              nameShift: inside!.shift / z,
              nameIconTop: inside!.iconTop / z,
              nameIconSize: inside!.iconSize / z,
            }),
            nameWidth: ((width + 1) * WRAP_SLACK) / z,
            nameGap: 3 / z,
            nameGapUp: -3 / z,
            nameOutline: 2.5 / z,
          });
        n.toggleClass('name-out', place !== 'own');
        for (const side of ['inside', 'above', 'right', 'left', 'hidden'] as const) n.toggleClass(`name-${side}`, place === side);
      }
      cy.edges('.concept-edge').forEach((e) => {
        if (!shown(e)) return;
        const px = (e.data('fontSize') as number) * z;
        let hide = px < RELATION_MIN_PX;
        if (!hide) {
          const [a, b] = [e.source().position(), e.target().position()];
          const text = String(e.data('relation'));
          const widths = wrapWidths(text, px, (e.data('labelMax') as number) * z, measure);
          hide = nameCrosses(((a.x + b.x) / 2) * z, ((a.y + b.y) / 2) * z, Math.atan2(b.y - a.y, b.x - a.x), Math.max(...widths), widths.length * px, boxes);
        }
        e.toggleClass('name-small', hide);
      });
    };
    // A relation's line and name at a zoom. One that's hidden is sized when it shows,
    // here or on hover, so zooming out doesn't cost more for all that's hidden.
    const sizeEdge = (e: cytoscape.EdgeSingular, z: number) => {
      const [s, t] = [e.source(), e.target()];
      const lift = e.hasClass('type-link') ? FILTER_IMPORTANCE_BOOST : 0;
      const importances: [number, number] = [
        Math.min(IMPORTANCE_MAX, (s.data('importance') as number) + lift),
        Math.min(IMPORTANCE_MAX, (t.data('importance') as number) + lift),
      ];
      // Zoomed out, a line keeps an on-screen width that follows the more
      // general of its two concepts; zoomed in, it grows with the map.
      const { px, strength } = edgeWeight([s.data('radius') as number, t.data('radius') as number], importances);
      const width = Math.round(100 * Math.max(EDGE_WIDTH, px / z)) / 100;
      const emph = Math.round(100 * Math.max(EDGE_WIDTH_EMPH, (px + 1.5) / z)) / 100;
      if (e.data('width') !== width) e.data({ width, widthEmph: emph });
      if (e.data('strength') !== strength) e.data('strength', strength);
      // A relation's name follows the smaller of its two concepts
      // (relationFontSize) — the same size the layout made room for — and,
      // zoomed out, grows into the room around it to stay readable (Decision 68).
      const font = relationFontAt(
        relationFontSize([s.data('radius') as number, t.data('radius') as number], importances) * (lift ? FILTER_TEXT : 1),
        z,
        roomRef.current.get(e.id()) ?? 1,
      );
      if (e.data('fontSize') !== font)
        e.data({
          fontSize: font,
          fontSizeEmph: font * EDGE_FONT_EMPH,
          fontSizeHover: font * EDGE_FONT_HOVER,
          ...labelMaxes(e.data('wrapEm') as number, font),
        });
      // The safety net: a name a shown circle still covers stays hidden
      // until the relation is highlighted (hover, selection, path).
      const coverers = coversRef.current.get(e.id());
      const covered = (coverers ?? []).some((id) => {
        const n = cy.$id(id);
        return n.nonempty() && !['zoom-hidden', 'zoom-past', 'layer-hidden'].some((c) => n.hasClass(c));
      });
      e.toggleClass('label-covered', covered);
    };
    const applyFade = () => {
      // A map rebuilt (theme, React's development double mount) can still be called through the old ref.
      if (cy.destroyed()) return;
      const z = cy.zoom();
      fadedAt = z;
      const overview = overviewZoom(cy, overviewInsets());
      // Zoomed in so far that a circle is bigger than the view: you're past it.
      const pastAt = PAST_VIEW * Math.min(cy.width(), cy.height());
      cy.batch(() => {
        cy.nodes().forEach((n) => {
          const pinned = showAllRef.current || PINNED.some((c) => n.hasClass(c));
          const reveal = revealZoomAt(n.data('importance') as number, overview);
          const onScreen = 2 * (n.data('radius') as number) * z;
          n.toggleClass('zoom-hidden', !pinned && z < reveal);
          n.toggleClass('zoom-past', !n.hasClass('chosen') && onScreen > pastAt);
          n.toggleClass('icon-boost', (n.data('radius') as number) * z < ICON_BOOST_PX);
          if (n.hasClass('type-match') && n.hasClass('concept-node') && !n.hasClass('label-inside')) {
            const own = Math.max(n.data('fontSizeEmph') as number, labelSize(Math.min(IMPORTANCE_MAX, (n.data('importance') as number) + FILTER_IMPORTANCE_BOOST)));
            const font = Math.round(2 * Math.max(own * FILTER_TEXT, Math.min(FILTER_READABLE_PX / z, own * FILTER_GROW_MAX))) / 2;
            if (n.data('fontSizeFilter') !== font)
              n.data({ fontSizeFilter: font, labelWidthFilter: ((n.data('labelWidth') as number) * font) / (n.data('fontSize') as number) });
          } else if (n.data('fontSizeFilter') !== undefined) n.removeData('fontSizeFilter labelWidthFilter');
        });
        cy.edges().forEach((e) => {
          const [s, t] = [e.source(), e.target()];
          e.toggleClass('zoom-hidden', s.hasClass('zoom-hidden') || t.hasClass('zoom-hidden'));
          if (!e.hasClass('zoom-hidden')) sizeEdge(e, z);
        });
        writeNames(z);
      });
      // A speech bubble shows and hides with its concept.
      placeBubblesRef.current?.();
    };
    applyFade();
    cy.on('viewport', () => {
      moving = true;
      window.clearTimeout(restTimer);
      restTimer = window.setTimeout(() => {
        moving = false;
        if (cy.zoom() !== fadedAt) applyFade();
        cy.forceRender();
      }, REST_MS);
    });
    applyFadeRef.current = applyFade;

    // Fun mode's speech bubbles are HTML over the canvas: they follow their
    // concept through every pan, zoom and layout glide (rAF-throttled).
    let bubbleFrame = 0;
    const placeBubbles = () => {
      bubbleFrame = 0;
      const z = cy.zoom();
      const insets = fitInsetsRef.current ?? NO_INSETS;
      const shown: { el: HTMLButtonElement; importance: number }[] = [];
      for (const [id, el] of bubbleRefs.current) {
        const n = cy.$id(id);
        const gone = n.empty() || ['zoom-hidden', 'zoom-past', 'layer-hidden'].some((c) => n.hasClass(c));
        const p = n.renderedPosition();
        // The tail sits on the circle's upper right.
        const r = (gone ? 0 : (n.data('radius') as number)) * z * 0.7;
        const x = p.x + r, y = p.y - r;
        // Not under a side panel either: the card is see-through glass.
        el.hidden = gone || x < insets.left || y < 0 || x > cy.width() - insets.right || y > cy.height();
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        if (!el.hidden) shown.push({ el, importance: n.data('importance') as number });
      }
      // Bubbles that would overlap behave like map labels: the more important
      // concept keeps its bubble; zooming in brings the other one back.
      const kept: DOMRect[] = [];
      for (const { el } of shown.sort((a, b) => b.importance - a.importance)) {
        const box = el.getBoundingClientRect();
        if (kept.some((k) => box.left < k.right && k.left < box.right && box.top < k.bottom && k.top < box.bottom))
          el.hidden = true;
        else kept.push(box);
      }
      // Comment marks: on a concept's upper left, or on a relation's middle; hidden with what they mark.
      for (const [key, el] of markRefs.current) {
        const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
        const ele = cy.$id(id);
        const gone =
          ele.empty() || !ele.visible() || ['zoom-hidden', 'zoom-past', 'layer-hidden'].some((c) => ele.hasClass(c));
        let x = 0, y = 0;
        if (!gone && kind === 'node') {
          const p = ele.renderedPosition();
          const r = (ele.data('radius') as number) * z * 0.7;
          x = p.x - r;
          y = p.y - r;
        } else if (!gone) {
          const m = (ele as cytoscape.EdgeSingular).renderedMidpoint();
          x = m.x;
          y = m.y;
        }
        el.hidden = gone || x < insets.left || y < 0 || x > cy.width() - insets.right || y > cy.height();
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
      }
      // Stubs out to the atlas: from the circle's edge, into the widest gaps between its relations
      // in the map (leaning away from the map's middle); hidden with their concept.
      const byFrom = new Map<string, string[]>();
      for (const key of exitRefs.current.keys()) {
        const from = key.slice(0, key.indexOf('>'));
        byFrom.set(from, [...(byFrom.get(from) ?? []), key]);
      }
      if (byFrom.size) {
        const box = cy.nodes('.concept-node').boundingBox();
        const middle = { x: (box.x1 + box.x2) / 2, y: (box.y1 + box.y2) / 2 };
        for (const [from, keys] of byFrom) {
          const n = cy.$id(from);
          const gone =
            n.empty() || !n.visible() || ['zoom-hidden', 'zoom-past', 'layer-hidden'].some((c) => n.hasClass(c));
          const angles = gone ? [] : stubAngles(n, keys.length, middle);
          const p = n.renderedPosition();
          const r = ((n.data('radius') as number) ?? 0) * z;
          keys.forEach((key, i) => {
            const el = exitRefs.current.get(key)!;
            const line = exitLineRefs.current.get(key);
            const a = angles[i] ?? 0;
            const [ux, uy] = [Math.cos(a), Math.sin(a)];
            const [x2, y2] = [p.x + ux * (r + EXIT_STUB), p.y + uy * (r + EXIT_STUB)];
            const off = gone || x2 < insets.left || y2 < 0 || x2 > cy.width() - insets.right || y2 > cy.height();
            el.hidden = off;
            el.style.left = `${x2}px`;
            el.style.top = `${y2}px`;
            if (line) {
              line.setAttribute('visibility', off ? 'hidden' : 'visible');
              line.setAttribute('x1', String(p.x + ux * r));
              line.setAttribute('y1', String(p.y + uy * r));
              line.setAttribute('x2', String(x2));
              line.setAttribute('y2', String(y2));
            }
          });
        }
      }
    };
    placeBubblesRef.current = placeBubbles;
    cy.on('viewport position', () => {
      if (!bubbleFrame) bubbleFrame = window.requestAnimationFrame(placeBubbles);
    });

    // Dragging the draft is how the proposer works out where it fits: the
    // concepts nearest it are offered as connections as it moves.
    let dragFrame = 0;
    cy.on('drag', 'node.draft', (e) => {
      const n = e.target as cytoscape.NodeSingular;
      const anchors = draftPlaceRef.current.get(n.id())?.anchors ?? '';
      draftPlaceRef.current.set(n.id(), { pos: { ...n.position() }, byHand: true, anchors });
      if (!dragFrame)
        dragFrame = window.requestAnimationFrame(() => {
          dragFrame = 0;
          reportNear(n.id());
        });
    });
    cy.on('grab', 'node.draft', () => {
      if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
    });
    cy.on('free', 'node.draft', (e) => {
      if (containerRef.current) containerRef.current.style.cursor = 'grab';
      reportNear((e.target as cytoscape.NodeSingular).id());
      refreshCovers();
    });

    // A concept moved by the reader ("Move concepts"): its offset is added up
    // per arrangement, so a second drag of the same concept builds on the first.
    const grabbedAt = new Map<string, Pos>();
    cy.on('grab', 'node.concept-node', (e) => {
      const n = e.target as cytoscape.NodeSingular;
      if (n.hasClass('draft')) return;
      grabbedAt.set(n.id(), { ...n.position() });
      if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
    });
    cy.on('free', 'node.concept-node', (e) => {
      const n = e.target as cytoscape.NodeSingular;
      const from = grabbedAt.get(n.id());
      grabbedAt.delete(n.id());
      if (!from) return;
      if (containerRef.current) containerRef.current.style.cursor = 'grab';
      const p = n.position();
      const dx = p.x - from.x;
      const dy = p.y - from.y;
      if (Math.hypot(dx, dy) < 1) return;
      const arrangementNow = arrangementRef.current;
      const moves = readMoves(arrangementNow);
      const was = moves[n.id()] ?? { x: 0, y: 0 };
      moves[n.id()] = { x: was.x + dx, y: was.y + dy };
      writeMoves(arrangementNow, moves);
      setMovedCount(Object.keys(moves).length);
      refreshCovers();
    });

    // A drag that starts on a concept pans the map, as one on the background
    // does. Cytoscape leaves it still (the concepts can't be moved), and on a
    // phone the circles cover most of the screen at the whole-map zoom, so a
    // finger would rarely find anywhere that pans. The draft keeps its own drag;
    // two fingers are a pinch, Cytoscape's.
    let press: { at: cytoscape.Position; pan: cytoscape.Position; moving: boolean } | null = null;
    cy.on('tapstart', 'node', (e) => {
      const n = e.target as cytoscape.NodeSingular;
      if (n.grabbable()) {
        press = null;
        return;
      }
      press = cy.userPanningEnabled() ? { at: { ...e.renderedPosition }, pan: { ...cy.pan() }, moving: false } : null;
      // Cytoscape 3.34 makes the list of dragged elements only for a node that
      // can be dragged, then reads it when a second finger starts a pinch — a
      // pinch begun on a concept threw. An empty list is what it means.
      const renderer = (cy as unknown as { renderer?: () => { dragData?: { touchDragEles?: unknown } } }).renderer?.();
      if (renderer?.dragData) renderer.dragData.touchDragEles = cy.collection();
    });
    cy.on('tapdrag', (e) => {
      if (!press) return;
      const touches = (e.originalEvent as Event as Partial<TouchEvent> | undefined)?.touches;
      if (touches && touches.length > 1) {
        press = null;
        return;
      }
      const dx = e.renderedPosition.x - press.at.x;
      const dy = e.renderedPosition.y - press.at.y;
      if (!press.moving && Math.hypot(dx, dy) < PAN_SLOP) return;
      press.moving = true;
      viewportTouchedRef.current = true;
      cy.pan({ x: press.pan.x + dx, y: press.pan.y + dy });
    });
    cy.on('tapend', () => {
      press = null;
    });

    cy.on('tap', (e) => {
      const tgt = e.target;
      if (tgt === cy) {
        onSelectRef.current(null);
        onSelectEdgeRef.current?.(null);
        return;
      }
      if (typeof tgt.isNode === 'function' && tgt.isNode()) onSelectRef.current(tgt.id());
      else if (typeof tgt.isEdge === 'function' && tgt.isEdge() && tgt.hasClass('concept-edge'))
        onSelectEdgeRef.current?.(tgt.id());
    });

    // Hover: light up the concept's direct connections — what leads into it
    // in silver, what it leads to in gold; soften the rest. One hop only: a
    // transitive closure over mixed relation types ("relates" chains) would
    // light half the graph.
    cy.on('mouseover', 'node', (e) => {
      const n = e.target;
      cy.batch(() => {
        n.connectedEdges('.zoom-hidden').forEach((edge: cytoscape.EdgeSingular) => sizeEdge(edge, cy.zoom()));
        cy.elements().addClass('hover-soft');
        n.incomers().removeClass('hover-soft').addClass('hover-pre');
        n.outgoers().removeClass('hover-soft').addClass('hover-post');
        n.removeClass('hover-soft').addClass('hovered');
      });
      if (containerRef.current) containerRef.current.style.cursor = n.grabbable() ? 'grab' : 'pointer';
    });
    cy.on('mouseout', 'node', () => {
      cy.batch(() =>
        cy.elements().removeClass('hover-soft hover-pre hover-post hovered'),
      );
      if (containerRef.current) containerRef.current.style.cursor = '';
    });
    cy.on('mouseover', 'edge.concept-edge', (e) => {
      const edge = e.target as cytoscape.EdgeSingular;
      cy.batch(() => {
        edge.addClass('edge-hovered');
        edge.connectedNodes().addClass('edge-end');
      });
    });
    cy.on('mouseout', 'edge.concept-edge', () => {
      cy.batch(() => {
        cy.edges().removeClass('edge-hovered');
        cy.nodes().removeClass('edge-end');
      });
    });

    if (import.meta.env.DEV) (window as unknown as { __cy?: cytoscape.Core }).__cy = cy;

    cyRef.current = cy;
    return () => {
      window.clearTimeout(restTimer);
      if (dragFrame) window.cancelAnimationFrame(dragFrame);
      if (bubbleFrame) window.cancelAnimationFrame(bubbleFrame);
      if (lostFrame) window.cancelAnimationFrame(lostFrame);
      cancelLayoutSearch();
      applyFadeRef.current = null;
      placeBubblesRef.current = null;
      cy.destroy();
      cyRef.current = null;
    };
  }, [concepts, theme, font]);

  // Fun mode's fluff: added after the confirmed layout like the proposals —
  // placed around what it connects to with every other concept fixed, never in
  // the layout cache — so turning fun mode on or off leaves the map where it
  // was. Declared before the proposed layer, which may point at fluff.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.remove('.fluff-layer');
    placeFluffRef.current = null;
    if (!fluff || fluff.nodes.length === 0) return;
    const iconColor = theme === 'light' ? '#1c2333' : '#ffffff';
    const degree = new Map<string, number>();
    for (const e of fluff.edges) for (const end of [e.source, e.target]) degree.set(end, (degree.get(end) ?? 0) + 1);
    cy.add(fluff.nodes.map((n) => conceptNodeElement(n, degree.get(n.id) ?? 0, iconColor, 'fluff-layer')));
    cy.add(
      fluff.edges
        .filter((e) => cy.$id(e.source).nonempty() && cy.$id(e.target).nonempty())
        .map((e) => conceptEdgeElement(e, 'fluff-layer')),
    );
    const ids = fluff.nodes.map((n) => n.id);
    const segments = fluff.edges.map((e) => [e.source, e.target] as Segment);
    const boxes = nodeBoxes(cy.nodes());
    const labels = relationLabels(cy, fluff.edges.map((e) => e.id));
    const place = (confirmed: Positions) => placeNew(confirmed, ids, segments, boxes, createRng(13), labels);
    placeFluffRef.current = place;
    const current: Positions = {};
    cy.nodes().not('.fluff-layer, .draft').forEach((n) => {
      current[n.id()] = { ...n.position() };
    });
    setPositions(cy, place(current));
    return () => {
      placeFluffRef.current = null;
    };
  }, [fluff, concepts, theme, font]);

  // Proposed layer: added after the confirmed layout (so it never enters the
  // layout search or its cache), placed around its connections with every
  // confirmed node fixed. Re-runs whenever the graph is rebuilt.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.remove('.overlay');
    cy.nodes().removeClass('overlay-anchor');
    if (!overlay || (overlay.nodes.length === 0 && overlay.edges.length === 0)) {
      placeOverlayRef.current = null;
      return;
    }
    cy.add(overlayElements(overlay, theme === 'light' ? '#1c2333' : '#ffffff'));
    const newIds = overlay.nodes.map((o) => o.node.id);
    const isNew = new Set(newIds);
    for (const { edge } of overlay.edges)
      for (const end of [edge.source, edge.target]) if (!isNew.has(end)) cy.$id(end).addClass('overlay-anchor');
    const segments = overlay.edges.map(({ edge }) => [edge.source, edge.target] as Segment);
    const boxes = nodeBoxes(cy.nodes());
    const labels = relationLabels(cy, overlay.edges.map(({ edge }) => edge.id));
    const place = (confirmed: Positions) => placeBeside(cy, confirmed, newIds, segments, labels, boxes, createRng(11));
    placeOverlayRef.current = place;
    const current: Positions = {};
    cy.nodes().not(NOT_CONFIRMED).forEach((n) => {
      current[n.id()] = { ...n.position() };
    });
    setPositions(cy, place(current));
    return () => {
      placeOverlayRef.current = null;
    };
  }, [overlay, concepts, theme, font]);

  // The drafts: a ghost per new concept, which the proposer drags to see where
  // the idea fits, and for an edit the confirmed concept itself, previewed as
  // edited. Added after the confirmed layout and never part of it — confirmed
  // concepts don't move for them, and ghost positions stay in this session.
  const draftShapes = draft?.drafts ?? NO_SHAPES;
  const activeDraft = draft?.activeKey ?? null;
  const draftNearIds = draft?.nearIds ?? NO_IDS;
  const draftConflictIds = draft?.conflictIds ?? NO_IDS;
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const insets = fitInsetsRef.current ?? NO_INSETS;
    const iconColor = theme === 'light' ? '#1c2333' : '#ffffff';
    const places = draftPlaceRef.current;
    const ghostIds = new Set(draftShapes.flatMap((s) => (s.ghost ? [s.ghost.id] : [])));
    cy.nodes('.draft').forEach((n) => {
      if (!ghostIds.has(n.id())) {
        n.remove();
        places.delete(n.id());
      }
    });
    activeGhostRef.current = draftShapes.find((s) => s.key === activeDraft)?.ghost?.id ?? null;

    // Edits: the confirmed concept shows its edited name and size while drafting.
    const bases = subjectBaseRef.current;
    for (const [id, base] of bases) cy.$id(id).data(base).removeClass('draft-subject');
    bases.clear();
    const degree = (id: string) => cy.$id(id).degree(false);
    for (const s of draftShapes) {
      const n = s.subjectId ? cy.$id(s.subjectId) : cy.collection();
      if (!s.subject || n.empty()) continue;
      if (!bases.has(n.id())) bases.set(n.id(), Object.fromEntries(SUBJECT_KEYS.map((k) => [k, n.data(k)])));
      const { id: _id, ...data } = conceptNodeElement(s.subject, degree(n.id()), iconColor, '', '✎ Editing · draft').data;
      void _id;
      n.data(data).addClass('draft-subject');
    }

    // Ghosts first, so relations between two drafts find both ends.
    const fresh = new Set<string>();
    for (const s of draftShapes) {
      if (!s.ghost) continue;
      const el = conceptNodeElement(s.ghost, s.edges.length, iconColor, 'draft', DRAFT_BADGE);
      if (s.untyped) {
        el.data.color = theme === 'light' ? '#5c6a88' : '#cdd6e8';
        el.data.icon = undefined;
      }
      let ghost = cy.$id(s.ghost.id);
      if (ghost.empty()) {
        // A first ghost needs a zoom where concept names are readable; zoom in
        // (never out) about the middle of the view, which is where it appears.
        if (places.size === 0 && fresh.size === 0 && cy.zoom() < DRAFT_ZOOM) {
          const w = cy.width() - insets.left - insets.right;
          cy.zoom({ level: DRAFT_ZOOM, renderedPosition: { x: insets.left + w / 2, y: (cy.height() - insets.bottom) / 2 } });
          applyFadeRef.current?.();
        }
        ghost = cy.add({ ...el, group: 'nodes', grabbable: true, position: visibleCentre(cy, insets) });
        fresh.add(s.ghost.id);
      } else ghost.data(el.data);
      ghost.toggleClass('draft-active', s.key === activeDraft);
    }

    cy.remove('edge.draft');
    const shown = draftShapes.flatMap((s) =>
      s.edges
        .filter((e) => cy.$id(e.source).nonempty() && cy.$id(e.target).nonempty())
        .map((e) => ({ edge: e, active: s.key === activeDraft })),
    );
    cy.add(
      shown.map(({ edge, active }) => ({
        ...conceptEdgeElement(edge, active ? 'draft' : 'draft draft-idle', 'draft'),
        group: 'edges' as const,
      })),
    );
    cy.nodes().removeClass('draft-anchor');
    for (const { edge } of shown)
      for (const end of [edge.source, edge.target]) if (!ghostIds.has(end)) cy.$id(end).addClass('draft-anchor');
    cy.edges().removeClass('removal-draft');
    for (const s of draftShapes) for (const id of s.removals) cy.$id(id).addClass('removal-draft');
    refreshEdgeNotes(cy);

    // Until the proposer drags it, a ghost follows its connections — the
    // keyboard route gets the same visual aid. Once dragged, it stays put.
    let animating = false;
    for (const s of draftShapes) {
      if (!s.ghost) continue;
      const id = s.ghost.id;
      const ghost = cy.$id(id);
      const touching = shown.map(({ edge }) => edge).filter((e) => e.source === id || e.target === id);
      const anchors = [...new Set(touching.flatMap((e) => [e.source, e.target]))].filter((x) => x !== id).sort();
      const key = anchors.join(' ');
      const place = places.get(id);
      if (place && (place.byHand || place.anchors === key)) {
        places.set(id, { ...place, anchors: key });
        if (fresh.has(id)) ghost.position(place.pos);
        continue;
      }
      const fixed: Positions = {};
      cy.nodes().forEach((n) => {
        if (n.id() !== id) fixed[n.id()] = { ...n.position() };
      });
      const boxes = nodeBoxes(cy.nodes());
      const pos = anchors.length
        ? placeBeside(
            cy,
            fixed,
            [id],
            touching.map((e) => [e.source, e.target] as Segment),
            relationLabels(cy, touching.map((e) => e.id)),
            boxes,
            createRng(7),
          )[id]
        : removeOverlaps({ ...fixed, [id]: ghost.position() }, boxes, 60, new Set([id]))[id];
      places.set(id, { pos, byHand: false, anchors: key });
      const isActive = s.key === activeDraft;
      const reframe = () => {
        refreshCovers();
        if (!isActive) return;
        const eles = ghost.union(cy.nodes().filter((n) => anchors.includes(n.id())));
        if (anchors.length && !inView(cy, eles, insets)) fitBeside(cy, eles, insets);
        reportNear();
      };
      if (fresh.has(id) || reducedMotion()) {
        ghost.position(pos);
        reframe();
      } else {
        if (isActive) animating = true;
        ghost.animate({ position: pos }, { duration: 400, easing: 'ease-in-out-cubic', complete: reframe });
      }
    }
    if (!animating) reportNear();
  }, [draftShapes, activeDraft, theme, concepts, font]);

  // "Bring the draft into view": after panning or a search jump, the active
  // ghost may be off screen — this puts it in the middle of the view, as if
  // dragged there.
  useEffect(() => {
    const cy = cyRef.current;
    const id = activeGhostRef.current;
    const ghost = id ? cy?.$id(id) : undefined;
    if (!draftRecall || !cy || !id || !ghost || ghost.empty()) return;
    const fixed: Positions = {};
    cy.nodes().forEach((n) => {
      if (n.id() !== id) fixed[n.id()] = { ...n.position() };
    });
    const centre = visibleCentre(cy, fitInsetsRef.current ?? NO_INSETS);
    const pos = removeOverlaps({ ...fixed, [id]: centre }, nodeBoxes(cy.nodes()), 60, new Set([id]))[id];
    draftPlaceRef.current.set(id, { pos, byHand: true, anchors: draftPlaceRef.current.get(id)?.anchors ?? '' });
    ghost.position(pos);
    reportNear();
  }, [draftRecall]);

  // Layer toggles. With confirmed hidden, the concepts a proposal attaches to
  // stay as faint context so the proposal still reads as connected. A toggle
  // changes what's drawn, never where the user is looking.
  const showConfirmed = layers?.confirmed ?? true;
  const showOverlay = layers?.overlay ?? true;
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass('layer-hidden layer-context anchor-pinned edit-proposed removal-proposed');
      cy.nodes().forEach((n) => {
        if (n.data('mark') !== undefined) n.removeData('mark');
      });
      if (showOverlay) {
        cy.nodes('.overlay-anchor').addClass('anchor-pinned');
        // Edits and removals of confirmed concepts: marked on the concept itself.
        for (const m of overlay?.edits ?? []) cy.$id(m.id).addClass('edit-proposed').data('mark', m.badge);
        for (const m of overlay?.removals ?? []) cy.$id(m.id).addClass('removal-proposed');
      } else cy.elements('.overlay').addClass('layer-hidden');
      refreshEdgeNotes(cy);
      if (!showConfirmed) {
        cy.nodes().not(NOT_CONFIRMED).forEach((n) => {
          const context =
            (showOverlay && (n.hasClass('overlay-anchor') || n.hasClass('edit-proposed'))) ||
            n.hasClass('draft-anchor') ||
            n.hasClass('draft-subject');
          n.addClass(context ? 'layer-context' : 'layer-hidden');
        });
        cy.edges().not(NOT_CONFIRMED).addClass('layer-hidden');
      }
      // Proposed fluff is fun mode only, like the fluff layer itself.
      if (!fun) cy.nodes('.overlay[type = "fluff"]').addClass('layer-hidden').connectedEdges().addClass('layer-hidden');
    });
    // Runs after the fluff, proposal and draft effects: everything is placed.
    refreshCovers();
    // Fun mode: every shown concept without a shown relation gets a speech bubble.
    const alone = fun
      ? cy
          .nodes('.concept-node')
          .not('.draft, .layer-hidden')
          .filter((n) => (n as cytoscape.NodeSingular).connectedEdges().not('.layer-hidden').empty())
          .filter((n) => {
            const own = (n.data('assumes') as string[] | undefined) ?? [];
            return own.length === 0 && cy.nodes().every((m) => !((m.data('assumes') as string[] | undefined) ?? []).includes(n.id()));
          })
          .map((n) => ({ id: n.id(), label: n.data('title') as string, importance: n.data('importance') as number }))
      : [];
    setLonely((prev) =>
      prev.length === alone.length && prev.every((b, i) => b.id === alone[i].id && b.label === alone[i].label) ? prev : alone,
    );
  }, [showConfirmed, showOverlay, overlay, draftShapes, concepts, theme, fun, fluff, font]);

  // The canvas follows its box, not only the window: a side panel opening beside the map narrows it.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      cyRef.current?.resize();
      placeBubblesRef.current?.();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // New bubbles and marks start hidden; place them once they're in the page. What has a mark — a
  // concept, or both ends of a relation — is pinned visible at any zoom first.
  useEffect(() => {
    const cy = cyRef.current;
    if (cy) {
      cy.batch(() => {
        cy.elements('.comment-pinned').removeClass('comment-pinned');
        for (const m of marks ?? []) {
          const ele = cy.$id(m.id);
          if (ele.empty()) continue;
          if (m.kind === 'node') ele.addClass('comment-pinned');
          else (ele as cytoscape.EdgeSingular).connectedNodes().addClass('comment-pinned');
        }
      });
      applyFadeRef.current?.();
    }
    placeBubblesRef.current?.();
  }, [lonely, marks, exits]);

  // Apply selection/path highlighting without re-layout
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass(
        'chosen dimmed onpath done sel-soft sel-pre sel-post sel-assumed goal-node path-node draft-near conflict-match edge-selected edge-sel-end pick-on pick-alone pick-in pick-link type-match type-near type-link type-faded',
      );
      const near = new Set(draftNearIds);
      const similar = new Set(draftConflictIds);
      cy.nodes().forEach((n) => {
        const title = n.data('title') as string | undefined;
        if (title === undefined) return;
        const isDone = doneIds?.has(n.id()) ?? false;
        const isGoal = goalId != null && n.id() === goalId;
        // The draft's marks say in words what their glow shows.
        const id = n.id();
        const hint = similar.has(id)
          ? '≈ Similar name'
          : near.has(id)
            ? '＋ Connect?'
            : picking?.picked.has(id)
              ? picking.unconnected.has(id)
                ? '✓ Picked · not connected'
                : '✓ Picked'
              : picking?.inMap.has(id)
                ? '● In your map'
                : picking?.linkIds.has(id)
                  ? '＋ Would connect'
                  : undefined;
        if (picking?.picked.has(id)) n.addClass(picking.unconnected.has(id) ? 'pick-on pick-alone' : 'pick-on');
        else if (picking?.inMap.has(id)) n.addClass('pick-in');
        else if (picking?.linkIds.has(id)) n.addClass('pick-link');
        const badge =
          [n.data('badge') as string | undefined, n.data('mark') as string | undefined, hint].filter(Boolean).join(' · ') ||
          undefined;
        n.data('label', nodeLabel(title, { goal: isGoal, done: isDone, badge }));
        if (isDone) n.addClass('done');
        if (near.has(n.id())) n.addClass('draft-near');
        if (similar.has(n.id())) n.addClass('conflict-match');
      });
      if (directionalSelect) {
        // Sticky direct connections, as on hover: silver into it, gold out
        // of it; the rest recede but stay legible.
        if (selectedId) {
          const n = cy.$id(selectedId);
          cy.elements().addClass('sel-soft');
          n.incomers().removeClass('sel-soft').addClass('sel-pre');
          n.outgoers().removeClass('sel-soft').addClass('sel-post');
          // What it assumes, and what assumes it: no line, a dotted outline.
          const assumes = new Set((n.data('assumes') as string[] | undefined) ?? []);
          cy.nodes()
            .filter((m) => assumes.has(m.id()) || ((m.data('assumes') as string[] | undefined) ?? []).includes(selectedId))
            .removeClass('sel-soft')
            .addClass('sel-assumed');
          n.removeClass('sel-soft').addClass('chosen');
        }
      } else {
        if (selectedId) cy.$id(selectedId).addClass('chosen');
        if (highlightIds) {
          cy.nodes().forEach((n) => {
            n.addClass(highlightIds.has(n.id()) ? 'path-node' : 'dimmed');
          });
          cy.edges().forEach((e) => {
            if (highlightIds.has(e.source().id()) && highlightIds.has(e.target().id()))
              e.addClass('onpath');
            else e.addClass('dimmed');
          });
        }
        if (goalId) cy.$id(goalId).addClass('goal-node');
      }
      // Filtered by type: those of the chosen types and the relations among them
      // stand out; everything else fades but stays.
      if (typeFilter) {
        const matched = cy.nodes().filter((n) => typeFilter.has(n.data('type') as NodeType));
        const links = matched.connectedEdges().filter((e) => matched.has(e.source()) && matched.has(e.target()));
        cy.nodes().forEach((n) => {
          if (n.data('type') === undefined) return;
          n.addClass(matched.has(n) ? 'type-match' : 'type-faded');
        });
        cy.edges().forEach((e) => {
          e.addClass(links.has(e) ? 'type-link' : 'type-faded');
        });
      }
      // A relation's card is open: it and its two concepts stand out, the rest recede.
      const picked = selectedEdgeId ? cy.$id(selectedEdgeId) : cy.collection();
      if (picked.nonempty() && picked.isEdge()) {
        cy.elements().addClass('sel-soft');
        picked.removeClass('sel-soft').addClass('edge-selected');
        (picked as cytoscape.EdgeSingular).connectedNodes().removeClass('sel-soft').addClass('edge-sel-end');
      }
    });
    // What's pinned just changed — re-run the zoom level of detail.
    applyFadeRef.current?.();
  }, [
    selectedId,
    highlightIds,
    doneIds,
    concepts,
    directionalSelect,
    goalId,
    theme,
    overlay,
    showOverlay,
    draftNearIds,
    draftConflictIds,
    draftShapes,
    selectedEdgeId,
    picking,
    typeFilter,
  ]);

  // Glide to the focused concept (search / home jumps) — a smooth pan+zoom
  // that frames the concept with its immediate connections, rather than a
  // sudden cut. Reduced-motion gets an instant fit.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !focus?.id) return;
    const node = cy.$id(focus.id);
    if (!node.length) return;
    const eles = node.closedNeighborhood();
    const padding = 130;
    settleStyles(eles);
    cy.stop();
    if (reducedMotion()) {
      cy.fit(eles, padding);
      return;
    }
    cy.animate({ fit: { eles, padding } }, { duration: 900, easing: 'ease-in-out-cubic' });
  }, [focus]);

  // Sub-view fit — declared after the focus glide so it wins when both fire.
  // Only a different set re-fits: a re-render that rebuilds the same set (a
  // display toggle, say) leaves the view where the user put it. Clearing the
  // set (clicking off a concept, closing the editor) keeps the view too — "⤢"
  // is the way back to the whole map.
  const fitKeyRef = useRef('');
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const insets = fitInsetsRef.current ?? NO_INSETS;
    const key = fitIds ? `${theme}|${[...fitIds].sort().join(' ')}` : '';
    const changed = key !== fitKeyRef.current;
    fitKeyRef.current = key;
    if (!fitIds || !changed) return;
    viewportTouchedRef.current = false;
    fitBeside(cy, cy.nodes().filter((n) => fitIds.has(n.id())), insets);
  }, [fitIds, theme, font]);

  // Button alternatives to wheel/pinch zoom and drag (WCAG 2.5.7), zooming
  // about the centre of the visible canvas.
  const zoomBy = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    const target = {
      level: Math.min(cy.maxZoom(), Math.max(cy.minZoom(), cy.zoom() * factor)),
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    };
    viewportTouchedRef.current = true;
    cy.stop();
    if (reducedMotion()) cy.zoom(target);
    else cy.animate({ zoom: target }, { duration: 250, easing: 'ease-in-out-cubic' });
  };
  const fitAll = () => {
    const cy = cyRef.current;
    if (!cy) return;
    viewportTouchedRef.current = false;
    fitBeside(cy, cy.elements(), overviewInsets());
  };

  return (
    <>
      <div ref={containerRef} className="graph-canvas" role="img" aria-label={label} />
      {lonely.length > 0 && (
        <div className="graph-bubbles" role="group" aria-label="Fun mode: concepts without relations">
          {lonely.map((b) => (
            <button
              key={b.id}
              type="button"
              className="graph-bubble"
              hidden
              // Sized like the concept's own name: the same importance, the same voice.
              style={{ fontSize: `${labelSize(b.importance)}px` }}
              ref={(el) => {
                if (el) bubbleRefs.current.set(b.id, el);
                else bubbleRefs.current.delete(b.id);
              }}
              onClick={() => onSelectRef.current(b.id)}
            >
              <span className="visually-hidden">{b.label}: </span>
              {lonelyLine(b.id)}
            </button>
          ))}
        </div>
      )}
      {marks && marks.length > 0 && (
        <div className="graph-bubbles graph-marks" role="group" aria-label="Comments on the map">
          {marks.map((m) => (
            <button
              key={`${m.kind}:${m.id}`}
              type="button"
              className={`graph-mark graph-mark-${m.kind}`}
              hidden
              ref={(el) => {
                const key = `${m.kind}:${m.id}`;
                if (el) markRefs.current.set(key, el);
                else markRefs.current.delete(key);
              }}
              onClick={() => onMark?.(m)}
              aria-label={`${m.count} open ${m.count === 1 ? 'comment' : 'comments'} on ${m.label}`}
              title={`${m.count} open ${m.count === 1 ? 'comment' : 'comments'}`}
            >
              {m.count}
            </button>
          ))}
        </div>
      )}
      {exits && exits.length > 0 && (
        <div className="graph-bubbles graph-exits" role="group" aria-label="Relations that continue on the atlas">
          <svg className="graph-exit-lines" aria-hidden>
            {exits.map((x) => (
              <line
                key={`${x.from}>${x.to}`}
                visibility="hidden"
                ref={(el) => {
                  const key = `${x.from}>${x.to}`;
                  if (el) exitLineRefs.current.set(key, el);
                  else exitLineRefs.current.delete(key);
                }}
              />
            ))}
          </svg>
          {exits.map((x) => (
            <button
              key={`${x.from}>${x.to}`}
              type="button"
              className={`graph-exit${x.more ? ' graph-exit-more' : ''}`}
              hidden
              style={{ ['--exit-color' as string]: TYPE_COLORS[x.type] }}
              ref={(el) => {
                const key = `${x.from}>${x.to}`;
                if (el) exitRefs.current.set(key, el);
                else exitRefs.current.delete(key);
              }}
              onClick={() => onExit?.(x)}
              aria-label={
                x.more
                  ? `${x.fromLabel}: ${x.more} more relations on the atlas. Open it on the atlas`
                  : `${x.label}, related to ${x.fromLabel} on the atlas. Open it on the atlas`
              }
            >
              <span className="graph-exit-dot" aria-hidden>
                {x.more ? `+${x.more}` : ''}
              </span>
              <span className="graph-exit-label" aria-hidden>
                {x.more ? `${x.more} more on the atlas` : `${x.label} (on the atlas)`}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="graph-controls" role="group" aria-label="Map view">
        <button type="button" className="graph-control" onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in" title="Zoom in">
          <span aria-hidden>+</span>
        </button>
        <button type="button" className="graph-control" onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out" title="Zoom out">
          <span aria-hidden>−</span>
        </button>
        <button type="button" className="graph-control" onClick={fitAll} aria-label="Show the whole map" title="Show the whole map">
          <span aria-hidden>⤢</span>
        </button>
        <button
          type="button"
          className="graph-control graph-control-text"
          aria-pressed={showAll}
          onClick={() => setShowAll((s) => !s)}
          title="Show every concept at any zoom"
        >
          Show all concepts
        </button>
        <button
          type="button"
          className="graph-control graph-control-text"
          aria-pressed={rearrange}
          onClick={() => setRearrange((r) => !r)}
          title="Drag concepts to rearrange the map — kept in this tab only"
        >
          Move concepts
        </button>
        {movedCount > 0 && (
          <button
            type="button"
            className="graph-control graph-control-text"
            onClick={resetPositions}
            title="Put every moved concept back where the map places it"
          >
            Reset positions
          </button>
        )}
        {extraControls}
      </div>
      {lost && (
        <button type="button" className="graph-take-back" onClick={fitAll}>
          Take me back!
        </button>
      )}
    </>
  );
}
