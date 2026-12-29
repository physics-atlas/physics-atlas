import { EDGE_SENTENCE_TEMPLATES, NODE_TYPE_LABELS, RELATION_CATEGORIES } from '../data/types';
import vocab from '../data/conceptVocabulary.json';
import { cleanTags } from '../data/tags';
import { FORMAT_FROM_MEDIA, cleanAccess, isAccessFormat, isAccessStatus, unansweredAccess } from '../data/access';
import { pageLinkTargets, parsePage } from '../lib/pageText';
import type {
  Assumption,
  ConceptGraph,
  EquationRepresentation,
  EquationVariable,
  Figure,
  Formula,
  GraphEdge,
  GraphNode,
  MathExpression,
  NodeType,
  ResourceAccess,
} from '../data/types';
import { UNCHARACTERISED_TYPES, currentType, isMathematical } from '../data/types';
import { FIGURE_MAX_BYTES, FIGURE_TYPES, MAX_FIGURES, figurePath, figureSlug } from './figures';
import type { FigureExt, FigureUpload } from './figures';
import { knownRelationType, relationPhrase, relationTypeProblems, withRelationTypes } from './relationTypes';
import { relationRuleProblem } from './relationRules';
import { assumedConceptIds, GENERALITY_MAX, IMPORTANCE_MAX, normalizeRelationship, sentenceParts } from '../graph/concepts';
import type { ConceptMap } from '../graph/concepts';
import { TYPE_ORDER } from '../graph/typeColors';
import { evidenceHref, nodeChanges, proposalProblems } from './proposals';
import type { Evidence, Proposal, ProposedPage, ProposedRelationType } from './types';

// Proposals being written in the editor. Each draft is one proposal — one new
// concept, or an edit of one confirmed concept — with its relations, and is
// exported (later: submitted) on its own. A proposer can keep several drafts
// and connect them; a relation into another draft, or into someone else's
// open proposal, makes this proposal depend on that one.
//
// A draft holds content only. Where the proposer dragged a ghost on the map is
// a thinking aid and lives in the map, never here, so it can't leak into an
// export.

/** Stands for the draft's own concept in its relations — new or edited. */
export const NEW_CONCEPT = '@new';

/** Another draft's concept, in a relation; also the id of that draft's ghost on the map. */
export const draftRef = (suffix: string): string => `@draft:${suffix}`;
export const isDraftRef = (ref: string): boolean => ref.startsWith('@draft:');
const refSuffix = (ref: string) => ref.slice('@draft:'.length);

/** Every kind can be proposed — an educational resource too (with its link, kind and time). */
export const PROPOSABLE_TYPES: NodeType[] = [...TYPE_ORDER];

/** The kinds of educational resource (conceptVocabulary.json "mediaTypes"). */
export const MEDIA_TYPES: string[] = vocab.mediaTypes;

export interface DraftRelation {
  /** Stable while editing (list keys); the exported id comes from the order */
  key: string;
  /** NEW_CONCEPT, a confirmed concept's id, another draft (draftRef), or a concept of an open proposal */
  source: string;
  target: string;
  relationship: string;
  /** How the two concepts connect (Markdown + LaTeX) — shown on the relation's card */
  description?: string;
  /** A derivation of one from the other (Markdown + LaTeX) */
  derivation?: string;
  /** What the relation holds under, when it doesn't always — words, each may point to a confirmed concept */
  assumes?: DraftAssumption[];
  /**
   * Set when the relation is a new kind ("Other…"): `relationship` is then
   * its phrase, and this the category it goes in (relationTypes.ts).
   */
  newCategory?: string;
  /** With a learning goal at one end: how central and how broad the goal is for the other end, 1–10 */
  importance?: number;
  generality?: number;
}

/**
 * A picture as the form edits it: one already in the repository (`file`), or
 * a new one (`data`, a data: URL, kept in this browser until it's proposed).
 */
export interface DraftFigure {
  /** Stable while editing (list keys, the picture's place in browser storage) */
  key: string;
  file?: string;
  data?: string;
  /** What the new picture was called, for its file name */
  name?: string;
  alt: string;
  caption: string;
  credit: string;
}

/** A representation as the form edits it: every field there, empty until filled in. */
export interface DraftRepresentation {
  name: string;
  equation: string;
  /** What it says, in plain words */
  plain: string;
  variables: EquationVariable[];
}

/** A mathematical expression as the form edits it: both fields there, empty until filled in. */
export interface DraftExpression {
  tex: string;
  note: string;
  plain: string;
  variables: EquationVariable[];
}

/** One assumption in the editor: its words, more detail, and (optionally) the concept it is. */
export interface DraftAssumption {
  label: string;
  description: string;
  /** A confirmed concept this assumption is */
  concept?: string;
}

export interface Draft {
  /** 3: importance on the 1–10 scale, equations with variables and representations */
  version: 3;
  /** Random, fixed for the draft's life: keeps ids unique however the label changes */
  suffix: string;
  /** Set for an edit: the confirmed concept being changed */
  editOf?: string;
  label: string;
  type: NodeType | '';
  description: string;
  domains: string[];
  /** LaTeX, for equations only: the main form, its variables, and other ways of writing it */
  equation: string;
  /** The equation in plain words */
  equationPlain: string;
  variables: EquationVariable[];
  representations: DraftRepresentation[];
  /** Mathematical objects and methods: formulas that show how it works (name optional) */
  formulas: DraftRepresentation[];
  /** Educational resources: where it is, what kind it is, how long it takes (free text, a range fits) and who it works for */
  link: string;
  mediaType: string;
  /** What kind it is, in the proposer's words, when mediaType is "other" */
  mediaTypeOther: string;
  estimatedTime: string;
  readingTime: string;
  listeningTime: string;
  accessibility: string;
  /** Its access assessment (Decision 64): the kind of resource, an answer per question, how it was assessed */
  accessFormat: string;
  accessStatus: string;
  accessAnswers: Record<string, string>;
  /** What it takes for granted, in words — each may point to a confirmed concept; no line on the map */
  assumes: DraftAssumption[];
  /** Pictures of it, on its card and page */
  figures: DraftFigure[];
  /** Its tags, in two layers (src/data/tags.ts): the role it plays, how it's represented */
  tags: { semantic: string[]; representation: string[] };
  /** How it's written: LaTeX, each with an optional note on where that form applies */
  expressions: DraftExpression[];
  /**
   * Its atlas page, in Markdown + LaTeX (lib/pageText.ts) — one text per depth, depth 1 first. null: the
   * page is left as it is (an edit that doesn't touch it, until it's loaded).
   */
  page: string[] | null;
  /** How many depths the page had when the edit started (0 for a new concept) */
  pageBefore: number;
  /** 1–10, the size of its circle; left out = the curator decides */
  generality?: number;
  /** 1–10, how far out it stays visible; left out = the curator decides */
  importance?: number;
  /** New relations */
  relations: DraftRelation[];
  /** Edit only: ids of the concept's confirmed relations to remove */
  removals: string[];
  evidence: Evidence[];
  author: string;
  createdAt: string;
}

/** What a draft is checked and exported against. */
export interface DraftContext {
  confirmed: ConceptGraph;
  /** Every draft in this browser, this one included */
  drafts: Draft[];
  /** Other people's open proposals */
  proposals: Proposal[];
  /** Inside a personal map: a new concept may stand alone there. The atlas needs it connected. */
  personalMap?: boolean;
}

const randomSuffix = (random: () => number) =>
  Math.floor(random() * 36 ** 4)
    .toString(36)
    .padStart(4, '0');

export function newDraft(random: () => number = Math.random, now = new Date()): Draft {
  return {
    version: 3,
    suffix: randomSuffix(random),
    label: '',
    type: '',
    description: '',
    domains: [],
    equation: '',
    equationPlain: '',
    variables: [],
    representations: [],
    formulas: [],
    link: '',
    mediaType: '',
    mediaTypeOther: '',
    estimatedTime: '',
    readingTime: '',
    listeningTime: '',
    accessibility: '',
    accessFormat: '',
    accessStatus: '',
    accessAnswers: {},
    assumes: [],
    figures: [],
    tags: { semantic: [], representation: [] },
    expressions: [],
    page: [],
    pageBefore: 0,
    relations: [],
    removals: [],
    evidence: [],
    author: '',
    createdAt: now.toISOString(),
  };
}

/** A draft that edits a confirmed concept: the same form, filled in from it. */
export function newEditDraft(node: GraphNode, random: () => number = Math.random, now = new Date()): Draft {
  const attrs = node.attrs as unknown as Record<string, unknown>;
  const domain = typeof attrs.domain === 'string' ? attrs.domain : '';
  return {
    ...newDraft(random, now),
    editOf: node.id,
    label: node.label,
    type: node.type,
    description: typeof attrs.description === 'string' ? attrs.description : '',
    link: typeof attrs.link === 'string' ? attrs.link : '',
    mediaType: typeof attrs.mediaType === 'string' ? attrs.mediaType : '',
    mediaTypeOther: typeof attrs.mediaTypeOther === 'string' ? attrs.mediaTypeOther : '',
    estimatedTime: typeof attrs.estimatedTime === 'string' ? attrs.estimatedTime : '',
    readingTime: typeof attrs.readingTime === 'string' ? attrs.readingTime : '',
    listeningTime: typeof attrs.listeningTime === 'string' ? attrs.listeningTime : '',
    accessibility: typeof attrs.accessibility === 'string' ? attrs.accessibility : '',
    ...(() => {
      const access = attrs.access as ResourceAccess | undefined;
      return access
        ? { accessFormat: access.format, accessStatus: access.status, accessAnswers: { ...access.answers } }
        : { accessFormat: FORMAT_FROM_MEDIA[attrs.mediaType as string] ?? '' };
    })(),
    equationPlain: typeof attrs.plain === 'string' ? attrs.plain : '',
    domains: domain ? domain.split(' / ').map((d) => d.trim()) : [],
    equation: typeof attrs.equation === 'string' ? attrs.equation : '',
    variables: Array.isArray(attrs.variables) ? (attrs.variables as EquationVariable[]).map((v) => ({ ...v })) : [],
    representations: Array.isArray(attrs.representations)
      ? (attrs.representations as (EquationRepresentation | string)[]).map(toDraftRepresentation)
      : [],
    formulas: Array.isArray(attrs.formulas)
      ? (attrs.formulas as Formula[]).map((f) => toDraftRepresentation({ ...f, name: f.name ?? '' }))
      : [],
    assumes: (node.assumes ?? []).map((a) => ({
      label: a.label ?? '',
      description: a.description ?? '',
      ...(a.concept ? { concept: a.concept } : {}),
    })),
    figures: (node.figures ?? []).map((f, i) => ({
      key: `f${i + 1}`,
      file: f.file,
      alt: f.alt,
      caption: f.caption ?? '',
      credit: f.credit,
    })),
    tags: { semantic: [...(node.tags?.semantic ?? [])], representation: [...(node.tags?.representation ?? [])] },
    expressions: (node.expressions ?? []).map((x) => ({
      tex: x.tex,
      note: x.note ?? '',
      plain: x.plain ?? '',
      variables: (x.variables ?? []).map((v) => ({ ...v })),
    })),
    // The page stays as it is until the editor loads it (DraftEditor's "Edit the page").
    page: null,
    pageBefore: 0,
    ...(node.generality !== undefined ? { generality: node.generality } : {}),
    ...(node.importance !== undefined ? { importance: node.importance } : {}),
  };
}

/** "Jeans scale (λ_J)" → "jeans_scale_j" — snake_case, ASCII, at most 40 characters. */
export function slugify(label: string): string {
  const slug = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const cut = slug.length > 40 ? slug.slice(0, 40).replace(/_[^_]*$/, '') || slug.slice(0, 40) : slug;
  return cut || 'concept';
}

/** The concept's id: the edited one's, or a slug of the label plus the draft's suffix, `jeans_scale_k3f9`. */
export const conceptId = (d: Draft): string => d.editOf ?? `${slugify(d.label)}_${d.suffix}`;

/** The id the draft's proposal will have — what other proposals list in `dependsOn`. */
export const proposalId = (d: Draft): string =>
  d.editOf ? `proposal-edit-${d.editOf.replaceAll('_', '-')}-${d.suffix}` : `proposal-${conceptId(d).replaceAll('_', '-')}`;

/** Where the draft's concept sits on the map: its ghost, or the confirmed concept it edits. */
export const mapId = (d: Draft): string => d.editOf ?? draftRef(d.suffix);

export const proposalTitle = (d: Draft): string =>
  d.editOf ? `Edit ${d.label.trim() || d.editOf}` : `Add ${d.label.trim() || 'a new concept'}`;

const clamp = (v: number, max: number) => Math.min(max, Math.max(1, Math.round(v)));
const inRange = (v: number, max: number) => Number.isInteger(v) && v >= 1 && v <= max;
const EQUATION_ONLY = ['equation', 'variables', 'conditions', 'representations'];
const MATHEMATICAL_ONLY = ['formulas'];
/** A resource's fields the form edits, and the ones it keeps (a curated rating) */
const RESOURCE_EDITED = ['link', 'mediaType', 'mediaTypeOther', 'estimatedTime', 'readingTime', 'listeningTime', 'accessibility', 'access'];
const RESOURCE_ONLY = ['rating', 'reviewCount'];

/** A stored representation (or, before representations had formulas, just its name) as the form edits it. */
const toDraftRepresentation = (r: EquationRepresentation | string): DraftRepresentation =>
  typeof r === 'string'
    ? { name: r, equation: '', plain: '', variables: [] }
    : { name: r.name, equation: r.equation ?? '', plain: r.plain ?? '', variables: (r.variables ?? []).map((v) => ({ ...v })) };

/** Variables with both a symbol and a meaning; rows left completely empty are dropped. */
/** The longest a depth of a page may be. */
export const PAGE_MAX = 100_000;

/** Expressions with LaTeX, trimmed; words or variables without LaTeX are left out (draftProblems says so). */
export function cleanExpressions(list: DraftExpression[]): MathExpression[] {
  return list.flatMap((x) => {
    const tex = x.tex.trim(), note = x.note.trim(), plain = x.plain.trim();
    const variables = cleanVariables(x.variables);
    return tex
      ? [{ tex, ...(note ? { note } : {}), ...(plain ? { plain } : {}), ...(variables.length ? { variables } : {}) }]
      : [];
  });
}

/**
 * The assumptions as they're exported: trimmed, empty ones dropped, each
 * listed once (the same concept, or the same words).
 */
export function cleanAssumptions(list: DraftAssumption[]): Assumption[] {
  const seen = new Set<string>();
  const out: Assumption[] = [];
  for (const a of list) {
    const label = a.label.trim(), description = a.description.trim(), concept = a.concept?.trim();
    if (!label && !concept) continue;
    const key = concept ? `concept:${concept}` : `text:${label.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...(label ? { label } : {}), ...(description ? { description } : {}), ...(concept ? { concept } : {}) });
  }
  return out;
}

const cleanVariables = (vs: EquationVariable[]): EquationVariable[] =>
  vs
    .map((v) => ({ symbol: v.symbol.trim(), meaning: v.meaning.trim(), plain: v.plain?.trim() ?? '' }))
    .filter((v) => v.symbol || v.meaning || v.plain)
    .map(({ plain, ...v }) => (plain ? { ...v, plain } : v));

/** Representations as stored: a name, and a formula and variables when there are any. */
const cleanRepresentations = (rs: DraftRepresentation[]): EquationRepresentation[] =>
  rs
    .map((r) => ({ name: r.name.trim(), equation: r.equation.trim(), plain: r.plain.trim(), variables: cleanVariables(r.variables) }))
    .filter((r) => r.name || r.equation || r.plain || r.variables.length)
    .map((r) => ({
      name: r.name,
      ...(r.equation ? { equation: r.equation } : {}),
      ...(r.plain ? { plain: r.plain } : {}),
      ...(r.variables.length ? { variables: r.variables } : {}),
    }));

/** A mathematical concept's formulas as stored: the formula, its name and variables when given. */
const cleanFormulas = (fs: DraftRepresentation[]) =>
  fs
    .map((f) => ({ name: f.name.trim(), equation: f.equation.trim(), plain: f.plain.trim(), variables: cleanVariables(f.variables) }))
    .filter((f) => f.name || f.equation || f.plain || f.variables.length)
    .map((f) => ({
      ...(f.name ? { name: f.name } : {}),
      equation: f.equation,
      ...(f.plain ? { plain: f.plain } : {}),
      ...(f.variables.length ? { variables: f.variables } : {}),
    }));

/** `next` with its keys in `base`'s order (new keys last), so an edit's diff shows only what changed. */
function inOrderOf<T extends object>(base: object | undefined, next: T): T {
  if (!base) return next;
  const out: Record<string, unknown> = {};
  const n = next as Record<string, unknown>;
  for (const k of Object.keys(base)) if (k in n) out[k] = n[k];
  for (const k of Object.keys(n)) if (!(k in out)) out[k] = n[k];
  return out as T;
}

/**
 * The concept as it would be merged, under `id`. An edit starts from the
 * confirmed concept, so fields the form doesn't show (equation conditions,
 * epistemic status) are kept.
 */
export function draftNode(d: Draft, confirmed: ConceptGraph, id = conceptId(d)): GraphNode {
  const label = d.label.trim();
  const description = d.description.trim();
  const domain = d.domains.length ? d.domains.join(' / ') : undefined;
  const type = d.type || 'property';
  const base = d.editOf ? confirmed.nodes.find((n) => n.id === d.editOf) : undefined;
  const {
    importance: _i,
    generality: _g,
    assumes: _a,
    figures: _f,
    tags: _t,
    expressions: _x,
    attrs: baseAttrs,
    ...rest
  } = base ?? ({} as Partial<GraphNode>);
  void [_i, _g, _a, _f, _t, _x];
  const kept = Object.fromEntries(
    Object.entries((baseAttrs ?? {}) as Record<string, unknown>).filter(
      // What the form edits comes from the draft; the rest (conditions, a curated rating) is kept.
      ([k]) =>
        !['description', 'domain', 'equation', 'plain', 'variables', 'representations', 'formulas', ...RESOURCE_EDITED].includes(k) &&
        (type === 'equation' || !EQUATION_ONLY.includes(k)) &&
        (isMathematical(type) || !MATHEMATICAL_ONLY.includes(k)) &&
        (type === 'resource' || !RESOURCE_ONLY.includes(k)),
    ),
  );
  const scales = {
    ...(d.importance !== undefined ? { importance: d.importance } : {}),
    ...(d.generality !== undefined ? { generality: d.generality } : {}),
  };
  const assumes = cleanAssumptions(d.assumes);
  const figures = draftFigures(d, id).map((x) => x.figure);
  // Learning goals, resources and fluff make no physical claim: no tags, no expressions.
  const characterised = !UNCHARACTERISED_TYPES.includes(type);
  const tags = characterised ? cleanTags(d.tags) : undefined;
  const expressions = characterised ? cleanExpressions(d.expressions) : [];
  const head = {
    ...rest,
    id,
    label,
    type,
    ...scales,
    ...(tags ? { tags } : {}),
    ...(assumes.length ? { assumes } : {}),
    ...(figures.length ? { figures } : {}),
    ...(expressions.length ? { expressions } : {}),
  };
  const attrs =
    type === 'equation'
      ? {
          description,
          equation: d.equation.trim(),
          ...(d.equationPlain.trim() ? { plain: d.equationPlain.trim() } : {}),
          variables: cleanVariables(d.variables),
          conditions: [],
          representations: cleanRepresentations(d.representations),
          ...kept,
          ...(domain ? { domain } : {}),
        }
      : type === 'resource'
        ? {
            ...(description ? { description } : {}),
            link: d.link.trim(),
            mediaType: d.mediaType,
            ...(d.mediaType === 'other' && d.mediaTypeOther.trim() ? { mediaTypeOther: d.mediaTypeOther.trim() } : {}),
            ...Object.fromEntries(
              (['estimatedTime', 'readingTime', 'listeningTime', 'accessibility'] as const)
                .map((k) => [k, d[k].trim()] as const)
                .filter(([, v]) => v),
            ),
            ...(() => {
              const access = cleanAccess(d.accessFormat, d.accessStatus, d.accessAnswers);
              return access ? { access } : {};
            })(),
            ...kept,
          }
      : type === 'learning_goal'
        ? { description }
        : isMathematical(type)
          ? (() => {
              const formulas = cleanFormulas(d.formulas);
              return { description, ...(formulas.length ? { formulas } : {}), ...kept, ...(domain ? { domain } : {}) };
            })()
          : { description, ...(domain ? { domain } : {}) };
  return inOrderOf(base, { ...head, attrs: inOrderOf(baseAttrs, attrs) }) as GraphNode;
}

/**
 * The draft's relations with their ends resolved by `end` (null = the end is
 * gone, e.g. a discarded draft — that relation is skipped).
 */
function edgesWith(d: Draft, end: (ref: string) => string | null, prefix: string): GraphEdge[] {
  const out: GraphEdge[] = [];
  d.relations.forEach((r, i) => {
    const source = end(r.source);
    const target = end(r.target);
    if (!source || !target) return;
    const description = r.description?.trim();
    const derivation = r.derivation?.trim();
    const assumes = cleanAssumptions(r.assumes ?? []);
    out.push({
      id: `${prefix}_e${i + 1}`,
      source,
      target,
      relationship: r.newCategory !== undefined ? otherRelation(r.relationship) : r.relationship,
      ...(description ? { description } : {}),
      ...(derivation ? { derivation } : {}),
      ...(assumes.length ? { assumes } : {}),
      ...(r.importance !== undefined ? { importance: r.importance } : {}),
      ...(r.generality !== undefined ? { generality: r.generality } : {}),
    });
  });
  return out;
}

const otherDraft = (ref: string, ctx: DraftContext) => ctx.drafts.find((x) => x.suffix === refSuffix(ref));

/** Relation ids: a new concept's own id is unique; an edit adds the suffix, so two edits of one concept never collide. */
const edgePrefix = (d: Draft) => (d.editOf ? `${d.editOf}_${d.suffix}` : conceptId(d));

/** The relations as they would be merged. */
export function draftEdges(d: Draft, ctx: DraftContext): GraphEdge[] {
  return edgesWith(
    d,
    (ref) => {
      if (ref === NEW_CONCEPT) return conceptId(d);
      if (!isDraftRef(ref)) return ref;
      const other = otherDraft(ref, ctx);
      return other ? conceptId(other) : null;
    },
    edgePrefix(d),
  );
}

/** Relation ends that aren't on the map yet: other drafts and other people's proposals. */
function pendingEnds(d: Draft, ctx: DraftContext): { ref: string; proposal: string; title: string }[] {
  const confirmed = new Set(ctx.confirmed.nodes.map((n) => n.id));
  const out = new Map<string, { ref: string; proposal: string; title: string }>();
  for (const r of d.relations)
    for (const ref of [r.source, r.target]) {
      if (ref === NEW_CONCEPT || confirmed.has(ref)) continue;
      if (isDraftRef(ref)) {
        const other = otherDraft(ref, ctx);
        if (other) out.set(ref, { ref, proposal: proposalId(other), title: proposalTitle(other) });
      } else {
        const p = ctx.proposals.find((x) => x.nodes.some((n) => n.id === ref));
        if (p) out.set(ref, { ref, proposal: p.id, title: p.title });
      }
    }
  return [...out.values()];
}

/** The proposals this draft depends on (their ids and titles), in a stable order. */
export function draftDependencies(d: Draft, ctx: DraftContext): { id: string; title: string }[] {
  const seen = new Map(pendingEnds(d, ctx).map((e) => [e.proposal, e.title]));
  return [...seen].sort(([a], [b]) => a.localeCompare(b)).map(([id, title]) => ({ id, title }));
}

/** The draft and every draft it's connected to, directly or through another: a personal map saves them together. */
export function draftGroup(d: Draft, ctx: DraftContext): Draft[] {
  const group = [d];
  for (const x of group)
    for (const r of x.relations)
      for (const ref of [r.source, r.target]) {
        const other = isDraftRef(ref) ? otherDraft(ref, ctx) : undefined;
        if (other && !group.some((g) => g.suffix === other.suffix)) group.push(other);
      }
  return group;
}

/** What the map draws for one draft. */
export interface DraftShape {
  key: string;
  /** A new concept's ghost, under draftRef(suffix) */
  ghost?: GraphNode;
  /** No kind chosen yet: the ghost is drawn neutral */
  untyped: boolean;
  /** An edit: the confirmed concept it changes, and how it would look */
  subjectId?: string;
  subject?: GraphNode;
  /** Relations, with map ids at both ends (ghosts are draftRef ids) */
  edges: GraphEdge[];
  /** Confirmed relations it would remove */
  removals: string[];
}

/**
 * What the map draws for a draft. A ghost is drawn mid-sized until the
 * proposer sets generality, so it's easy to find and grab; that default is
 * display only and isn't exported.
 */
export function draftShape(d: Draft, ctx: DraftContext): DraftShape {
  const own = mapId(d);
  const edges = edgesWith(
    d,
    (ref) => {
      if (ref === NEW_CONCEPT) return own;
      if (!isDraftRef(ref)) return ref;
      const other = otherDraft(ref, ctx);
      return other ? mapId(other) : null;
    },
    `${own}|${d.suffix}`,
  );
  const shown = {
    ...draftNode(d, ctx.confirmed, own),
    label: d.label.trim() || (d.editOf ? d.editOf : 'New concept'),
    generality: clamp(d.generality ?? 5, GENERALITY_MAX),
    importance: clamp(d.importance ?? 6, IMPORTANCE_MAX),
  } as GraphNode;
  return d.editOf
    ? { key: d.suffix, subjectId: d.editOf, subject: shown, untyped: false, edges, removals: d.removals }
    : { key: d.suffix, ghost: shown, untyped: !d.type, edges, removals: [] };
}

/**
 * Everything the map draws of a draft: the concept's name, kind, size and
 * zoom depth and what it assumes, its relations and removals. A description,
 * equation, page or note never shows on the map, so it isn't here.
 */
export function shapeSignature(s: DraftShape): string {
  const node = (n?: GraphNode) =>
    n ? [n.id, n.label, n.type, n.generality ?? '', n.importance ?? '', assumedConceptIds(n).join(',')].join('\u0001') : '';
  const edges = s.edges.map((e) => [e.id, e.source, e.target, e.relationship].join('\u0001')).join('\u0002');
  return [s.key, s.untyped, s.subjectId ?? '', node(s.ghost), node(s.subject), edges, s.removals.join(',')].join('\u0003');
}

/**
 * The drafts' shapes for the map, reusing `prev`'s where nothing the map draws
 * changed (shapeSignature) — and `prev` itself when none did. Typing a
 * description then leaves the map's input as it was, and the map does no work.
 */
export function stableShapes(prev: DraftShape[], next: DraftShape[]): DraftShape[] {
  const before = new Map(prev.map((s) => [s.key, s]));
  const out = next.map((s) => {
    const old = before.get(s.key);
    return old && shapeSignature(old) === shapeSignature(s) ? old : s;
  });
  return out.length === prev.length && out.every((s, i) => s === prev[i]) ? prev : out;
}

/** The draft's page as a proposal carries it — null when the page isn't part of it. */
export function draftPage(d: Draft, id = conceptId(d)): ProposedPage | null {
  if (d.page === null) return null;
  const depths = d.page.map((s) => s.replace(/\r\n/g, '\n').trim());
  if (depths.length === 0 && d.pageBefore === 0) return null;
  return { concept: id, depths, ...(d.pageBefore ? { replaces: d.pageBefore } : {}) };
}

/** A depth's file. */
export const pageFile = (concept: string, depth: number) => `content/pages/${concept}/depth-${depth}.md`;

/** What an "Other…" relation is: a type the vocabulary has, when its words name one, or the new phrase. */
const otherRelation = (raw: string) => knownRelationType(raw) ?? relationPhrase(raw);

/** The relation types a personal map has of its own: the ones its relations carry a category for. */
export function mapRelationTypes(ctx: DraftContext): ProposedRelationType[] {
  if (!ctx.personalMap) return [];
  const own = new Map(
    ctx.confirmed.edges.flatMap((e) => (e.category && !normalizeRelationship(e.relationship) ? [[e.relationship, e.category] as const] : [])),
  );
  return [...own].map(([type, category]) => ({ type, category })).sort((a, b) => a.type.localeCompare(b.type));
}

/** The relation types outside the vocabulary the draft's relations use, each once: "Other…" ones, and in a personal map its own. */
export function draftRelationTypes(d: Draft, ctx: DraftContext): ProposedRelationType[] {
  const own = new Map(mapRelationTypes(ctx).map((t) => [t.type, t.category]));
  const out = new Map<string, ProposedRelationType>();
  for (const r of d.relations) {
    const type = relationPhrase(r.relationship);
    const category = own.get(type) ?? r.newCategory;
    if (type && category !== undefined && !knownRelationType(type) && !out.has(type)) out.set(type, { type, category });
  }
  return [...out.values()];
}

/** The extension a picture's data: URL holds, if it's one the atlas takes. */
const dataExt = (data: string): FigureExt | null => {
  const mime = /^data:([^;,]+)/.exec(data)?.[1];
  return (Object.entries(FIGURE_TYPES).find(([, m]) => m === mime)?.[0] as FigureExt | undefined) ?? null;
};

/**
 * The draft's pictures as the concept will carry them: a kept one keeps its
 * file; a new one gets a file in the concept's folder, named after what it was
 * called (made unique), and its bytes to upload.
 */
export function draftFigures(d: Draft, id = conceptId(d)): { figure: Figure; upload?: FigureUpload }[] {
  const taken = new Set(d.figures.flatMap((f) => (f.file ? [f.file] : [])));
  return d.figures.flatMap((f) => {
    const caption = f.caption.trim();
    const text = { alt: f.alt.trim(), ...(caption ? { caption } : {}), credit: f.credit.trim() };
    if (f.file) return [{ figure: { file: f.file, ...text } }];
    const ext = f.data ? dataExt(f.data) : null;
    if (!f.data || !ext) return [];
    const slug = figureSlug(f.name ?? '');
    let file = `${id}/${slug}.${ext}`;
    for (let n = 2; taken.has(file); n++) file = `${id}/${slug}-${n}.${ext}`;
    taken.add(file);
    return [{ figure: { file, ...text }, upload: { path: figurePath(file), data: f.data.slice(f.data.indexOf(',') + 1) } }];
  });
}

/** The new pictures the proposal brings, to write into its pull request. */
export const draftUploads = (d: Draft): FigureUpload[] => draftFigures(d).flatMap((x) => (x.upload ? [x.upload] : []));

export function draftProposal(d: Draft, ctx: DraftContext): Proposal {
  const id = conceptId(d);
  const node = draftNode(d, ctx.confirmed, id);
  const deps = draftDependencies(d, ctx).map((x) => x.id);
  const page = draftPage(d, id);
  const relationTypes = draftRelationTypes(d, ctx);
  return {
    id: proposalId(d),
    title: proposalTitle(d),
    state: 'open',
    author: { name: d.author.trim() || 'Anonymous' },
    createdAt: d.createdAt,
    evidence: d.evidence.map((e) => ({ kind: e.kind, ref: e.ref.trim(), ...(e.note?.trim() ? { note: e.note.trim() } : {}) })),
    nodes: d.editOf ? [] : [node],
    ...(d.editOf ? { edits: [node] } : {}),
    edges: draftEdges(d, ctx),
    ...(d.removals.length ? { removals: [...d.removals] } : {}),
    ...(page ? { pages: [page] } : {}),
    ...(relationTypes.length ? { relationTypes } : {}),
    ...(deps.length ? { dependsOn: deps } : {}),
  };
}

/** The proposals the other drafts would become — what this one's dependencies are checked against. */
const otherProposals = (d: Draft, ctx: DraftContext) => [
  ...ctx.proposals,
  ...ctx.drafts.filter((x) => x.suffix !== d.suffix).map((x) => draftProposal(x, ctx)),
];

export type DraftField =
  | 'label'
  | 'type'
  | 'description'
  | 'equation'
  | 'variables'
  | 'representations'
  | 'formulas'
  | 'assumes'
  | 'figures'
  | 'expressions'
  | 'link'
  | 'mediaType'
  | 'mediaTypeOther'
  | 'time'
  | 'access'
  | 'page'
  | 'generality'
  | 'importance'
  | 'relations'
  | 'evidence'
  | 'other';

export interface DraftProblem {
  field: DraftField;
  /** For a relation or evidence row */
  index?: number;
  message: string;
}

/** For an edit: does it change anything at all? */
export function editChanges(d: Draft, confirmed: ConceptGraph) {
  const before = confirmed.nodes.find((n) => n.id === d.editOf);
  return before ? nodeChanges(before, draftNode(d, confirmed)) : [];
}

/** What stops the draft from being exported, in words a proposer can act on. */
export function draftProblems(d: Draft, ctx: DraftContext): DraftProblem[] {
  const out: DraftProblem[] = [];
  if (!d.label.trim()) out.push({ field: 'label', message: 'Give the concept a name.' });
  if (!d.type) out.push({ field: 'type', message: 'Choose what kind of concept it is.' });
  if (!d.description.trim())
    out.push({
      field: 'description',
      message: d.type === 'resource' ? 'Say in a sentence or two what the resource covers.' : 'Describe the concept in a sentence or two.',
    });
  if (d.type === 'resource') {
    if (!/^https?:\/\/\S+\.\S+/.test(d.link.trim()))
      out.push({ field: 'link', message: 'Give the address of the resource (starting with https://).' });
    if (!MEDIA_TYPES.includes(d.mediaType)) out.push({ field: 'mediaType', message: 'Choose what kind of resource it is.' });
    else if (d.mediaType === 'other' && !d.mediaTypeOther.trim())
      out.push({ field: 'mediaTypeOther', message: 'Say what kind of resource it is — a podcast, a game, a worksheet…' });
    if (![d.estimatedTime, d.readingTime, d.listeningTime].some((t) => t.trim()))
      out.push({ field: 'time', message: 'Say roughly how long it takes — a time or a range, or the reading or listening time.' });
    if (!isAccessFormat(d.accessFormat))
      out.push({ field: 'access', message: 'Access: choose what kind of resource it is, so the right questions are asked.' });
    else {
      const left = unansweredAccess(d.accessFormat, d.accessAnswers).length;
      if (left)
        out.push({
          field: 'access',
          message: `Access: answer every question (${left} left). Choose Not sure where you can't tell, or Doesn't apply.`,
        });
    }
    if (!isAccessStatus(d.accessStatus))
      out.push({ field: 'access', message: 'Access: say how the answers were established: self-reported, checked or user-tested.' });
  }
  if (d.type === 'equation') {
    if (!d.equation.trim()) out.push({ field: 'equation', message: 'Write the equation.' });
    const halfFilled = (vs: EquationVariable[]) => cleanVariables(vs).some((v) => !v.symbol || !v.meaning);
    if (halfFilled(d.variables))
      out.push({ field: 'variables', message: 'Give every variable both its symbol and what it stands for.' });
    d.representations.forEach((r, index) => {
      if (!r.name.trim() && (r.equation.trim() || cleanVariables(r.variables).length))
        out.push({ field: 'representations', index, message: `Name representation ${index + 1} — what is this form called?` });
      if (halfFilled(r.variables))
        out.push({
          field: 'representations',
          index,
          message: `In representation ${index + 1}, give every variable both its symbol and what it stands for.`,
        });
    });
  }
  if (isMathematical(d.type))
    d.formulas.forEach((f, index) => {
      if (!f.equation.trim() && (f.name.trim() || cleanVariables(f.variables).length))
        out.push({ field: 'formulas', index, message: `Write formula ${index + 1} in LaTeX.` });
      if (cleanVariables(f.variables).some((v) => !v.symbol || !v.meaning))
        out.push({
          field: 'formulas',
          index,
          message: `In formula ${index + 1}, give every variable both its symbol and what it stands for.`,
        });
    });
  if (d.type && !UNCHARACTERISED_TYPES.includes(d.type))
    d.expressions.forEach((x, index) => {
      if (!x.tex.trim() && (x.note.trim() || x.plain.trim() || cleanVariables(x.variables).length))
        out.push({ field: 'expressions', index, message: `Write expression ${index + 1} in LaTeX, or remove it.` });
      if (cleanVariables(x.variables).some((v) => !v.symbol || !v.meaning))
        out.push({
          field: 'expressions',
          index,
          message: `In expression ${index + 1}, give every variable both its symbol and what it stands for.`,
        });
    });
  const confirmedIds = new Set(ctx.confirmed.nodes.map((n) => n.id));
  (d.page ?? []).forEach((source, index) => {
    if (!source.trim())
      out.push({ field: 'page', index, message: `Depth ${index + 1} of the page is empty — write it, or remove it.` });
    else if (source.length > PAGE_MAX)
      out.push({ field: 'page', index, message: `Depth ${index + 1} is very long — split it, or keep it under ${PAGE_MAX / 1000}k characters.` });
    else {
      const { blocks, problems } = parsePage(source);
      for (const p of problems) out.push({ field: 'page', index, message: `Depth ${index + 1}, ${p}` });
      for (const to of pageLinkTargets(blocks))
        if ('concept' in to && !confirmedIds.has(to.concept))
          out.push({ field: 'page', index, message: `Depth ${index + 1} links to “${to.concept}”, which isn't a concept on the map.` });
        else if ('relation' in to && !ctx.confirmed.edges.some((e) => e.id === to.relation))
          out.push({ field: 'page', index, message: `Depth ${index + 1} links to the relation “${to.relation}”, which isn't on the map.` });
    }
  });
  d.assumes.forEach((a, index) => {
    const label = a.label.trim();
    if (!label && !a.concept && a.description.trim())
      out.push({ field: 'assumes', index, message: `Give assumption ${index + 1} a name — a few words for what's assumed.` });
    if (!a.concept) return;
    if (a.concept === d.editOf) out.push({ field: 'assumes', index, message: "A concept can't assume itself." });
    else if (!confirmedIds.has(a.concept))
      out.push({
        field: 'assumes',
        index,
        message: `Assumption ${index + 1} points to “${a.concept}”, which isn't on the map any more — unlink it.`,
      });
  });
  d.figures.forEach((f, index) => {
    const n = index + 1;
    if (!f.file && (!f.data || !dataExt(f.data)))
      out.push({ field: 'figures', index, message: `Picture ${n} isn't a PNG, JPEG, WebP or GIF — remove it and add another.` });
    else if (f.data && (f.data.length - f.data.indexOf(',') - 1) * 0.75 > FIGURE_MAX_BYTES)
      out.push({ field: 'figures', index, message: `Picture ${n} is larger than ${FIGURE_MAX_BYTES / 1_000_000} MB.` });
    if (!f.alt.trim())
      out.push({ field: 'figures', index, message: `Describe what picture ${n} shows, for people who can't see it.` });
    if (!f.credit.trim())
      out.push({ field: 'figures', index, message: `Say where picture ${n} is from and under what licence.` });
  });
  if (d.figures.length > MAX_FIGURES)
    out.push({ field: 'figures', message: `A concept carries at most ${MAX_FIGURES} pictures.` });
  if (d.generality !== undefined && !inRange(d.generality, GENERALITY_MAX))
    out.push({ field: 'generality', message: `Generality is a whole number from 1 to ${GENERALITY_MAX}.` });
  if (d.importance !== undefined && !inRange(d.importance, IMPORTANCE_MAX))
    out.push({ field: 'importance', message: `Importance is a whole number from 1 to ${IMPORTANCE_MAX}.` });
  if (!ctx.personalMap && !d.editOf && d.relations.length === 0)
    out.push({ field: 'relations', message: 'Connect the concept to at least one concept on the map.' });
  // A page written on the page (Decision 49) is a change of its own.
  if (d.editOf && !editChanges(d, ctx.confirmed).length && !d.relations.length && !d.removals.length && !draftPage(d))
    out.push({ field: 'other', message: 'Change something — a field, a new relation, a relation to remove, or its page.' });
  const known = new Set([
    NEW_CONCEPT,
    ...ctx.confirmed.nodes.map((n) => n.id),
    ...ctx.proposals.flatMap((p) => p.nodes.map((n) => n.id)),
    ...ctx.drafts.filter((x) => x.suffix !== d.suffix && !x.editOf).map((x) => draftRef(x.suffix)),
  ]);
  const categories = RELATION_CATEGORIES.map((c) => c.key);
  const newTypes = new Map<string, string>();
  const ownTypes = new Set(mapRelationTypes(ctx).map((t) => t.type));
  const kindOf = (ref: string): NodeType | '' | undefined =>
    ref === NEW_CONCEPT || ref === d.editOf
      ? d.type
      : (ctx.confirmed.nodes.find((x) => x.id === ref) ??
          ctx.proposals.flatMap((p) => p.nodes).find((x) => x.id === ref) ??
          ctx.drafts.find((x) => draftRef(x.suffix) === ref))?.type;
  d.relations.forEach((r, index) => {
    const n = index + 1;
    const ruled = relationRuleProblem(
      r.newCategory !== undefined ? otherRelation(r.relationship) : (normalizeRelationship(r.relationship) ?? r.relationship),
      kindOf(r.source),
      kindOf(r.target),
    );
    if (ruled) out.push({ field: 'relations', index, message: `Relation ${n}: ${ruled}` });
    if (!known.has(r.source) || !known.has(r.target))
      out.push({
        field: 'relations',
        index,
        message: `Relation ${n} points at a concept that's no longer proposed — remove it.`,
      });
    if (r.newCategory !== undefined && !knownRelationType(r.relationship) && !ownTypes.has(relationPhrase(r.relationship))) {
      for (const message of relationTypeProblems({ type: r.relationship, category: r.newCategory }, Object.keys(EDGE_SENTENCE_TEMPLATES), categories))
        out.push({ field: 'relations', index, message: `Relation ${n}: ${message}` });
      const phrase = relationPhrase(r.relationship);
      if (phrase && newTypes.has(phrase) && newTypes.get(phrase) !== r.newCategory)
        out.push({ field: 'relations', index, message: `Relation ${n}: "${phrase}" is in another kind on an earlier relation — give it one kind.` });
      newTypes.set(phrase, r.newCategory);
    }
    for (const key of ['importance', 'generality'] as const) {
      const v = r[key];
      if (v !== undefined && !inRange(v, key === 'importance' ? IMPORTANCE_MAX : GENERALITY_MAX))
        out.push({ field: 'relations', index, message: `Relation ${n}: ${key} is a whole number from 1 to 10.` });
    }
    (r.assumes ?? []).forEach((a) => {
      if (!a.label.trim() && !a.concept && a.description.trim())
        out.push({ field: 'relations', index, message: `Relation ${n}: give what it assumes a name — a few words.` });
      if (a.concept && !confirmedIds.has(a.concept))
        out.push({ field: 'relations', index, message: `Relation ${n} assumes “${a.concept}”, which isn't on the map any more — unlink it.` });
    });
  });
  d.evidence.forEach((e, index) => {
    if (!e.ref.trim()) out.push({ field: 'evidence', index, message: `Source ${index + 1} is empty.` });
  });
  if (out.length) return out;
  // The same rules the proposed layer applies — anything left is a format problem.
  const p = draftProposal(d, ctx);
  for (const message of proposalProblems(p, ctx.confirmed, otherProposals(d, ctx))) {
    const evidence = p.evidence.findIndex((e) => message.includes(`evidence "${e.ref}"`));
    out.push(
      evidence >= 0
        ? {
            field: 'evidence',
            index: evidence,
            message: `Source ${evidence + 1} isn't a valid ${EVIDENCE_LABELS[p.evidence[evidence].kind]}.`,
          }
        : { field: 'other', message },
    );
  }
  return out;
}

export const EVIDENCE_LABELS: Record<Evidence['kind'], string> = {
  arxiv: 'arXiv id',
  doi: 'DOI',
  url: 'web address',
  equation: 'equation',
};

export interface ExportFile {
  path: string;
  content: string;
  /** A picture: `content` is its bytes in base64 */
  encoding?: 'base64';
}

/** The canonical text of a content file — matches formatEntity() in scripts/lib/concept-files.mjs. */
const formatEntity = (entity: unknown) => JSON.stringify(entity, null, 2) + '\n';

/**
 * The files the proposal adds or replaces in content/concepts/, exactly as a
 * merge would. An edit replaces the concept's own file.
 */
export function exportFiles(d: Draft, ctx: DraftContext, vocabulary?: string): ExportFile[] {
  const id = conceptId(d);
  const relationTypes = draftRelationTypes(d, ctx);
  return [
    { path: `content/concepts/nodes/${id}.json`, content: formatEntity(draftNode(d, ctx.confirmed, id)) },
    ...draftEdges(d, ctx).map((e) => ({ path: `content/concepts/edges/${e.id}.json`, content: formatEntity(e) })),
    ...(draftPage(d, id)?.depths ?? []).map((source, i) => ({ path: pageFile(id, i + 1), content: `${source}\n` })),
    ...draftUploads(d).map((u) => ({ path: u.path, content: u.data, encoding: 'base64' as const })),
    ...(relationTypes.length && vocabulary !== undefined
      ? [{ path: VOCABULARY_FILE, content: withRelationTypes(vocabulary, relationTypes) }]
      : []),
  ];
}

/** Where the relation types live — a proposal with a new one changes it. */
export const VOCABULARY_FILE = 'src/data/conceptVocabulary.json';

/** The pictures an edit drops: the edited concept's figures the draft no longer keeps. */
export const droppedFigures = (d: Draft, confirmed?: ConceptGraph): string[] => {
  const before = d.editOf ? confirmed?.nodes.find((n) => n.id === d.editOf)?.figures ?? [] : [];
  const kept = new Set(d.figures.flatMap((f) => (f.file ? [f.file] : [])));
  return before.filter((f) => !kept.has(f.file)).map((f) => figurePath(f.file));
};

/** The files the proposal deletes: the relations an edit removes, page depths and pictures it drops. */
export const removedFiles = (d: Draft, confirmed?: ConceptGraph): string[] => {
  const page = draftPage(d);
  const dropped = page ? Array.from({ length: Math.max(0, (page.replaces ?? 0) - page.depths.length) }, (_, i) => pageFile(page.concept, page.depths.length + i + 1)) : [];
  return [...d.removals.map((id) => `content/concepts/edges/${id}.json`), ...dropped, ...droppedFigures(d, confirmed)];
};

const sentenceText = (e: GraphEdge, byId: ConceptMap) =>
  sentenceParts(e, byId)
    .map((part) => (typeof part === 'string' ? part : part.label))
    .join('');

const evidenceLine = (e: Evidence) => {
  const href = evidenceHref(e);
  const ref =
    e.kind === 'equation'
      ? `$$${e.ref}$$`
      : `[${e.kind === 'arxiv' ? `arXiv:${e.ref}` : e.kind === 'doi' ? `doi:${e.ref}` : e.ref}](${href})`;
  return `- ${ref}${e.note ? ` — ${e.note}` : ''}`;
};

/** The pull request a proposer (or Sophie) opens by hand: title, claim, what it adds or changes, evidence, files. */
export function pullRequestText(d: Draft, ctx: DraftContext): string {
  const p = draftProposal(d, ctx);
  const node = (p.edits ?? p.nodes)[0];
  const byId: ConceptMap = new Map([
    ...ctx.confirmed.nodes.map((n) => [n.id, n] as const),
    ...otherProposals(d, ctx).flatMap((o) => o.nodes.map((n) => [n.id, n] as const)),
    [node.id, node],
  ]);
  const confirmedEdge = new Map(ctx.confirmed.edges.map((e) => [e.id, e]));
  const what = d.editOf
    ? [
        '## What it changes',
        '',
        ...editChanges(d, ctx.confirmed).map((c) => `- ${c.field}: “${c.before || '—'}” → “${c.after || '—'}”`),
        ...p.edges.map((e) => `- Adds: ${sentenceText(e, byId)}`),
        ...(p.removals ?? []).map((id) => `- Removes: ${sentenceText(confirmedEdge.get(id)!, byId)}`),
      ]
    : [
        '## What it adds',
        '',
        `- New concept: **${node.label}** (${NODE_TYPE_LABELS[node.type]}) — ${d.description.trim()}`,
        ...p.edges.map((e) => `- ${sentenceText(e, byId)}`),
      ];
  const deps = draftDependencies(d, ctx);
  return [
    `# ${p.title}`,
    '',
    ...(p.claim ? ['## Claim', '', p.claim, ''] : []),
    ...what,
    '',
    ...(deps.length
      ? [
          '## Depends on',
          '',
          ...deps.map((x) => `- ${x.title} (\`${x.id}\`)`),
          '',
          'Merge those first. If one is rejected, the relations pointing at it are removed from this proposal.',
          '',
        ]
      : []),
    '## Evidence',
    '',
    ...(p.evidence.length ? p.evidence.map(evidenceLine) : ['- None given yet.']),
    '',
    '## Files',
    '',
    ...exportFiles(d, ctx).map((f) => `- \`${f.path}\``),
    ...(draftRelationTypes(d, ctx).length ? [`- \`${VOCABULARY_FILE}\` — adds ${draftRelationTypes(d, ctx).map((t) => `“${t.type}”`).join(', ')}`] : []),
    ...removedFiles(d, ctx.confirmed).map((f) => `- Delete \`${f}\``),
    '',
    `Proposed by ${p.author.name}.`,
    '',
  ].join('\n');
}

/** True once the proposer has typed or connected anything (an edit always counts). */
export function hasContent(d: Draft): boolean {
  return Boolean(
    d.editOf ||
      d.label.trim() ||
      d.description.trim() ||
      d.equation.trim() ||
      (d.page ?? []).some((s) => s.trim()) ||
      d.figures.length ||
      d.tags.semantic.length ||
      d.tags.representation.length ||
      d.relations.length ||
      d.evidence.length,
  );
}

/**
 * Discarding a draft is the local version of a rejection: the relations other
 * drafts had into it go. Returns the remaining drafts and how many relations
 * were removed.
 */
export function withoutDraft(drafts: Draft[], suffix: string): { drafts: Draft[]; removed: number } {
  const ref = draftRef(suffix);
  let removed = 0;
  const rest = drafts
    .filter((d) => d.suffix !== suffix)
    .map((d) => {
      const relations = d.relations.filter((r) => r.source !== ref && r.target !== ref);
      removed += d.relations.length - relations.length;
      return relations.length === d.relations.length ? d : { ...d, relations };
    });
  return { drafts: rest, removed };
}

/**
 * After a draft is submitted it lives on as an open proposal (a pull request),
 * so it leaves the drafts — and the relations other drafts had into it now
 * point at its proposed concept, keeping their dependency on it.
 */
export function afterSubmission(drafts: Draft[], suffix: string): Draft[] {
  const submitted = drafts.find((d) => d.suffix === suffix);
  if (!submitted) return drafts;
  const ref = draftRef(suffix);
  const id = conceptId(submitted);
  const point = (x: string) => (x === ref ? id : x);
  return drafts
    .filter((d) => d.suffix !== suffix)
    .map((d) =>
      d.relations.some((r) => r.source === ref || r.target === ref)
        ? { ...d, relations: d.relations.map((r) => ({ ...r, source: point(r.source), target: point(r.target) })) }
        : d,
    );
}

const isString = (v: unknown): v is string => typeof v === 'string';

/**
 * A draft read back from storage, or null when it isn't one (hand-edited,
 * corrupt). Version 1 drafts (one new concept, Phase 2) read as version 2.
 */
export function parseDraft(raw: unknown): Draft | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = { ...raw } as Record<string, unknown>;
  if (isString(d.type)) d.type = currentType(d.type);
  if (![1, 2, 3].includes(d.version as number) || !isString(d.suffix) || !/^[a-z0-9]{4}$/.test(d.suffix)) return null;
  for (const key of ['label', 'description', 'equation', 'author', 'createdAt'] as const)
    if (!isString(d[key])) return null;
  if (d.type !== '' && !PROPOSABLE_TYPES.includes(d.type as NodeType)) return null;
  if (d.editOf !== undefined && !isString(d.editOf)) return null;
  if (!Array.isArray(d.domains) || !d.domains.every(isString)) return null;
  for (const key of ['generality', 'importance'] as const)
    if (d[key] !== undefined && typeof d[key] !== 'number') return null;
  const assumptionRowOk = (a: unknown) => {
    const x = a as Record<string, unknown>;
    return Boolean(x) && isString(x.label) && isString(x.description) && (x.concept === undefined || isString(x.concept));
  };
  const relationOk = (r: unknown) => {
    const x = r as Record<string, unknown>;
    return (
      Boolean(x) &&
      isString(x.key) &&
      isString(x.source) &&
      isString(x.target) &&
      isString(x.relationship) &&
      (x.description === undefined || isString(x.description)) &&
      (x.derivation === undefined || isString(x.derivation)) &&
      (x.newCategory === undefined || isString(x.newCategory)) &&
      (x.importance === undefined || typeof x.importance === 'number') &&
      (x.generality === undefined || typeof x.generality === 'number') &&
      (x.assumes === undefined || (Array.isArray(x.assumes) && x.assumes.every(assumptionRowOk)))
    );
  };
  if (!Array.isArray(d.relations) || !d.relations.every(relationOk)) return null;
  const removals = d.removals ?? [];
  if (!Array.isArray(removals) || !removals.every(isString)) return null;
  const kinds = Object.keys(EVIDENCE_LABELS);
  const evidenceOk = (e: unknown) => {
    const x = e as Record<string, unknown>;
    return Boolean(x) && isString(x.kind) && kinds.includes(x.kind) && isString(x.ref);
  };
  if (!Array.isArray(d.evidence) || !d.evidence.every(evidenceOk)) return null;
  const variableOk = (v: unknown) => Boolean(v) && isString((v as EquationVariable).symbol) && isString((v as EquationVariable).meaning);
  const variables = d.variables ?? [];
  if (!Array.isArray(variables) || !variables.every(variableOk)) return null;
  const representations = d.representations ?? [];
  const representationOk = (r: unknown) => {
    const x = r as Record<string, unknown>;
    return (
      Boolean(x) &&
      isString(x.name) &&
      isString(x.equation) &&
      (x.plain === undefined || isString(x.plain)) &&
      Array.isArray(x.variables) &&
      x.variables.every(variableOk)
    );
  };
  if (!Array.isArray(representations) || !representations.every(representationOk)) return null;
  const formulas = d.formulas ?? [];
  if (!Array.isArray(formulas) || !formulas.every(representationOk)) return null;
  // Until 2026-10 an assumption was a concept id; now it's words that may point to one.
  const rawAssumes = d.assumes ?? [];
  const assumptionOk = (a: unknown) => {
    if (isString(a)) return true;
    const x = a as Record<string, unknown>;
    return Boolean(x) && isString(x.label) && isString(x.description) && (x.concept === undefined || isString(x.concept));
  };
  if (!Array.isArray(rawAssumes) || !rawAssumes.every(assumptionOk)) return null;
  const assumes = (rawAssumes as (string | DraftAssumption)[]).map((a) =>
    isString(a) ? { label: '', description: '', concept: a } : a,
  );
  // Added 2026-11: an educational resource's fields — older drafts have none.
  if (d.link !== undefined && !isString(d.link)) return null;
  if (d.mediaType !== undefined && !isString(d.mediaType)) return null;
  if (d.minutes !== undefined && typeof d.minutes !== 'number') return null;
  // Added 2026-11: times as free text (a range fits), who a resource works for, an
  // equation in plain words. A draft's minutes become its estimated time.
  for (const key of ['estimatedTime', 'readingTime', 'listeningTime', 'accessibility', 'equationPlain', 'mediaTypeOther'] as const)
    if (d[key] !== undefined && !isString(d[key])) return null;
  // Added 2026-12: a resource's access assessment — older drafts have none.
  for (const key of ['accessFormat', 'accessStatus'] as const) if (d[key] !== undefined && !isString(d[key])) return null;
  const rawAnswers = d.accessAnswers ?? {};
  if (typeof rawAnswers !== 'object' || Array.isArray(rawAnswers) || !Object.values(rawAnswers).every(isString)) return null;
  const text = (key: string) => (d[key] as string | undefined) ?? '';
  const estimatedTime = d.estimatedTime === undefined && typeof d.minutes === 'number' ? `${d.minutes} min` : text('estimatedTime');
  const withPlain = (rs: unknown[]) => (rs as DraftRepresentation[]).map((r) => ({ ...r, plain: r.plain ?? '' }));
  // Added 2026-10: its page — older drafts have none.
  const page = d.page === undefined ? (d.editOf ? null : []) : d.page;
  if (page !== null && (!Array.isArray(page) || !page.every(isString))) return null;
  const pageBefore = typeof d.pageBefore === 'number' ? d.pageBefore : 0;
  // Added 2026-10: pictures. Their data is kept in IndexedDB and joined back in by useDrafts.
  const figures = d.figures ?? [];
  const figureOk = (f: unknown) => {
    const x = f as Record<string, unknown>;
    return (
      Boolean(x) &&
      isString(x.key) &&
      [x.file, x.data, x.name].every((v) => v === undefined || isString(v)) &&
      [x.alt, x.caption, x.credit].every(isString)
    );
  };
  if (!Array.isArray(figures) || !figures.every(figureOk)) return null;
  // Added 2026-11-24: tags, in two layers — older drafts have none. A draft from the short-lived
  // physicalRole / mathematicalCharacter lists (Decision 55, before tags) brings them as tags.
  const rawTags = (d.tags ?? {}) as Record<string, unknown>;
  const tagList = (v: unknown) => (v === undefined ? [] : Array.isArray(v) && v.every(isString) ? (v as string[]) : null);
  const semantic = tagList(rawTags.semantic);
  const representation = tagList(rawTags.representation);
  const oldRoles = tagList(d.physicalRole);
  const oldCharacters = tagList(d.mathematicalCharacter);
  if (!semantic || !representation || !oldRoles || !oldCharacters) return null;
  const expressions = d.expressions ?? [];
  // Added 2026-12: an expression's plain words and variables — older drafts have neither.
  const expressionOk = (x: unknown) => {
    const e = x as Partial<DraftExpression>;
    return (
      Boolean(x) &&
      isString(e.tex) &&
      isString(e.note) &&
      (e.plain === undefined || isString(e.plain)) &&
      (e.variables === undefined || (Array.isArray(e.variables) && e.variables.every(variableOk)))
    );
  };
  if (!Array.isArray(expressions) || !expressions.every(expressionOk)) return null;
  // Assumptions on relations (before 2026-10) became concepts; a draft's can't be carried over.
  const relations = (d.relations as Record<string, unknown>[]).map(({ conditions: _c, ...r }) => {
    void _c;
    return r as unknown as DraftRelation;
  });
  // Before version 3, importance ran 1–50: the same depth is a fifth of it now.
  const importance =
    d.version !== 3 && typeof d.importance === 'number' ? Math.max(1, Math.round(d.importance / 5)) : (d.importance as number | undefined);
  // Until 2026-11 a draft had minutes (now its time) and a claim (retired, Decision 49).
  // Until 2026-11-25 a draft could carry physicalRole / mathematicalCharacter (now its tags).
  const {
    minutes: _m,
    claim: _c,
    physicalRole: _r,
    mathematicalCharacter: _k,
    ...stored
  } = raw as Draft & { minutes?: number; claim?: string; physicalRole?: string[]; mathematicalCharacter?: string[] };
  void [_m, _c, _r, _k];
  return {
    ...stored,
    type: d.type as Draft['type'],
    version: 3,
    equationPlain: text('equationPlain'),
    estimatedTime,
    readingTime: text('readingTime'),
    listeningTime: text('listeningTime'),
    accessibility: text('accessibility'),
    accessFormat: text('accessFormat'),
    accessStatus: text('accessStatus'),
    accessAnswers: { ...(rawAnswers as Record<string, string>) },
    mediaTypeOther: text('mediaTypeOther'),
    tags: { semantic: [...semantic, ...oldRoles], representation: [...representation, ...oldCharacters] },
    removals: removals as string[],
    variables: variables as EquationVariable[],
    representations: withPlain(representations),
    formulas: withPlain(formulas),
    assumes,
    link: (d.link as string | undefined) ?? '',
    mediaType: (d.mediaType as string | undefined) ?? '',
    figures: figures as DraftFigure[],
    expressions: (expressions as Partial<DraftExpression>[]).map((x) => ({
      tex: x.tex!,
      note: x.note!,
      plain: x.plain ?? '',
      variables: x.variables ?? [],
    })),
    page: page as string[] | null,
    pageBefore,
    relations,
    ...(importance !== undefined ? { importance } : {}),
  };
}
