import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../src/data/types';
import type { PersonalMap } from '../src/maps/map';
import { PROPOSAL_SCHEMA, changeProblems, mapForPrompt, proposalToChanges, systemPrompt } from './assist';
import type { AssistProposal } from './assist';

const sampleNode = {
  id: 'sample_idea',
  type: 'property',
  label: 'Sample idea',
  importance: 3,
  generality: 3,
  tags: { role: ['sample'] },
  attrs: { description: 'Sample.', domain: 'mechanics' },
} as unknown as GraphNode;

const sampleMap = (): PersonalMap => ({
  id: 'sample_map',
  title: 'Sample map',
  nodes: [sampleNode],
  edges: [{ id: 'sample_rel', source: 'sample_idea', target: 'velocity_7r85', relationship: 'relates', description: 'Sample.' }],
  refs: ['velocity_7r85'],
  pages: { sample_idea: ['Sample page.'] },
  courseGoals: [],
});

const empty: AssistProposal = { summary: 'Sample.', refs: [], concepts: [], relations: [], removals: [] };

describe('proposalToChanges', () => {
  it('keeps what Claude does not set when it rewrites one of the map’s own concepts', () => {
    const { changes, problems } = proposalToChanges(sampleMap(), {
      ...empty,
      concepts: [{ id: 'sample_idea', type: 'process', label: 'Sample idea, renamed', description: 'Sample, rewritten.', importance: 0, generality: 7.6 }],
    });
    expect(problems).toEqual([]);
    expect(changes).toEqual([
      {
        kind: 'node',
        id: 'sample_idea',
        body: { ...sampleNode, type: 'process', label: 'Sample idea, renamed', importance: 1, generality: 8, attrs: { description: 'Sample, rewritten.', domain: 'mechanics' } },
      },
    ]);
  });

  it('takes a removed concept’s page and relations with it, and names what it cannot remove', () => {
    const { changes, problems } = proposalToChanges(sampleMap(), {
      ...empty,
      removals: [
        { kind: 'concept', id: 'sample_idea' },
        { kind: 'relation', id: 'velocity_7r85_e1' },
        { kind: 'ref', id: 'four_velocity' },
      ],
    });
    expect(changes.map((c) => `${c.kind}:${c.id}:${c.body === null ? 'gone' : 'kept'}`)).toEqual(['node:sample_idea:gone', 'page:sample_idea:gone', 'edge:sample_rel:gone']);
    expect(problems).toHaveLength(2);
    expect(changeProblems(sampleMap(), changes)).toEqual([]);
  });

  it('refuses references the atlas does not have, and skips those the map already has', () => {
    const { changes, problems } = proposalToChanges(sampleMap(), { ...empty, refs: ['velocity_7r85', 'four_velocity', 'no_such_concept'] });
    expect(changes).toEqual([{ kind: 'ref', id: 'four_velocity', body: {} }]);
    expect(problems.join(' ')).toMatch(/no_such_concept/);
  });

  it('blames a proposal only for problems it adds', () => {
    const map = { ...sampleMap(), edges: [...sampleMap().edges, { id: 'old_bad', source: 'sample_idea', target: 'gone_concept', relationship: 'relates' }] };
    expect(changeProblems(map, [{ kind: 'ref', id: 'four_velocity', body: {} }])).toEqual([]);
    expect(changeProblems(map, [{ kind: 'node', id: 'Not Snake', body: { ...sampleNode, id: 'Not Snake' } }])).not.toEqual([]);
  });
});

describe('what Claude is sent', () => {
  it('a strict schema: every object closed, every field required', () => {
    const walk = (s: Record<string, unknown>): void => {
      if (s.type === 'object') {
        expect(s.additionalProperties).toBe(false);
        expect(s.required).toEqual(Object.keys(s.properties as object));
        Object.values(s.properties as Record<string, Record<string, unknown>>).forEach(walk);
      }
      if (s.type === 'array') walk(s.items as Record<string, unknown>);
    };
    walk(PROPOSAL_SCHEMA);
  });

  it('the atlas in the cached system prompt, the map in the request', () => {
    expect(systemPrompt()).toMatch(/velocity_7r85 \| /);
    expect(systemPrompt()).toBe(systemPrompt());
    const read = JSON.parse(mapForPrompt(sampleMap()));
    expect(read).toMatchObject({ own_concepts: [{ id: 'sample_idea', description: 'Sample.' }], references: [{ id: 'velocity_7r85' }], pages_for: ['sample_idea'] });
  });
});
