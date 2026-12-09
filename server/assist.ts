import Anthropic from '@anthropic-ai/sdk';
import { concepts } from '../src/data/loadConcepts';
import { EDGE_SENTENCE_TEMPLATES, NODE_TYPE_LABELS } from '../src/data/types';
import type { ConceptGraph, GraphEdge, GraphNode } from '../src/data/types';
import { applyChanges, changeProblem, itemKey } from '../src/maps/items';
import type { MapChange } from '../src/maps/items';
import { mapProblems } from '../src/maps/map';
import type { PersonalMap } from '../src/maps/map';
import { deleteConceptChanges, removeRefChanges } from '../src/maps/api';
import type { Fetch } from './github';

// Map assist (Phase 1, .claude/plans/epic-ai-map-assist.md): Claude proposes changes
// to a personal map; nothing is saved here. The browser shows the proposal and saves
// what the person keeps through /api/maps/<id>/save, like any other edit — so the
// revision checks, conflicts and history stay the save route's. No GitHub call is
// made, and nothing about the person (their GitHub id or username) is sent.
//
//   POST /api/maps/<id>/assist   { instruction } → { summary, changes, problems, base, usage }

export const ASSIST_MODEL = 'claude-opus-5-5';
export const ASSIST_LIMITS = { instruction: 4000, attempts: 2 };

/** Types Claude may give a concept: those whose details are a description alone. */
const ASSIST_TYPES = Object.keys(NODE_TYPE_LABELS).filter((t) => !['equation', 'resource', 'fluff'].includes(t));
const RELATIONSHIPS = Object.keys(EDGE_SENTENCE_TEMPLATES);

const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/** What Claude answers with: a flat shape, turned into the map's own changes by proposalToChanges. */
export const PROPOSAL_SCHEMA = object({
  summary: { type: 'string', description: 'What the proposal does and why, in two or three sentences.' },
  refs: { type: 'array', description: 'Atlas concept ids to add to the map by reference.', items: { type: 'string' } },
  concepts: {
    type: 'array',
    description: "The map's own concepts to add, or to rewrite when the id is already one of the map's own.",
    items: object({
      id: { type: 'string', description: 'snake_case, unique, not an atlas id' },
      type: { type: 'string', enum: ASSIST_TYPES },
      label: { type: 'string' },
      description: { type: 'string', description: 'One to three sentences, Markdown + LaTeX ($…$).' },
      importance: { type: 'integer', description: '1 (minor detail) to 10 (landmark)' },
      generality: { type: 'integer', description: '1 (most specific) to 10 (most general)' },
    }),
  },
  relations: {
    type: 'array',
    description: "The map's own relations to add, or to rewrite when the id is already one of the map's own.",
    items: object({
      id: { type: 'string', description: 'snake_case, unique, not an atlas relation id' },
      source: { type: 'string' },
      target: { type: 'string' },
      relationship: { type: 'string', enum: RELATIONSHIPS },
      description: { type: 'string', description: 'How the two connect, or an empty string.' },
    }),
  },
  removals: {
    type: 'array',
    description: "What to take out of the map: one of its own concepts, one of its own relations, or an atlas reference.",
    items: object({ kind: { type: 'string', enum: ['concept', 'relation', 'ref'] }, id: { type: 'string' } }),
  },
});

export interface AssistProposal {
  summary: string;
  refs: string[];
  concepts: { id: string; type: string; label: string; description: string; importance: number; generality: number }[];
  relations: { id: string; source: string; target: string; relationship: string; description: string }[];
  removals: { kind: 'concept' | 'relation' | 'ref'; id: string }[];
}

const scale = (n: number) => Math.min(10, Math.max(1, Math.round(Number.isFinite(n) ? n : 5)));

/**
 * Claude's proposal as the map's own changes, and what in it can't be one. A
 * concept or relation rewritten keeps what Claude doesn't set (tags, expressions,
 * assumptions…); a removal takes what removing it in the panel would take.
 */
export function proposalToChanges(map: PersonalMap, p: AssistProposal, atlas: ConceptGraph = concepts): { changes: MapChange[]; problems: string[] } {
  const problems: string[] = [];
  const out = new Map<string, MapChange>();
  const put = (c: MapChange) => out.set(itemKey(c.kind, c.id), c);
  const ownNodes = new Map(map.nodes.map((n) => [n.id, n]));
  const ownEdges = new Map(map.edges.map((e) => [e.id, e]));
  const refs = new Set(map.refs);
  const atlasIds = new Set(atlas.nodes.map((n) => n.id));

  for (const r of p.removals) {
    if (r.kind === 'concept' && ownNodes.has(r.id)) deleteConceptChanges(map, r.id).forEach(put);
    else if (r.kind === 'ref' && refs.has(r.id)) removeRefChanges(map, r.id).forEach(put);
    else if (r.kind === 'relation' && ownEdges.has(r.id)) put({ kind: 'edge', id: r.id, body: null });
    else problems.push(`removes ${r.kind} "${r.id}", which isn't one of the map's own`);
  }
  for (const id of p.refs) {
    if (!atlasIds.has(id)) problems.push(`"${id}" isn't a concept on the atlas`);
    else if (!refs.has(id)) put({ kind: 'ref', id, body: {} });
  }
  for (const c of p.concepts) {
    const prev = ownNodes.get(c.id);
    const keepType = prev && !ASSIST_TYPES.includes(prev.type);
    const body = {
      ...(prev ?? {}),
      id: c.id,
      label: c.label.trim(),
      type: keepType ? prev.type : c.type,
      importance: scale(c.importance),
      generality: scale(c.generality),
      attrs: { ...(prev?.attrs ?? {}), description: c.description.trim() },
    } as GraphNode;
    put({ kind: 'node', id: c.id, body });
  }
  for (const r of p.relations) {
    const description = r.description.trim();
    const { description: _old, ...prev } = ownEdges.get(r.id) ?? ({} as Partial<GraphEdge>);
    void _old;
    const body: GraphEdge = { ...prev, id: r.id, source: r.source, target: r.target, relationship: r.relationship, ...(description ? { description } : {}) };
    put({ kind: 'edge', id: r.id, body });
  }
  return { changes: [...out.values()], problems };
}

/** What stops the changes from being saved — only what they add, not what the map had before. */
export function changeProblems(map: PersonalMap, changes: MapChange[], atlas: ConceptGraph = concepts): string[] {
  const shape = changes.flatMap((c) => changeProblem(c) ?? []);
  if (shape.length) return shape;
  const before = new Set(mapProblems(map, atlas));
  return mapProblems(applyChanges(map, changes), atlas).filter((p) => !before.has(p));
}

const short = (s: string | undefined, max = 160) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** The instructions and the atlas: the same for every request, so they are cached. */
export function systemPrompt(atlas: ConceptGraph = concepts): string {
  const nodes = atlas.nodes.map((n) => `${n.id} | ${n.label} | ${n.type} | ${short((n.attrs as { description?: string }).description)}`).join('\n');
  const edges = atlas.edges.map((e) => `${e.source} -[${e.relationship}]-> ${e.target}`).join('\n');
  return `You help someone organise their own knowledge map, a personal map built on the Physics Atlas: a typed graph of physics concepts joined by relations that read as sentences ("{source} is a prerequisite for {target}.").

A personal map holds its own concepts and relations, plus atlas concepts it uses by reference. The atlas's relations between two referenced concepts come along by themselves.

You answer with a proposal; the person reviews it and saves what they keep. Rules:
- Use an atlas concept by reference (refs) whenever the atlas has it. Never make the map's own copy of an atlas concept.
- A new concept's id is snake_case, unique in the map, and not an atlas id. A new relation's id is snake_case and unique too, e.g. "<source>__<target>".
- A relation's source and target must each be one of the map's own concepts, a reference it already has, or one the proposal adds.
- Choose the relationship that makes the sentence true, reading "{source} <relationship> {target}." Types: ${ASSIST_TYPES.join(', ')}.
- Rewriting one of the map's own concepts or relations: give it again in full, with the same id.
- Removing an atlas reference or one of the map's own concepts takes the map's own relations to it as well.
- Do only what was asked. Keep descriptions short and correct; write mathematics in LaTeX between $…$. If the request can't be done with the map and the atlas, say so in the summary and propose nothing.

<relationships>
${RELATIONSHIPS.map((r) => `${r}: ${EDGE_SENTENCE_TEMPLATES[r as keyof typeof EDGE_SENTENCE_TEMPLATES]}`).join('\n')}
</relationships>

<atlas_concepts>
id | name | type | description
${nodes}
</atlas_concepts>

<atlas_relations>
${edges}
</atlas_relations>`;
}

/** The map as Claude reads it: its own concepts in full, references by name, pages and course goals by title. */
export function mapForPrompt(map: PersonalMap, atlas: ConceptGraph = concepts): string {
  const label = new Map(atlas.nodes.map((n) => [n.id, n.label]));
  return JSON.stringify(
    {
      title: map.title,
      description: map.description ?? '',
      own_concepts: map.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        label: n.label,
        description: (n.attrs as { description?: string }).description ?? '',
        importance: n.importance,
        generality: n.generality,
      })),
      own_relations: map.edges.map(({ id, source, target, relationship, description }) => ({ id, source, target, relationship, description })),
      references: map.refs.map((id) => ({ id, label: label.get(id) ?? id })),
      pages_for: Object.keys(map.pages ?? {}),
      course_goals: (map.courseGoals ?? []).map((g) => ({ name: g.name, goals: g.goals })),
    },
    null,
    1,
  );
}

export class AssistError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AssistResult {
  summary: string;
  changes: MapChange[];
  problems: string[];
  usage: { input: number; output: number; cacheRead: number };
}

/**
 * Asks Claude for a proposal, checks it with the save route's own rules, and gives
 * Claude one chance to correct what doesn't fit. What still doesn't is returned in
 * `problems`, with the changes that do.
 */
export async function proposeChanges(map: PersonalMap, instruction: string, { apiKey, fetch }: { apiKey: string; fetch?: Fetch }): Promise<AssistResult> {
  const client = new Anthropic({ apiKey, ...(fetch ? { fetch: fetch as unknown as typeof globalThis.fetch } : {}) });
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: 'user', content: `<map>\n${mapForPrompt(map)}\n</map>\n\n<request>\n${instruction}\n</request>` },
  ];
  const usage = { input: 0, output: 0, cacheRead: 0 };
  let result: { summary: string; changes: MapChange[]; problems: string[] } = { summary: '', changes: [], problems: [] };

  for (let attempt = 1; attempt <= ASSIST_LIMITS.attempts; attempt++) {
    const message = await client.beta.messages
      .stream({
        model: ASSIST_MODEL,
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: PROPOSAL_SCHEMA } },
        system: [{ type: 'text', text: systemPrompt(), cache_control: { type: 'ephemeral' } }],
        messages,
      })
      .finalMessage();
    usage.input += message.usage.input_tokens;
    usage.output += message.usage.output_tokens;
    usage.cacheRead += message.usage.cache_read_input_tokens ?? 0;
    if (message.stop_reason === 'refusal') throw new AssistError(422, 'Claude declined this request. Try putting it differently.');
    if (message.stop_reason === 'max_tokens') throw new AssistError(422, 'The proposal grew too long. Ask for a smaller step.');
    const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    let proposal: AssistProposal;
    try {
      proposal = JSON.parse(text) as AssistProposal;
    } catch {
      throw new AssistError(502, 'Claude’s answer could not be read. Please try again.');
    }
    const { changes, problems: unusable } = proposalToChanges(map, proposal);
    const problems = [...unusable, ...changeProblems(map, changes)];
    result = { summary: proposal.summary, changes, problems };
    if (!problems.length) break;
    messages.push(
      { role: 'assistant', content: message.content },
      { role: 'user', content: `The proposal doesn't fit the map:\n${problems.map((p) => `- ${p}`).join('\n')}\nAnswer with the whole proposal again, corrected.` },
    );
  }
  return { ...result, usage };
}
