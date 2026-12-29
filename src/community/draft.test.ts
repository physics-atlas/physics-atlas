import { describe, expect, it } from 'vitest';
import { concepts } from '../data/loadConcepts';
import {
  NEW_CONCEPT,
  afterSubmission,
  conceptId,
  draftDependencies,
  draftEdges,
  draftGroup,
  mapRelationTypes,
  draftNode,
  draftPage,
  draftProblems,
  draftProposal,
  draftRef,
  draftUploads,
  draftShape,
  exportFiles,
  hasContent,
  newDraft,
  newEditDraft,
  parseDraft,
  proposalId,
  pullRequestText,
  removedFiles,
  slugify,
  withoutDraft,
} from './draft';
import type { Draft, DraftContext } from './draft';
import type { GraphNode, ResourceAttrs } from '../data/types';
import { ACCESS_FORMATS, accessProblems, accessQuestions } from '../data/access';
import { proposalChanges } from '../maps/api';
import { applyChanges } from '../maps/items';
import { mapProblems, resolveMap } from '../maps/map';
import { proposalProblems, resolveDependencies } from './proposals';
import { fixtureProposals } from './store';
import vocabulary from '../data/conceptVocabulary.json?raw';

const fixed = () => 0.5;
const at = new Date('2026-10-15T12:00:00Z');
const alone = (...drafts: Draft[]): DraftContext => ({ confirmed: concepts, drafts, proposals: [] });

/** A complete draft: Jeans scale as a condition of Structure Formation (sample text). */
const jeans = (): Draft => ({
  ...newDraft(fixed, at),
  label: 'Jeans scale',
  type: 'property',
  description: 'Sample: the length scale above which gravity overcomes pressure support.',
  domains: ['Cosmology'],
  evidence: [{ kind: 'arxiv', ref: '2101.01234', note: 'Sample' }],
  author: 'Sample author',
  relations: [
    { key: 'r1', source: NEW_CONCEPT, target: 'structure_formation', relationship: 'is a condition of' },
    {
      key: 'r2',
      source: 'zeldovich_approximation',
      target: NEW_CONCEPT,
      relationship: 'relates',
      description: ' Growth stays linear while $\\delta \\ll 1$. ',
      derivation: '  ',
    },
  ],
});

/** A second draft that builds on the first: it relates to Jeans scale before that's accepted. */
const builds = (on: Draft): Draft => ({
  ...newDraft(() => 0.25, at),
  label: 'Jeans mass',
  type: 'property',
  description: 'Sample: the mass inside a Jeans length.',
  relations: [{ key: 'r1', source: NEW_CONCEPT, target: draftRef(on.suffix), relationship: 'depends on' }],
});

const vlasov = () => concepts.nodes.find((n) => n.id === 'vlasov_equation')!;

describe('ids', () => {
  it('slugifies labels to snake_case ASCII', () => {
    expect(slugify('Schrödinger–Poisson eq. (λ)')).toBe('schrodinger_poisson_eq');
    expect(slugify('  ')).toBe('concept');
    expect(slugify('a'.repeat(30) + ' ' + 'b'.repeat(30))).toBe('a'.repeat(30));
  });
  it('keeps the random suffix when the label changes', () => {
    const d = jeans();
    expect(conceptId(d)).toMatch(/^jeans_scale_[a-z0-9]{4}$/);
    expect(conceptId({ ...d, label: 'Jeans length' })).toBe(`jeans_length_${d.suffix}`);
  });
  it('gives different drafts different suffixes', () => {
    expect(newDraft(() => 0.1).suffix).not.toBe(newDraft(() => 0.9).suffix);
  });
});

describe('what a draft becomes', () => {
  it('a node with only content fields, and relations pointing at its id', () => {
    const d = jeans();
    const id = conceptId(d);
    expect(draftNode(d, concepts)).toEqual({
      id,
      label: 'Jeans scale',
      type: 'property',
      attrs: { description: d.description, domain: 'Cosmology' },
    });
    const [e1, e2] = draftEdges(d, alone(d));
    expect(e1).toEqual({ id: `${id}_e1`, source: id, target: 'structure_formation', relationship: 'is a condition of' });
    expect(e2.target).toBe(id);
    // Trimmed, and an empty derivation is left out.
    expect(e2.description).toBe('Growth stays linear while $\\delta \\ll 1$.');
    expect('derivation' in e2).toBe(false);
  });
  it('joins several domains the vocabulary way', () => {
    expect(draftNode({ ...jeans(), domains: ['Cosmology', 'Astrophysics'] }, concepts).attrs).toMatchObject({
      domain: 'Cosmology / Astrophysics',
    });
  });
  it('what it assumes is exported in words, pointing to a concept where one is linked', () => {
    const d: Draft = {
      ...jeans(),
      assumes: [
        { label: ' Sample: a weak field ', description: ' Sample detail. ' },
        // The same words again, the same concept twice, and an empty row.
        { label: 'sample: A WEAK FIELD', description: '' },
        { label: '', description: '', concept: 'structure_formation' },
        { label: '', description: '', concept: 'structure_formation' },
        { label: '  ', description: '' },
      ],
    };
    expect(draftNode(d, concepts).assumes).toEqual([
      { label: 'Sample: a weak field', description: 'Sample detail.' },
      { concept: 'structure_formation' },
    ]);
    expect('assumes' in draftNode(jeans(), concepts)).toBe(false);
    expect(draftProblems(d, alone(d))).toEqual([]);
    const gone: Draft = { ...jeans(), assumes: [{ label: '', description: '', concept: 'nowhere' }] };
    expect(draftProblems(gone, alone(gone)).map((p) => [p.field, p.index])).toEqual([['assumes', 0]]);
    const unnamed: Draft = { ...jeans(), assumes: [{ label: '', description: 'Sample detail.' }] };
    expect(draftProblems(unnamed, alone(unnamed)).map((p) => p.field)).toEqual(['assumes']);
  });
  it('an edit starts from what the concept assumes, and gives it back unchanged', () => {
    const zeldovich = concepts.nodes.find((n) => n.id === 'zeldovich_approximation')!;
    const z = newEditDraft(zeldovich, fixed, at);
    expect(z.assumes.length).toBe(zeldovich.assumes?.length ?? 0);
    expect(draftNode(z, concepts)).toEqual(zeldovich);
  });
  it("reads an older draft's assumptions (concept ids) as ones pointing to those concepts", () => {
    const old = parseDraft({ ...jeans(), assumes: ['structure_formation'] });
    expect(old?.assumes).toEqual([{ label: '', description: '', concept: 'structure_formation' }]);
  });
  it('a stored draft of a kind that was renamed reads as the new one (Decision 76)', () => {
    expect(parseDraft({ ...jeans(), type: 'formalism' })?.type).toBe('mathematical_object');
    expect(parseDraft({ ...jeans(), type: 'constructor' })).toBeNull();
  });
  it('a mathematical object or method carries its formulas: the LaTeX, a name and variables when given', () => {
    const d: Draft = {
      ...jeans(),
      type: 'mathematical_object',
      formulas: [
        { name: ' A vector in a basis ', equation: ' v = v^i e_i ', plain: '', variables: [{ symbol: 'e_i', meaning: 'Basis vectors' }] },
        { name: '', equation: '', plain: '', variables: [] },
      ],
    };
    expect(draftNode(d, concepts).attrs).toMatchObject({
      formulas: [{ name: 'A vector in a basis', equation: 'v = v^i e_i', variables: [{ symbol: 'e_i', meaning: 'Basis vectors' }] }],
    });
    const nameOnly = { ...d, formulas: [{ name: 'To do', equation: '', plain: '', variables: [] }] };
    expect(draftProblems(nameOnly, alone(nameOnly)).map((p) => [p.field, p.index])).toEqual([['formulas', 0]]);
    expect('formulas' in draftNode({ ...d, type: 'mathematical_method' }, concepts).attrs).toBe(true);
    // Formulas only belong to mathematical objects and methods.
    expect('formulas' in draftNode({ ...d, type: 'property' }, concepts).attrs).toBe(false);
  });
  it('a concept carries its tags (role, representation) and expressions, cleaned; a learning goal none', () => {
    const d: Draft = {
      ...jeans(),
      tags: {
        semantic: [' State characteristic ', 'Conserved quantity (under appropriate conditions)', '', 'state characteristic'],
        representation: ['Scalar', 'Extensive (for ordinary additive systems)'],
      },
      expressions: [
        { tex: ' E ', note: '', plain: '', variables: [] },
        {
          tex: 'E = mc^2',
          note: ' rest energy ',
          plain: ' Sample words. ',
          variables: [{ symbol: ' m ', meaning: ' sample mass ' }, { symbol: '', meaning: '' }],
        },
        { tex: '', note: '', plain: '', variables: [] },
      ],
    };
    const node = draftNode(d, concepts);
    expect(node.tags).toEqual({
      semantic: ['State characteristic', 'Conserved quantity (under appropriate conditions)'],
      representation: ['Scalar', 'Extensive (for ordinary additive systems)'],
    });
    expect(node.expressions).toEqual([
      { tex: 'E' },
      { tex: 'E = mc^2', note: 'rest energy', plain: 'Sample words.', variables: [{ symbol: 'm', meaning: 'sample mass' }] },
    ]);
    expect(draftProblems(d, alone(d))).toEqual([]);
    const noteOnly = { ...d, expressions: [{ tex: '', note: 'rest energy', plain: '', variables: [] }] };
    expect(draftProblems(noteOnly, alone(noteOnly)).map((p) => [p.field, p.index])).toEqual([['expressions', 0]]);
    const halfVariable = { ...d, expressions: [{ tex: 'E', note: '', plain: '', variables: [{ symbol: 'E', meaning: '' }] }] };
    expect(draftProblems(halfVariable, alone(halfVariable)).map((p) => p.message)).toEqual([
      'In expression 1, give every variable both its symbol and what it stands for.',
    ]);
    const goal = draftNode({ ...d, type: 'learning_goal' }, concepts);
    expect([goal.tags, goal.expressions]).toEqual([undefined, undefined]);
    // Left empty, nothing is written.
    expect(Object.keys(draftNode(jeans(), concepts))).not.toContain('tags');
  });
  it('an edit starts from the concept’s tags and expressions; an older draft reads with none, or brings its role lists as tags', () => {
    const base = { ...vlasov(), tags: { semantic: ['Dynamical'] }, expressions: [{ tex: 'f(x, p, t)', note: 'the distribution' }] } as GraphNode;
    const graph = { ...concepts, nodes: concepts.nodes.map((n) => (n.id === base.id ? base : n)) };
    const e = newEditDraft(base, fixed, at);
    expect(e.expressions).toEqual([{ tex: 'f(x, p, t)', note: 'the distribution', plain: '', variables: [] }]);
    // A draft kept before expressions had plain words and variables reads with none.
    expect(parseDraft({ ...e, expressions: [{ tex: 'E', note: '' }] })?.expressions).toEqual([{ tex: 'E', note: '', plain: '', variables: [] }]);
    expect(draftNode(e, graph)).toEqual(base);
    expect(draftNode({ ...e, tags: { semantic: [], representation: [] } }, graph).tags).toBeUndefined();
    const { tags: _t, expressions: _x, ...older } = jeans();
    void [_t, _x];
    expect(parseDraft(older)).toMatchObject({ tags: { semantic: [], representation: [] }, expressions: [] });
    // A draft from the short-lived physicalRole / mathematicalCharacter lists (Decision 55).
    expect(parseDraft({ ...older, physicalRole: ['Dynamical'], mathematicalCharacter: ['Scalar'] })).toMatchObject({
      tags: { semantic: ['Dynamical'], representation: ['Scalar'] },
    });
    expect(parseDraft({ ...older, physicalRole: ['Dynamical'] })).not.toHaveProperty('physicalRole');
  });
  it('an equation carries the equation and empty lists', () => {
    const node = draftNode({ ...jeans(), type: 'equation', equation: ' a = b ' }, concepts);
    expect(node.attrs).toMatchObject({ equation: 'a = b', variables: [], conditions: [], representations: [] });
  });
  it('an equation carries its variables and other representations, each with their own', () => {
    const d: Draft = {
      ...jeans(),
      type: 'equation',
      equation: 'F = ma',
      variables: [{ symbol: ' F ', meaning: ' Force ' }, { symbol: '', meaning: '' }],
      representations: [
        { name: 'As momentum', equation: 'F = \\dot p', plain: '', variables: [{ symbol: 'p', meaning: 'Momentum' }] },
        { name: 'Name only, formula to come', equation: '', plain: '', variables: [] },
        { name: '', equation: '', plain: '', variables: [] },
      ],
    };
    expect(draftNode(d, concepts).attrs).toMatchObject({
      variables: [{ symbol: 'F', meaning: 'Force' }],
      representations: [
        { name: 'As momentum', equation: 'F = \\dot p', variables: [{ symbol: 'p', meaning: 'Momentum' }] },
        { name: 'Name only, formula to come' },
      ],
    });
    expect(draftProblems(d, alone(d))).toEqual([]);
    const half = { ...d, variables: [{ symbol: 'F', meaning: '' }], representations: [{ name: '', equation: 'x', plain: '', variables: [] }] };
    expect(draftProblems(half, alone(half)).map((p) => [p.field, p.index])).toEqual([
      ['variables', undefined],
      ['representations', 0],
    ]);
  });
  it('an equation, its representations and variables carry their plain words', () => {
    const d: Draft = {
      ...jeans(),
      type: 'equation',
      equation: 'F = ma',
      equationPlain: ' Sample: force is mass times acceleration. ',
      variables: [{ symbol: 'F', meaning: 'Force', plain: ' Sample: a push or a pull ' }],
      representations: [{ name: 'As momentum', equation: 'F = \\dot p', plain: 'Sample: force changes momentum.', variables: [] }],
    };
    const attrs = draftNode(d, concepts).attrs;
    expect(attrs).toMatchObject({
      equation: 'F = ma',
      plain: 'Sample: force is mass times acceleration.',
      variables: [{ symbol: 'F', meaning: 'Force', plain: 'Sample: a push or a pull' }],
      representations: [{ name: 'As momentum', equation: 'F = \\dot p', plain: 'Sample: force changes momentum.' }],
    });
    expect(draftProblems(d, alone(d))).toEqual([]);
    const back = newEditDraft({ id: 'f', label: 'F', type: 'equation', attrs } as GraphNode, fixed, at);
    expect([back.equationPlain, back.representations[0].plain, back.variables[0].plain]).toEqual([
      'Sample: force is mass times acceleration.',
      'Sample: force changes momentum.',
      'Sample: a push or a pull',
    ]);
  });
  it("a relation with a learning goal carries the goal's importance and generality there; no other relation does", () => {
    const goal: Draft = {
      ...jeans(),
      type: 'learning_goal',
      relations: [{ key: 'r1', source: NEW_CONCEPT, target: 'structure_formation', relationship: 'is a learning goal of', importance: 7, generality: 2 }],
    };
    const p = draftProposal(goal, alone(goal));
    expect(p.edges[0]).toMatchObject({ importance: 7, generality: 2 });
    expect(draftProblems(goal, alone(goal))).toEqual([]);
    const off: Draft = { ...goal, relations: [{ ...goal.relations[0], importance: 11 }] };
    expect(draftProblems(off, alone(off)).map((x) => x.field)).toEqual(['relations']);
    const notGoal: Draft = { ...goal, type: 'property', relations: [{ ...goal.relations[0], relationship: 'relates' }] };
    expect(proposalProblems(draftProposal(notGoal, alone(notGoal)), concepts).join()).toMatch(/only a relation with a learning goal/);
  });
  it('an edit of an equation starts from its variables and representations', () => {
    const e = newEditDraft(concepts.nodes.find((n) => n.id === 'einstein_eq')!, fixed, at);
    expect(e.variables[0]).toEqual({ symbol: 'G_{\\mu\\nu}', meaning: 'Einstein tensor (spacetime curvature)' });
    expect(e.representations[0]).toEqual({ name: 'Tensor (index) notation', equation: '', plain: '', variables: [] });
    // Unchanged, it changes nothing.
    expect(draftNode(e, concepts)).toEqual(concepts.nodes.find((n) => n.id === 'einstein_eq'));
  });
  it('the map shape is a ghost under the draft ref, with a visible name', () => {
    const d = { ...jeans(), label: '' };
    const shape = draftShape(d, alone(d));
    expect(shape.ghost?.id).toBe(draftRef(d.suffix));
    expect(shape.ghost?.label).toBe('New concept');
    expect(shape.edges[0].source).toBe(draftRef(d.suffix));
  });
  it('a proposal the proposed layer accepts', () => {
    const d = jeans();
    expect(proposalProblems(draftProposal(d, alone(d)), concepts)).toEqual([]);
  });
});

describe('draftProblems', () => {
  it('lists every missing field, in words', () => {
    const d = newDraft(fixed, at);
    expect(draftProblems(d, alone(d)).map((p) => p.field)).toEqual(['label', 'type', 'description', 'relations']);
  });
  it('is empty for a complete draft', () => {
    expect(draftProblems(jeans(), alone(jeans()))).toEqual([]);
  });
  it('points at the evidence row that is malformed', () => {
    const d = { ...jeans(), evidence: [jeans().evidence[0], { kind: 'doi' as const, ref: 'not-a-doi' }] };
    expect(draftProblems(d, alone(d))).toEqual([{ field: 'evidence', index: 1, message: "Source 2 isn't a valid DOI." }]);
  });
  it('asks for the equation of an equation', () => {
    const d = { ...jeans(), type: 'equation' as const };
    expect(draftProblems(d, alone(d)).map((p) => p.field)).toEqual(['equation']);
  });
});

describe('export', () => {
  const files = exportFiles(jeans(), alone(jeans()));

  it('one node file and one file per relation, in the content layout', () => {
    const id = conceptId(jeans());
    expect(files.map((f) => f.path)).toEqual([
      `content/concepts/nodes/${id}.json`,
      `content/concepts/edges/${id}_e1.json`,
      `content/concepts/edges/${id}_e2.json`,
    ]);
  });
  it('never carries a position', () => {
    for (const f of files) expect(f.content).not.toMatch(/"(x|y|position|positions|renderedPosition)"\s*:/);
    expect(JSON.stringify(draftProposal(jeans(), alone(jeans())))).not.toMatch(/"(x|y|position|positions|renderedPosition)"\s*:/);
  });
});

describe('pullRequestText', () => {
  it('has the title, the relations as sentences, source links and the files — and no claim', () => {
    const text = pullRequestText(jeans(), alone(jeans()));
    expect(text).toContain('# Add Jeans scale');
    expect(text).not.toContain('## Claim');
    expect(text).toContain('- Jeans scale is a condition of Structure Formation.');
    expect(text).toContain("- Zel'dovich approximation relates to Jeans scale.");
    expect(text).toContain('[arXiv:2101.01234](https://arxiv.org/abs/2101.01234) — Sample');
    expect(text).toContain(`content/concepts/nodes/${conceptId(jeans())}.json`);
    expect(text).toContain('Proposed by Sample author.');
    expect(text).not.toContain('## Depends on');
  });
});

describe('generality and importance', () => {
  it('are exported when set, and left out (for the curator) when not', () => {
    expect(draftNode({ ...jeans(), generality: 7, importance: 5 }, concepts)).toMatchObject({ generality: 7, importance: 5 });
    const unset = draftNode(jeans(), concepts);
    expect('generality' in unset || 'importance' in unset).toBe(false);
  });
  it('must be whole numbers in range', () => {
    const bad = { ...jeans(), generality: 11, importance: 2.5 };
    expect(draftProblems(bad, alone(bad)).map((p) => p.field)).toEqual(['generality', 'importance']);
    const edge = { ...jeans(), generality: 10, importance: 10 };
    expect(draftProblems(edge, alone(edge))).toEqual([]);
    const old = { ...jeans(), importance: 30 };
    expect(draftProblems(old, alone(old)).map((p) => p.field)).toEqual(['importance']);
  });
  it('the ghost shows the chosen size, a mid size until then, and never an out-of-range one', () => {
    const size = (d: Draft) => draftShape(d, alone(d)).ghost?.generality;
    expect(size({ ...jeans(), generality: 9 })).toBe(9);
    expect(size(jeans())).toBe(5);
    expect(size({ ...jeans(), generality: 99 })).toBe(10);
  });
});

describe('the claim is retired (Decision 49)', () => {
  it('a draft has none, and one saved before loses it: the proposal never carries a claim', () => {
    const d = jeans();
    expect(draftProblems(d, alone(d))).toEqual([]);
    expect('claim' in draftProposal(d, alone(d))).toBe(false);
    const old = parseDraft({ ...jeans(), claim: 'Sample: an old claim.' })!;
    expect('claim' in old).toBe(false);
    expect('claim' in draftProposal(old, alone(old))).toBe(false);
  });
});

describe('several drafts, and relations between them', () => {
  const a = jeans();
  const b = builds(a);
  const ctx = alone(a, b);

  it('a relation into another draft points at its concept id once exported', () => {
    expect(draftEdges(b, ctx)[0]).toMatchObject({ source: conceptId(b), target: conceptId(a) });
  });
  it('and makes the proposal depend on that draft', () => {
    expect(draftDependencies(b, ctx)).toEqual([{ id: proposalId(a), title: 'Add Jeans scale' }]);
    expect(draftProposal(b, ctx).dependsOn).toEqual([proposalId(a)]);
    expect(draftProposal(a, ctx).dependsOn).toBeUndefined();
    expect(draftProblems(b, ctx)).toEqual([]);
  });
  it('on the map, the relation joins the two ghosts', () => {
    expect(draftShape(b, ctx).edges[0]).toMatchObject({ source: draftRef(b.suffix), target: draftRef(a.suffix) });
  });
  it('a relation into someone else’s open proposal depends on it too', () => {
    const sample = fixtureProposals().find((p) => p.id === 'sample-jeans-scale')!;
    const c = { ...builds(a), relations: [{ key: 'r1', source: NEW_CONCEPT, target: 'jeans_scale_s1', relationship: 'relates' }] };
    const withSample: DraftContext = { confirmed: concepts, drafts: [c], proposals: [sample] };
    expect(draftProposal(c, withSample).dependsOn).toEqual(['sample-jeans-scale']);
    expect(draftProblems(c, withSample)).toEqual([]);
  });
  it('the pull request says what it depends on, and what happens on a rejection', () => {
    const text = pullRequestText(b, ctx);
    expect(text).toContain('## Depends on');
    expect(text).toContain(`- Add Jeans scale (\`${proposalId(a)}\`)`);
    expect(text).toContain('If one is rejected, the relations pointing at it are removed');
  });
  it('discarding a draft removes the relations other drafts had into it', () => {
    const { drafts, removed } = withoutDraft([a, b], a.suffix);
    expect(removed).toBe(1);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].relations).toEqual([]);
  });
  it('once one is submitted, the others point at its proposed concept and still depend on it', () => {
    const rest = afterSubmission([a, b], a.suffix);
    expect(rest.map((d) => d.suffix)).toEqual([b.suffix]);
    expect(rest[0].relations[0].target).toBe(conceptId(a));
    const submitted = { ...draftProposal(a, ctx), pr: { number: 12, url: 'https://github.com/o/r/pull/12' } };
    const later: DraftContext = { confirmed: concepts, drafts: rest, proposals: [submitted] };
    expect(draftProposal(rest[0], later).dependsOn).toEqual([proposalId(a)]);
    expect(draftProblems(rest[0], later)).toEqual([]);
  });
  it('a relation whose other end is gone is flagged, not exported', () => {
    const lone = alone(b);
    expect(draftEdges(b, lone)).toEqual([]);
    expect(draftProblems(b, lone)).toContainEqual({
      field: 'relations',
      index: 0,
      message: "Relation 1 points at a concept that's no longer proposed — remove it.",
    });
  });
});

describe('drafts in a personal map', () => {
  const empty = { ...concepts, nodes: [], edges: [] };
  const inMap = (...drafts: Draft[]): DraftContext => ({ confirmed: empty, drafts, proposals: [], personalMap: true });
  const a: Draft = { ...jeans(), suffix: 'aaaa', relations: [] };
  const b: Draft = { ...jeans(), suffix: 'bbbb', label: 'Sample other', relations: [] };
  const to = (d: Draft, other: Draft): Draft => ({
    ...d,
    relations: [{ key: 'r1', source: NEW_CONCEPT, target: draftRef(other.suffix), relationship: 'relates' }],
  });
  it('a new concept may stand alone there, and not on the atlas', () => {
    expect(draftProblems(a, inMap(a))).toEqual([]);
    expect(draftProblems(a, alone(a)).map((p) => p.field)).toEqual(['relations']);
  });
  it('adds a relation type of the map’s own, offered again after with its category', () => {
    const map = { id: 'm', title: 'Sample map', nodes: [], edges: [], refs: [] };
    const other = (d: Draft, target: string, relationship: string, newCategory?: string): Draft => ({
      ...d,
      relations: [{ key: 'r1', source: NEW_CONCEPT, target, relationship, ...(newCategory !== undefined ? { newCategory } : {}) }],
    });
    const x = other(a, draftRef('bbbb'), ' Is a sample Of ', 'classification');
    const ctx = inMap(x, b);
    expect(draftProblems(x, ctx)).toEqual([]);
    const saved = applyChanges(map, proposalChanges(map, ...draftGroup(x, ctx).map((d) => draftProposal(d, ctx))).changes);
    expect(saved.edges).toMatchObject([{ relationship: 'is a sample of', category: 'classification' }]);
    expect(mapProblems(saved, concepts)).toEqual([]);

    const after = (d: Draft): DraftContext => ({ confirmed: resolveMap(saved, concepts).graph, drafts: [d], proposals: [], personalMap: true });
    const target = saved.nodes[0].id;
    // Picked from the list, or written under "Other…" (its kind isn't asked again).
    for (const d of [{ ...jeans(), suffix: 'cccc' }].flatMap((c) => [other(c, target, 'is a sample of'), other(c, target, 'is a sample of', '')])) {
      expect(mapRelationTypes(after(d))).toEqual([{ type: 'is a sample of', category: 'classification' }]);
      expect(draftProblems(d, after(d))).toEqual([]);
      const { changes, problems } = proposalChanges(saved, draftProposal(d, after(d)));
      expect(problems).toEqual([]);
      expect(mapProblems(applyChanges(saved, changes), concepts)).toEqual([]);
    }
    // The atlas doesn't know it.
    expect(mapRelationTypes({ ...after(a), personalMap: false })).toEqual([]);
  });
  it('drafts connected to each other, even both ways, are one group that saves into an empty map', () => {
    const [x, y] = [to(a, b), to(b, a)];
    const c: Draft = { ...jeans(), suffix: 'cccc', relations: [] };
    const ctx = inMap(x, y, c);
    expect(draftGroup(x, ctx).map((d) => d.suffix)).toEqual(['aaaa', 'bbbb']);
    expect(draftProblems(x, ctx)).toEqual([]);
    const map = { id: 'm', title: 'Sample map', nodes: [], edges: [], refs: [] };
    const { changes, problems } = proposalChanges(map, ...draftGroup(x, ctx).map((d) => draftProposal(d, ctx)));
    expect(problems).toEqual([]);
    expect(changes.map((ch) => ch.kind)).toEqual(['node', 'node', 'edge', 'edge']);
    expect(mapProblems(applyChanges(map, changes), concepts)).toEqual([]);
  });
});

describe('when a dependency is rejected', () => {
  const a = jeans();
  const b = builds(a);
  const ctx = alone(a, b);
  const pa = draftProposal(a, ctx);
  const pb = { ...draftProposal(b, ctx), edges: [...draftProposal(b, ctx).edges, { id: 'pb_e2', source: conceptId(b), target: 'structure_formation', relationship: 'relates' }] };

  it('while it is open, the dependent proposal is valid and keeps its relations', () => {
    expect(proposalProblems(pb, concepts, [pa, pb])).toEqual([]);
    expect(resolveDependencies([pa, pb], concepts).find((p) => p.id === pb.id)?.edges).toHaveLength(2);
  });
  it('once it is gone, its relations are dropped and the rest stands', () => {
    expect(proposalProblems(pb, concepts, [pb])).toEqual([]);
    const [left] = resolveDependencies([pb], concepts);
    expect(left.edges.map((e) => e.target)).toEqual(['structure_formation']);
    expect(left.dropped).toEqual([{ edge: draftProposal(b, ctx).edges[0], dependency: proposalId(a) }]);
  });
  it('a new concept stays even when all its relations go; a proposal of only relations is left out', () => {
    const [orphan] = resolveDependencies([draftProposal(b, ctx)], concepts);
    expect(orphan.nodes).toHaveLength(1);
    expect(orphan.edges).toEqual([]);
    const onlyRelations = { ...draftProposal(b, ctx), nodes: [], edges: [{ ...draftProposal(b, ctx).edges[0], source: 'kinetic_theory' }] };
    expect(resolveDependencies([onlyRelations], concepts)).toEqual([]);
  });
  it('using another proposal’s concept without depending on it is a problem', () => {
    const sneaky = { ...pb, dependsOn: undefined };
    expect(proposalProblems(sneaky, concepts, [pa, sneaky]).join()).toContain('list it in dependsOn');
  });
});

describe('editing a confirmed concept', () => {
  const edit = (): Draft => ({ ...newEditDraft(vlasov(), fixed, at), generality: 6 });

  it('opens pre-filled from the concept', () => {
    const d = newEditDraft(vlasov(), fixed, at);
    expect(d).toMatchObject({ editOf: 'vlasov_equation', label: vlasov().label, type: vlasov().type, generality: vlasov().generality });
    expect(d.description).toBe((vlasov().attrs as { description: string }).description);
  });
  it('needs a change before it can be exported', () => {
    const d = newEditDraft(vlasov(), fixed, at);
    expect(draftProblems(d, alone(d)).map((p) => p.message)).toEqual([
      'Change something — a field, a new relation, a relation to remove, or its page.',
    ]);
    expect(draftProblems({ ...d, page: ['Sample.'], pageBefore: 0 }, alone(d))).toEqual([]);
  });
  it('becomes an edit proposal: the changed concept under its own id', () => {
    const d = edit();
    const p = draftProposal(d, alone(d));
    expect(p.nodes).toEqual([]);
    expect(p.edits?.[0]).toMatchObject({ id: 'vlasov_equation', generality: 6 });
    expect(p.title).toBe(`Edit ${vlasov().label}`);
    expect(proposalProblems(p, concepts)).toEqual([]);
  });
  it('keeps the fields the form does not show, in the file’s own key order', () => {
    const before = concepts.nodes.find((n) => n.id === 'lorentz_invariance')!;
    const d = { ...newEditDraft(before, fixed, at), importance: 5 };
    const after = draftNode(d, concepts);
    expect((after.attrs as { conditions?: string[] }).conditions).toEqual((before.attrs as { conditions?: string[] }).conditions);
    expect(Object.keys(after)).toEqual(Object.keys(before));
  });
  it('can remove confirmed relations; the export lists the files to delete', () => {
    const e62 = concepts.edges.find((e) => e.id === 'e62')!;
    const d = { ...edit(), removals: [e62.id] };
    expect(draftProposal(d, alone(d)).removals).toEqual(['e62']);
    expect(removedFiles(d)).toEqual(['content/concepts/edges/e62.json']);
    const text = pullRequestText(d, alone(d));
    expect(text).toContain('- Generality: “');
    expect(text).toContain('- Removes: Structure Formation relates to Vlasov eq.');
    expect(text).toContain('- Delete `content/concepts/edges/e62.json`');
  });
  it('new relations get ids that two edits of one concept can’t share', () => {
    const d = { ...edit(), relations: [{ key: 'r1', source: NEW_CONCEPT, target: 'kinetic_theory', relationship: 'relates' }] };
    expect(draftEdges(d, alone(d))[0].id).toBe(`vlasov_equation_${d.suffix}_e1`);
  });
  it('on the map, the subject is the confirmed concept itself', () => {
    const d = edit();
    const shape = draftShape(d, alone(d));
    expect(shape.ghost).toBeUndefined();
    expect(shape.subjectId).toBe('vlasov_equation');
    expect(shape.subject?.generality).toBe(6);
  });
});

describe('storage', () => {
  it('reads back what it wrote', () => {
    const d = jeans();
    expect(parseDraft(JSON.parse(JSON.stringify(d)))).toEqual(d);
    const e = { ...newEditDraft(vlasov(), fixed, at), removals: ['e62'] };
    expect(parseDraft(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });
  it('reads a Phase 2 (version 1) draft as today’s', () => {
    const { removals: _r, variables: _v, representations: _p, ...old } = jeans();
    void _r;
    void _v;
    void _p;
    expect(parseDraft({ ...old, version: 1 })).toEqual(jeans());
  });
  it('moves an older draft’s importance from the 1–50 scale to the same depth on 1–10', () => {
    expect(parseDraft({ ...jeans(), version: 2, importance: 30 })?.importance).toBe(6);
    expect(parseDraft({ ...jeans(), version: 2, importance: 2 })?.importance).toBe(1);
    expect(parseDraft({ ...jeans(), importance: 6 })?.importance).toBe(6);
  });
  it('rejects anything that is not a draft', () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft({ ...jeans(), version: 4 })).toBeNull();
    expect(parseDraft({ ...jeans(), variables: [{ symbol: 'x' }] })).toBeNull();
    expect(parseDraft({ ...jeans(), representations: [{ name: 'x' }] })).toBeNull();
    expect(parseDraft({ ...jeans(), type: 'not_a_kind' })).toBeNull();
    expect(parseDraft({ ...jeans(), relations: [{ key: 'r1' }] })).toBeNull();
    expect(parseDraft({ ...jeans(), evidence: [{ kind: 'tweet', ref: 'x' }] })).toBeNull();
    expect(parseDraft({ ...jeans(), generality: 'big' })).toBeNull();
  });
  it('knows an empty draft from a started one', () => {
    expect(hasContent(newDraft())).toBe(false);
    expect(hasContent({ ...newDraft(), label: 'x' })).toBe(true);
    expect(hasContent(newEditDraft(vlasov()))).toBe(true);
  });
});

describe('pages in drafts', () => {
  it("exports a new concept's page, one Markdown file per depth, in the same proposal", () => {
    const d: Draft = { ...jeans(), page: ['## Sample\n\nSample: depth 1.', ' Sample: depth 2. '] };
    const id = conceptId(d);
    expect(draftPage(d)).toEqual({ concept: id, depths: ['## Sample\n\nSample: depth 1.', 'Sample: depth 2.'] });
    expect(draftProposal(d, alone(d)).pages).toEqual([draftPage(d)]);
    const files = exportFiles(d, alone(d)).map((f) => f.path);
    expect(files).toContain(`content/pages/${id}/depth-1.md`);
    expect(files).toContain(`content/pages/${id}/depth-2.md`);
    expect(draftProblems(d, alone(d))).toEqual([]);
    // No page, no files.
    expect(draftProposal(jeans(), alone(jeans())).pages).toBeUndefined();
  });
  it("leaves an edited concept's page alone until it's loaded, then replaces it — dropping depths it removed", () => {
    const z = newEditDraft(concepts.nodes.find((n) => n.id === 'zeldovich_approximation')!, fixed, at);
    expect(z.page).toBeNull();
    expect(draftProposal(z, alone(z)).pages).toBeUndefined();
    const shorter: Draft = { ...z, page: ['Sample: one depth.'], pageBefore: 3 };
    expect(draftPage(shorter)).toEqual({ concept: 'zeldovich_approximation', depths: ['Sample: one depth.'], replaces: 3 });
    expect(removedFiles(shorter)).toEqual([
      'content/pages/zeldovich_approximation/depth-2.md',
      'content/pages/zeldovich_approximation/depth-3.md',
    ]);
  });
  it('flags an empty depth, pointing at it', () => {
    const d: Draft = { ...jeans(), page: ['Sample.', '  '] };
    expect(draftProblems(d, alone(d)).map((p) => [p.field, p.index])).toEqual([['page', 1]]);
  });
  it("flags what a depth won't show as meant: an unclosed block, a link to nothing", () => {
    const d: Draft = { ...jeans(), page: ['::: definition\nSample.', 'See [[no_such_concept]] and [[vlasov_equation]].'] };
    const problems = draftProblems(d, alone(d)).filter((p) => p.field === 'page');
    expect(problems.map((p) => p.index)).toEqual([0, 1]);
    expect(problems[0].message).toContain('never closed');
    expect(problems[1].message).toContain('no_such_concept');
  });
  it('reads drafts saved before pages existed', () => {
    const { page: _p, pageBefore: _b, ...old } = jeans();
    void _p;
    void _b;
    const back = parseDraft(old);
    expect(back?.page).toEqual([]);
    const edit = parseDraft({ ...old, editOf: 'vlasov_equation' });
    expect(edit?.page).toBeNull();
  });
  it("refuses a page for a concept that isn't the proposal's", () => {
    const d: Draft = { ...jeans(), page: ['Sample.'] };
    const p = draftProposal(d, alone(d));
    expect(proposalProblems({ ...p, pages: [{ concept: 'vlasov_equation', depths: ['Sample.'] }] }, concepts)).toEqual([
      expect.stringContaining("isn't the concept it proposes or edits"),
    ]);
    expect(proposalProblems({ ...p, pages: [{ concept: p.nodes[0].id, depths: [''] }] }, concepts)).toEqual([
      expect.stringContaining('is empty'),
    ]);
  });
});

describe('what a relation holds under', () => {
  it("exports each relation's assumptions on the relation, not on the concept", () => {
    const d = jeans();
    d.relations[0] = { ...d.relations[0], assumes: [{ label: ' Sample: small velocities ', description: '' }, { label: '', description: '', concept: 'spacetime' }] };
    const [edge] = draftEdges(d, alone(d));
    expect(edge.assumes).toEqual([{ label: 'Sample: small velocities' }, { concept: 'spacetime' }]);
    expect(draftNode(d, concepts).assumes).toBeUndefined();
    expect(draftProblems(d, alone(d))).toEqual([]);
  });
  it('points at a relation whose assumption names nothing, or a concept that is gone', () => {
    const d = jeans();
    d.relations[1] = { ...d.relations[1], assumes: [{ label: '', description: 'Sample detail', concept: undefined }, { label: '', description: '', concept: 'no_such_concept' }] };
    expect(draftProblems(d, alone(d)).map((p) => [p.field, p.index])).toEqual([
      ['relations', 1],
      ['relations', 1],
    ]);
  });
});

describe('a new kind of relation ("Other…")', () => {
  const withNew = (relationship: string, newCategory: string): Draft => {
    const d = jeans();
    d.relations[0] = { ...d.relations[0], relationship, newCategory };
    return d;
  };
  it('travels with the proposal and adds itself to the vocabulary in the same pull request', () => {
    const d = withNew(' Is A Sample Limit Of ', 'derivation');
    const p = draftProposal(d, alone(d));
    expect(p.relationTypes).toEqual([{ type: 'is a sample limit of', category: 'derivation' }]);
    expect(p.edges[0].relationship).toBe('is a sample limit of');
    expect(draftProblems(d, alone(d))).toEqual([]);
    const vocab = exportFiles(d, alone(d), vocabulary).find((f) => f.path === 'src/data/conceptVocabulary.json');
    expect(JSON.parse(vocab!.content).edgeTemplates['is a sample limit of']).toBe('{s} is a sample limit of {t}.');
    expect(pullRequestText(d, alone(d))).toContain('adds “is a sample limit of”');
  });
  it('needs words and a kind', () => {
    expect(draftProblems(withNew('', ''), alone()).filter((p) => p.field === 'relations')).toHaveLength(2);
  });
  it('uses the relation the vocabulary has when the words name one, and adds nothing', () => {
    for (const words of ['described by', ' Is described by ']) {
      const d = withNew(words, '');
      const p = draftProposal(d, alone(d));
      expect(p.edges[0].relationship).toBe('described by');
      expect(p.relationTypes ?? []).toEqual([]);
      expect(draftProblems(d, alone(d))).toEqual([]);
    }
  });
});

describe('pictures in drafts', () => {
  const PNG = `data:image/png;base64,${btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0))}`;
  const withPicture = (): Draft => ({
    ...jeans(),
    figures: [{ key: 'f1', data: PNG, name: 'Sample Plot.png', alt: ' Sample: a rising line. ', caption: '', credit: 'Sample, CC BY 4.0' }],
  });
  it('names a new picture in the concept’s folder and sends its bytes with the proposal, not in it', () => {
    const d = withPicture();
    const id = conceptId(d);
    expect(draftNode(d, concepts).figures).toEqual([{ file: `${id}/sample-plot.png`, alt: 'Sample: a rising line.', credit: 'Sample, CC BY 4.0' }]);
    expect(draftUploads(d)).toEqual([{ path: `content/media/${id}/sample-plot.png`, data: PNG.slice(PNG.indexOf(',') + 1) }]);
    expect(JSON.stringify(draftProposal(d, alone(d)))).not.toContain('base64');
    expect(exportFiles(d, alone(d)).find((f) => f.encoding === 'base64')?.path).toBe(`content/media/${id}/sample-plot.png`);
    expect(draftProblems(d, alone(d))).toEqual([]);
  });
  it('asks for a description and a credit for each picture', () => {
    const d = { ...withPicture(), figures: [{ ...withPicture().figures[0], alt: '', credit: '' }] };
    expect(draftProblems(d, alone(d)).map((p) => [p.field, p.index])).toEqual([
      ['figures', 0],
      ['figures', 0],
    ]);
  });
  it("deletes the pictures an edit drops", () => {
    const node = { ...concepts.nodes.find((n) => n.id === 'zeldovich_approximation')!, figures: [{ file: 'zeldovich_approximation/sample.png', alt: 'Sample', credit: 'Sample' }] };
    const graph = { ...concepts, nodes: concepts.nodes.map((n) => (n.id === node.id ? node : n)) };
    const d = newEditDraft(node, fixed, at);
    expect(d.figures.map((f) => f.file)).toEqual(['zeldovich_approximation/sample.png']);
    expect(removedFiles({ ...d, figures: [] }, graph)).toContain('content/media/zeldovich_approximation/sample.png');
  });
  it('reads drafts saved before pictures existed', () => {
    const { figures: _f, ...old } = jeans();
    void _f;
    expect(parseDraft(old)?.figures).toEqual([]);
  });
});

describe('educational resources', () => {
  const resource = (): Draft => ({
    ...jeans(),
    label: 'Sample lecture',
    type: 'resource',
    description: 'Sample: a lecture on the topic.',
    link: ' https://sample.example/lecture ',
    mediaType: 'video',
    estimatedTime: '30–40 min',
    listeningTime: '35 min',
    accessibility: 'Sample: captions, no transcript.',
    ...answeredAccess('video'),
    relations: [{ key: 'r1', source: NEW_CONCEPT, target: 'structure_formation', relationship: 'helps understand' }],
  });
  /** Every question its kind asks answered: captions yes, the rest not sure. */
  function answeredAccess(format: string) {
    const keys = accessQuestions(format).flatMap((c) => c.capabilities.map((x) => x.key));
    return {
      accessFormat: format,
      accessStatus: 'self_reported',
      accessAnswers: Object.fromEntries(keys.map((k) => [k, k === 'captions' ? 'yes' : 'unsure'])),
    };
  }
  it('can be proposed, with its link, kind and time — and no rating yet', () => {
    const d = resource();
    expect(draftProblems(d, alone(d))).toEqual([]);
    const node = draftNode(d, concepts);
    expect(node.type).toBe('resource');
    expect(node.attrs).toEqual({
      description: 'Sample: a lecture on the topic.',
      link: 'https://sample.example/lecture',
      mediaType: 'video',
      estimatedTime: '30–40 min',
      listeningTime: '35 min',
      accessibility: 'Sample: captions, no transcript.',
      access: { format: 'video', status: 'self_reported', answers: answeredAccess('video').accessAnswers },
    });
    expect(proposalProblems(draftProposal(d, alone(d)), concepts)).toEqual([]);
  });
  it('needs its access questionnaire answered, and how it was assessed', () => {
    const none: Draft = { ...resource(), accessFormat: '', accessStatus: '', accessAnswers: {} };
    expect(draftProblems(none, alone(none)).map((p) => p.message)).toEqual([
      expect.stringMatching(/kind of resource/),
      expect.stringMatching(/self-reported, checked or user-tested/),
    ]);
    const { captions: _c, ...fewer } = resource().accessAnswers;
    void _c;
    const half: Draft = { ...resource(), accessAnswers: fewer };
    expect(draftProblems(half, alone(half)).map((p) => p.message)).toEqual([expect.stringMatching(/1 left/)]);
    // A question its kind isn't asked is dropped, not stored.
    const extra: Draft = { ...resource(), accessAnswers: { ...resource().accessAnswers, worked_examples: 'yes', keyboard: 'yes' } };
    const answers = (draftNode(extra, concepts).attrs as ResourceAttrs).access!.answers;
    expect(answers.keyboard).toBe('yes');
    expect(Object.keys(answers).sort()).toEqual(Object.keys(resource().accessAnswers).sort());
    // A stored resource without one is refused.
    expect(accessProblems(undefined)).toEqual([expect.stringMatching(/access assessment/)]);
    expect(accessProblems({ format: 'video', status: 'claimed', answers: { captions: 'maybe' } })).toEqual([
      expect.stringMatching(/unknown status/),
      expect.stringMatching(/captions/),
      expect.stringMatching(/unanswered/),
    ]);
  });
  it('asks only what fits the kind of resource', () => {
    const asked = (f: string) => new Set(accessQuestions(f).flatMap((c) => c.capabilities.map((x) => x.key)));
    expect(asked('video').has('captions')).toBe(true);
    expect(asked('audio').has('captions')).toBe(false);
    expect(asked('audio').has('transcript')).toBe(true);
    expect(asked('text').has('no_time_critical')).toBe(false);
    expect(asked('simulation').has('no_time_critical')).toBe(true);
    for (const f of ACCESS_FORMATS) expect(asked(f.key).size).toBeGreaterThan(20);
  });
  it('fills in the kind from an edited resource, or guesses it from its media type', () => {
    const found = concepts.nodes.find((n) => n.type === 'resource')!;
    const d = newEditDraft(found, fixed, at);
    expect(d.accessFormat).toBe((found.attrs as ResourceAttrs).access!.format);
    const old = { ...found, attrs: { ...(found.attrs as ResourceAttrs), mediaType: 'quiz', access: undefined } } as typeof found;
    expect(newEditDraft(old, fixed, at)).toMatchObject({ accessFormat: 'exercise', accessStatus: '', accessAnswers: {} });
  });
  it('can be edited: every atlas resource opens filled in and, unchanged, comes back as it was', () => {
    const resources = concepts.nodes.filter((n) => n.type === 'resource');
    expect(resources.length).toBeGreaterThan(0);
    for (const n of resources) {
      const d = newEditDraft(n, fixed, at);
      expect(draftNode(d, concepts)).toEqual(n);
    }
  });
  it('asks for what a resource needs', () => {
    const d: Draft = { ...resource(), link: 'lecture', mediaType: '', estimatedTime: '', listeningTime: '' };
    expect(draftProblems(d, alone(d)).map((p) => p.field)).toEqual(['link', 'mediaType', 'time']);
    const reading: Draft = { ...resource(), estimatedTime: '', listeningTime: '', readingTime: '15 min' };
    expect(draftProblems(reading, alone(reading))).toEqual([]);
  });
  it('takes "other" as a kind, said in words', () => {
    const unsaid: Draft = { ...resource(), mediaType: 'other' };
    expect(draftProblems(unsaid, alone(unsaid)).map((p) => p.field)).toEqual(['mediaTypeOther']);
    const d: Draft = { ...unsaid, mediaTypeOther: ' podcast ' };
    expect(draftProblems(d, alone(d))).toEqual([]);
    expect(draftNode(d, concepts).attrs).toMatchObject({ mediaType: 'other', mediaTypeOther: 'podcast' });
    expect(proposalProblems(draftProposal(d, alone(d)), concepts)).toEqual([]);
    const video: Draft = { ...d, mediaType: 'video' };
    expect('mediaTypeOther' in draftNode(video, concepts).attrs).toBe(false);
  });
  it('connects a resource only with "helps understand", from the resource', () => {
    const d: Draft = { ...resource(), relations: [{ key: 'r1', source: NEW_CONCEPT, target: 'structure_formation', relationship: 'relates' }] };
    expect(draftProblems(d, alone(d)).map((p) => p.message)).toEqual([expect.stringMatching(/helps understand/)]);
    const backwards: Draft = { ...resource(), relations: [{ key: 'r1', source: 'structure_formation', target: NEW_CONCEPT, relationship: 'helps understand' }] };
    expect(draftProblems(backwards, alone(backwards)).map((p) => p.message)).toEqual([expect.stringMatching(/Swap/)]);
  });
  it("reads an older draft's minutes as its time", () => {
    const { estimatedTime: _t, readingTime: _r, listeningTime: _l, accessibility: _a, ...old } = resource();
    void [_t, _r, _l, _a];
    const d = parseDraft({ ...old, minutes: 40 })!;
    expect(d.estimatedTime).toBe('40 min');
    expect('minutes' in d).toBe(false);
  });
  it('keeps a curated rating when a resource is edited', () => {
    const found = concepts.nodes.find((n) => n.type === 'resource')!;
    const before = { ...found, attrs: { ...found.attrs, rating: 4.5 } } as typeof found;
    const graph = { ...concepts, nodes: concepts.nodes.map((n) => (n.id === found.id ? before : n)) };
    const d = newEditDraft(before, fixed, at);
    expect(d.type).toBe('resource');
    const after = draftNode({ ...d, description: 'Sample: what it covers.' }, graph);
    expect((after.attrs as { rating?: number }).rating).toBe((before.attrs as { rating?: number }).rating);
  });
});
