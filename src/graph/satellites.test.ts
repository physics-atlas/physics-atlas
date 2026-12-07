import { describe, expect, it } from 'vitest';
import { conceptLayoutInput, packConceptLayout } from './conceptLayout';
import { searchEvenLayout } from './evenLayout';
import { placeSatellites } from './satellites';
import type { ConceptGraph, GraphNode, NodeType } from '../data/types';
import { labelCovers } from './layoutOptimize';
import type { NodeBox } from './layoutOptimize';

const box = (r: number): NodeBox => ({ radius: r, left: -r, right: r, top: -r, bottom: r });

const node = (id: string, type: NodeType = 'property'): GraphNode =>
  ({ id, label: `Sample ${id}`, type, generality: 3, importance: 3 }) as GraphNode;
const edge = (source: string, target: string) => ({ id: `${source}-${target}`, source, target, relationship: 'relates to' });

describe('learning concepts placed after the layout', () => {
  it('sets each around the concept it hangs off, clear of the others and away from its lines', () => {
    const pos = { a: { x: 0, y: 0 }, b: { x: 0, y: 200 } };
    const boxes = { a: box(30), b: box(30), g: box(10), r: box(10) };
    const out = placeSatellites(
      pos,
      [
        { id: 'g', links: [{ id: 'a', out: true }] },
        { id: 'r', links: [{ id: 'g', out: true }] },
      ],
      boxes,
      [['a', 'b']],
    );
    expect(out.a).toEqual(pos.a);
    expect(out.b).toEqual(pos.b);
    // Away from the line a→b, which runs straight down.
    expect(out.g.y).toBeLessThan(0);
    // Close: within reach of a, and r within reach of g.
    expect(Math.hypot(out.g.x, out.g.y)).toBeLessThan(120);
    expect(Math.hypot(out.r.x - out.g.x, out.r.y - out.g.y)).toBeLessThan(120);
    for (const [p, q] of [['g', 'r'], ['g', 'b'], ['r', 'a'], ['r', 'b']])
      expect(Math.hypot(out[p].x - out[q].x, out[p].y - out[q].y)).toBeGreaterThan(boxes[p as 'g'].radius + boxes[q as 'g'].radius);
  });

  it('covers no relation name, nor has its own covered', () => {
    const name = { length: 90, thickness: 16 };
    const pos = { a: { x: 0, y: 0 }, b: { x: 0, y: 220 }, c: { x: 200, y: 0 }, d: { x: -200, y: 0 } };
    const boxes = { a: box(30), b: box(30), c: box(30), d: box(30), g: box(12), r: box(12), m: box(12) };
    const segments: [string, string][] = [['a', 'b'], ['a', 'c'], ['d', 'a']];
    const labels = [name, name, name];
    const satellites = ['g', 'r', 'm'].map((id) => ({ id, links: [{ id: 'a', out: true, label: name }] }));
    const out = placeSatellites(pos, satellites, boxes, segments, labels);
    const all: [string, string][] = [...segments, ['g', 'a'], ['r', 'a'], ['m', 'a']];
    expect(labelCovers(all, [...labels, name, name, name], out, boxes).size).toBe(0);
  });

  it('leaves them out of the search, and places them when the layout is packed', () => {
    const graph = {
      nodes: [node('a'), node('b'), node('c'), node('goal', 'learning_goal'), node('book', 'resource')],
      edges: [edge('a', 'b'), edge('b', 'c'), edge('goal', 'a'), edge('book', 'goal'), edge('book', 'c')],
    } as unknown as ConceptGraph;
    const input = conceptLayoutInput(graph);
    expect(input.components).toHaveLength(1);
    expect(input.components[0].ids.sort()).toEqual(['a', 'b', 'c']);
    expect(input.components[0].segments).toEqual([['a', 'b'], ['b', 'c']]);
    expect(input.components[0].satellites!.map((s) => s.id)).toEqual(['goal', 'book']);
    const pos = packConceptLayout(input, searchEvenLayout(input), 1.6);
    expect(Object.keys(pos).sort()).toEqual(['a', 'b', 'book', 'c', 'goal']);
  });

  it('lays a concept with only learning concepts around it out as before', () => {
    const graph = {
      nodes: [node('a'), node('b'), node('c'), node('lonely'), node('book', 'resource')],
      edges: [edge('a', 'b'), edge('b', 'c'), edge('book', 'lonely')],
    } as unknown as ConceptGraph;
    const input = conceptLayoutInput(graph);
    expect(input.components.map((c) => c.ids.sort())).toEqual([['a', 'b', 'c'], ['book', 'lonely']]);
    expect(input.loneIds).toEqual([]);
  });
});
