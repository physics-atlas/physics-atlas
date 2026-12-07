import { describe, expect, it } from 'vitest';
import type { ConceptGraph, GraphNode } from '../data/types';
import { atlasExits } from './exits';
import { resolveMap } from './map';

const node = (id: string, importance = 5, type = 'property'): GraphNode =>
  ({ id, label: `Sample ${id}`, type, importance, attrs: { description: 'Sample.' } }) as GraphNode;
const edge = (source: string, target: string) => ({ id: `${source}-${target}`, source, target, relationship: 'requires' });

// a, b in the map; a reaches c, d, e, f, g on the atlas; b reaches a only and fun (fluff).
const atlas: ConceptGraph = {
  version: 1,
  nodes: [node('a'), node('b'), node('c', 9), node('d', 8), node('e', 7), node('f', 6), node('g', 1), node('fun', 5, 'fluff')],
  edges: [edge('a', 'b'), edge('c', 'a'), edge('a', 'd'), edge('a', 'e'), edge('a', 'f'), edge('g', 'a'), edge('b', 'fun')],
};
const map = (refs: string[], nodes: GraphNode[] = []) =>
  resolveMap({ id: 'sample-map', title: 'Sample', refs, nodes, edges: [] }, atlas);

describe('a map’s relations out to the atlas', () => {
  it('stubs the most important ones per concept, the rest as one “more”', () => {
    const exits = atlasExits(map(['a', 'b']), atlas);
    expect(exits.map((x) => `${x.from}>${x.to}${x.more ? `+${x.more}` : ''}`)).toEqual(['a>c', 'a>d', 'a>e', 'a>a+2']);
  });

  it('leaves out what the map holds, fluff, and the map’s own concepts', () => {
    const exits = atlasExits(map(['a', 'c', 'd', 'e', 'f', 'b'], [node('sample_own')]), atlas);
    expect(exits.map((x) => `${x.from}>${x.to}`)).toEqual(['a>g']);
  });

  it('shows four as four, not three and “1 more”', () => {
    const exits = atlasExits(map(['a', 'b', 'c']), atlas);
    expect(exits.filter((x) => x.from === 'a').map((x) => x.to)).toEqual(['d', 'e', 'f', 'g']);
  });
});
