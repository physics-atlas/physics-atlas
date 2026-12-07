import type { ConceptGraph, NodeType } from '../data/types';
import type { ResolvedMap } from './map';

// Where a personal map leaves off (Decision 60): an atlas concept in the map may have
// relations on the atlas to concepts the map doesn't use. Each is drawn as a short
// stub off the concept, ending in a button that opens that concept on the atlas.

/** The most stubs one concept shows; the rest are one more stub, "N more". */
export const EXITS_PER_CONCEPT = 3;

export interface MapExit {
  /** The map's concept the stub leaves from */
  from: string;
  fromLabel: string;
  /** The atlas concept it leads to — for "N more", the map's concept itself */
  to: string;
  label: string;
  type: NodeType;
  /** Set on the last stub when there are more than EXITS_PER_CONCEPT: how many it stands for */
  more?: number;
}

/**
 * The atlas's relations out of a map, per concept: those to concepts the map doesn't
 * use (never fun mode's fluff), the most important first. The map's own concepts
 * aren't on the atlas, so they have none.
 */
export function atlasExits(resolved: ResolvedMap, atlas: ConceptGraph): MapExit[] {
  const inMap = new Set(resolved.graph.nodes.map((n) => n.id));
  const byId = new Map(atlas.nodes.map((n) => [n.id, n]));
  const out: MapExit[] = [];
  for (const from of resolved.refIds) {
    const fromLabel = byId.get(from)!.label;
    const seen = new Set<string>();
    for (const e of atlas.edges) {
      const other = e.source === from ? e.target : e.target === from ? e.source : null;
      if (!other || inMap.has(other) || byId.get(other)?.type === 'fluff' || !byId.has(other)) continue;
      seen.add(other);
    }
    const ranked = [...seen]
      .map((id) => byId.get(id)!)
      .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || a.label.localeCompare(b.label));
    const shown = ranked.length > EXITS_PER_CONCEPT + 1 ? ranked.slice(0, EXITS_PER_CONCEPT) : ranked;
    for (const n of shown) out.push({ from, fromLabel, to: n.id, label: n.label, type: n.type });
    if (shown.length < ranked.length) {
      const self = byId.get(from)!;
      out.push({ from, fromLabel, to: from, label: self.label, type: self.type, more: ranked.length - shown.length });
    }
  }
  return out;
}
