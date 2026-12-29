import vocab from './conceptVocabulary.json';

/**
 * The concept graph (`src/data/concepts.json`, compiled from content/concepts/**):
 * concept-level nodes with 19 types and typed, directional edges that read as
 * sentences. See docs/AUTHORING.md and docs/DESIGN-DECISIONS.md Decision 12.
 */
export const NODE_TYPE_LABELS = vocab.nodeTypes;
export type NodeType = keyof typeof NODE_TYPE_LABELS;

/** Kinds that were renamed, as saved drafts and personal maps may still have them (Decision 76). */
const FORMER_TYPES: Record<string, NodeType> = { formalism: 'mathematical_object' };
/** A stored kind as it's called now. */
export const currentType = (type: string): string => (Object.hasOwn(FORMER_TYPES, type) ? FORMER_TYPES[type] : type);

/** What a node type means — shown when a type is clicked in the legend. */
export interface NodeTypeDefinition {
  /** The ontology's name for the type, when it differs from the short label */
  term: string;
  /** A learner-friendly definition, shown first; `definition` is the extended one */
  plain?: string;
  definition: string;
  examples: string[];
  /** Easily-confused neighbouring types, spelled out */
  distinctions: string[];
}

/**
 * The controlled list of research domains a concept's `attrs.domain` may name
 * ("A / B" for several) — what routes proposals to the right stewards.
 */
export const CONCEPT_DOMAINS: string[] = vocab.domains;

/** Partial: a type without an agreed definition shows a "not defined yet" note. */
export const NODE_TYPE_DEFINITIONS: Partial<Record<NodeType, NodeTypeDefinition>> =
  vocab.nodeTypeDefinitions;

export const EDGE_SENTENCE_TEMPLATES = vocab.edgeTemplates;
export type EdgeType = keyof typeof EDGE_SENTENCE_TEMPLATES;

/**
 * Broader kinds of relation — every relation type is in exactly one (the
 * validator checks), so a new type has to fit one of them. Groups the
 * relation filters, and the relations on a page.
 */
export interface RelationCategory {
  key: string;
  label: string;
  description: string;
  types: string[];
  /**
   * Relations of this kind place a topic inside another in the atlas
   * contents: they count as one step there, any other kind as two (graph/contents.ts).
   */
  nests?: boolean;
}
export const RELATION_CATEGORIES: RelationCategory[] = vocab.relationCategories;
const CATEGORY_OF = new Map(RELATION_CATEGORIES.flatMap((c) => c.types.map((t) => [t, c] as const)));
/** The category of a (normalised) relation type; association for anything unknown. */
export const relationCategory = (type: string): RelationCategory =>
  CATEGORY_OF.get(type) ?? RELATION_CATEGORIES.find((c) => c.key === 'association')!;

/** An edge's category: its type's, or the one a personal map's own type carries. */
export const edgeCategory = (type: string, edge: GraphEdge): RelationCategory =>
  CATEGORY_OF.get(type) ?? RELATION_CATEGORIES.find((c) => c.key === edge.category) ?? relationCategory(type);

interface ConceptAttrs {
  description: string;
  domain?: string;
}

export interface EquationVariable {
  /** LaTeX, like the equation: `G_{\mu\nu}` */
  symbol: string;
  meaning: string;
  /** What it stands for, in plain words, for someone new to the notation */
  plain?: string;
}

/**
 * Another way of writing the same equation — a component form, a weak-field
 * limit — with the variables as they're named there.
 */
export interface EquationRepresentation {
  /** What this form is called: "Linearized weak-field approximation" */
  name: string;
  /** LaTeX; left out while only the name is known */
  equation?: string;
  /** What this form says, in plain words */
  plain?: string;
  variables?: EquationVariable[];
}

export interface EquationAttrs {
  description: string;
  /** The main form, in LaTeX */
  equation: string;
  /** What the equation says, in plain words — no symbols */
  plain?: string;
  /** The main form's variables */
  variables: EquationVariable[];
  conditions: string[];
  representations: EquationRepresentation[];
  domain?: string;
}

/** A formula that shows how a mathematical object or method works — typeset on its card. */
export interface Formula {
  /** What it shows: "A vector in a basis" */
  name?: string;
  /** LaTeX */
  equation: string;
  /** What it says, in plain words */
  plain?: string;
  variables?: EquationVariable[];
}

export interface MathematicalAttrs extends ConceptAttrs {
  /** Formulas and equations that show how it works, each with its variables */
  formulas?: Formula[];
}

export interface LearningGoalAttrs {
  description: string;
}

export type AccessAnswer = 'yes' | 'no' | 'unsure' | 'na';
export type AccessStatus = 'self_reported' | 'checked' | 'user_tested';

/** A resource's access assessment: its kind, an answer per question its kind asks, and how it was assessed. */
export interface ResourceAccess {
  /** accessTaxonomy.json "formats" */
  format: string;
  status: AccessStatus;
  /** Capability key (accessTaxonomy.json) → answer */
  answers: Record<string, AccessAnswer>;
}

export interface ResourceAttrs {
  /** What it covers, in a sentence or two */
  description?: string;
  link: string;
  /** One of conceptVocabulary.json "mediaTypes" (text, video, quiz, other) */
  mediaType: string;
  /** What kind it is in words, when mediaType is "other": "podcast", "board game" */
  mediaTypeOther?: string;
  /** Free text, so a range fits: "20–30 min" */
  estimatedTime?: string;
  /** Free text: "15 min" */
  readingTime?: string;
  /** Free text: "about 1 h" */
  listeningTime?: string;
  /** Who it works for and who it doesn't: input, zoom, captions, screen readers (Markdown) */
  accessibility?: string;
  /** What access it provides, and how that was established (Decision 64; src/data/access.ts) */
  access?: ResourceAccess;
  /** 0–5, from the original curated list; a proposed resource has none yet */
  rating?: number;
  reviewCount?: number;
}

/** The two tag layers beside a concept's kind (src/data/tags.ts). */
export type TagLayer = 'semantic' | 'representation';

/** A concept's tags: several per layer, free words (suggested from conceptVocabulary.json "tagLayers" and the map). */
export interface ConceptTags {
  /** What role it plays in physics: "Kinematic", "Conserved" */
  semantic?: string[];
  /** How it's represented: "Vector", "Field" */
  representation?: string[];
}

interface GraphNodeBase {
  /** snake_case, unique, kept verbatim from Sophie's CSVs */
  id: string;
  label: string;
  /**
   * 1 (minor detail) – 10 (landmark): how far out the node stays visible when
   * zooming out, and the size of its name
   */
  importance?: number;
  /** 1 (most specific) – 10 (most general): the size of the node's circle */
  generality?: number;
  /** Its tags, in two layers: the role it plays, and how it's represented */
  tags?: ConceptTags;
  /** How settled the concept is, e.g. "Candidate"; known values in conceptVocabulary.json */
  epistemicStatus?: string;
  /**
   * What this concept takes for granted ("Zel'dovich approximation assumes a
   * linear potential"). Not a relation: no line is drawn; the card lists them.
   */
  assumes?: Assumption[];
  /** Pictures of it, shown on its card and page (files in content/media/) */
  figures?: Figure[];
  /** How it's written: `E`, `E = mc^2` with the note "rest energy" */
  expressions?: MathExpression[];
}

/** One way a concept is written mathematically, with where that form applies. */
export interface MathExpression {
  /** LaTeX: `E = T + V` */
  tex: string;
  /** Plain words: "in a suitable mechanical model" */
  note?: string;
  /** What it says, in plain words (Markdown) */
  plain?: string;
  /** Its symbols, each with what it stands for */
  variables?: EquationVariable[];
}

/**
 * The kinds that make no physical claim of their own, so carry no tags (layers
 * 2 and 3) or expressions (the validator, proposals and the form agree).
 */
export const UNCHARACTERISED_TYPES: readonly NodeType[] = ['learning_goal', 'resource', 'fluff'];

/** The kinds that may carry formulas (attrs.formulas). */
export type MathematicalType = 'mathematical_object' | 'mathematical_method';
export const isMathematical = (type: string): type is MathematicalType => type === 'mathematical_object' || type === 'mathematical_method';

/** A picture of a concept: content/media/<file>, described for people who can't see it. */
export interface Figure {
  /** "<concept-id>/<name>.<png|jpg|webp|gif>", under content/media/ */
  file: string;
  /** What the picture shows, in words — read out in its place */
  alt: string;
  /** Shown under it (Markdown + LaTeX) */
  caption?: string;
  /** Where it's from and under what licence, e.g. "Own work, CC BY 4.0" */
  credit: string;
}

/**
 * One thing a concept assumes — a limit, a regime, a condition — written out
 * on the concept itself. It may also point to a concept on the map; only
 * then is it highlighted there and listed on that concept as "Assumed by".
 */
export interface Assumption {
  /** In a few words, e.g. "Linear potential"; may be left out when `concept` names it */
  label?: string;
  /** What exactly is assumed, in more detail */
  description?: string;
  /** The concept this assumption is, when the map has one */
  concept?: string;
}

export type GraphNode =
  | (GraphNodeBase & {
      type: Exclude<NodeType, 'equation' | MathematicalType | 'learning_goal' | 'resource'>;
      attrs: ConceptAttrs;
    })
  | (GraphNodeBase & { type: 'equation'; attrs: EquationAttrs })
  | (GraphNodeBase & { type: MathematicalType; attrs: MathematicalAttrs })
  | (GraphNodeBase & { type: 'learning_goal'; attrs: LearningGoalAttrs })
  | (GraphNodeBase & { type: 'resource'; attrs: ResourceAttrs });

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  /** Verbatim as authored; the resolved EdgeType comes from normalizeRelationship() */
  relationship: string;
  /** Only in a personal map, on a relation type the vocabulary doesn't have: the key of its RelationCategory */
  category?: string;
  /** How the two concepts connect, in a few sentences (Markdown + LaTeX) — on the relation's card */
  description?: string;
  /** A derivation of one from the other (Markdown + LaTeX, `$$…$$` for display maths) */
  derivation?: string;
  /**
   * What the relation holds under, when it doesn't always ("approximates …
   * under the assumption of small velocities"). Words, each may point to a
   * concept; what a concept itself assumes is on the concept.
   */
  assumes?: Assumption[];
  /**
   * Only on a relation with a learning goal at one end: how central (importance)
   * and how broad (generality) the goal is for the concept at the other end,
   * 1–10. A goal linked to two concepts can rate differently for each.
   */
  importance?: number;
  generality?: number;
}

export interface ConceptGraph {
  version: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
