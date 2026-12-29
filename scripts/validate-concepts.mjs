#!/usr/bin/env node
// Validates the concept graph from its source files, content/concepts/**
// (one file per node and edge, see scripts/lib/concept-files.mjs): file names
// match ids, schema shape, unique snake_case ids, node type/attrs shape per
// conceptVocabulary.json, domains from the controlled vocabulary, resolvable
// edges, and acyclicity of "strict prerequisite for" edges. Also surfaces the
// data-quality issues from docs/physics-atlas-migration-brief.md §3 as
// warnings (never auto-fixed): casing variants, orphan nodes/learning goals,
// and example-domain resource links.
// normalizeRelationship mirrors src/graph/concepts.ts — keep in sync.
// Run via `npm run validate`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';
import katex from 'katex';
import { findCycle } from './lib/find-cycle.mjs';
import { readConceptSources, unformattedFiles } from './lib/concept-files.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// A resource's access assessment (Decision 64): the same rules as src/data/access.ts.
const ACCESS = JSON.parse(readFileSync(join(ROOT, 'src/data/accessTaxonomy.json'), 'utf8'));
const ACCESS_CAPABILITIES = ACCESS.categories.flatMap((c) => c.capabilities);
function accessProblems(access) {
  if (access === undefined)
    return ['every resource needs "attrs.access": its format, status and an answer per question (docs/AUTHORING.md)'];
  if (!access || typeof access !== 'object' || Array.isArray(access)) return ['attrs.access must be an object'];
  const out = [];
  const formatOk = ACCESS.formats.some((f) => f.key === access.format);
  if (!formatOk) out.push(`attrs.access.format "${access.format}" is unknown (accessTaxonomy.json "formats")`);
  if (!ACCESS.statuses.some((s) => s.key === access.status))
    out.push(`attrs.access.status "${access.status}" is unknown: self_reported, checked or user_tested`);
  const answers = access.answers;
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return [...out, 'attrs.access.answers must be an object'];
  const asked = formatOk ? ACCESS_CAPABILITIES.filter((c) => !c.formats || c.formats.includes(access.format)) : [];
  for (const [k, v] of Object.entries(answers)) {
    const c = ACCESS_CAPABILITIES.find((x) => x.key === k);
    if (!c) out.push(`attrs.access.answers has an unknown question "${k}"`);
    else if (!ACCESS.answers.some((a) => a.key === v)) out.push(`attrs.access.answers.${k} must be yes, no, unsure or na`);
    else if (formatOk && !asked.includes(c)) out.push(`attrs.access.answers.${k} isn't asked of a ${access.format}`);
  }
  const left = asked.filter((c) => answers[c.key] === undefined).map((c) => c.key);
  if (left.length) out.push(`attrs.access.answers leaves questions unanswered (unsure if unknown): ${left.join(', ')}`);
  return out;
}
// CONCEPTS_DIR points the validator at another copy (tests check exported proposals that way).
const SOURCE_DIR = process.env.CONCEPTS_DIR ?? join(ROOT, 'content/concepts');
const VOCAB_PATH = join(ROOT, 'src/data/conceptVocabulary.json');

const SNAKE = /^[a-z0-9]+(_[a-z0-9]+)*$/;
const STRICT_PREREQ = 'strict prerequisite for';
const GOAL_OF = 'is a learning goal of';
const EXAMPLE_DOMAIN = /^https?:\/\/([^/]*\.)?example\.(com|org|net)(\/|$)/i;

const errors = [];
const warn = [];

const { graph: data, problems } = readConceptSources(SOURCE_DIR);
errors.push(...problems.map((p) => p.replaceAll(ROOT + sep, '')));
for (const path of unformattedFiles(SOURCE_DIR))
  warn.push(`${relative(ROOT, path)}: not in canonical formatting (2-space JSON) — it works, but diffs read best formatted`);

let vocab;
try {
  vocab = JSON.parse(readFileSync(VOCAB_PATH, 'utf8'));
} catch (e) {
  console.error(`✗ Cannot read/parse ${VOCAB_PATH}: ${e.message}`);
  process.exit(1);
}

const NODE_TYPES = Object.keys(vocab.nodeTypes ?? {});
const EDGE_TEMPLATES = vocab.edgeTemplates ?? {};
const MEDIA_TYPES = vocab.mediaTypes ?? [];
const EPISTEMIC_STATUSES = vocab.epistemicStatuses ?? [];
const DOMAINS = vocab.domains ?? [];

// Mirrors domainsOf() in src/graph/concepts.ts — keep in sync.
const domainsOf = (domain) => domain.split(' / ').map((d) => d.trim());
if (!Array.isArray(DOMAINS) || DOMAINS.some((d) => typeof d !== 'string' || !d.trim() || d.includes('/')))
  errors.push('conceptVocabulary.json "domains" must be a list of non-empty names without "/"');
else if (new Set(DOMAINS).size !== DOMAINS.length) errors.push('conceptVocabulary.json "domains" lists a domain twice');

// Every relation type sits in exactly one broader category — a new type has to fit one.
const CATEGORIES = vocab.relationCategories;
if (!Array.isArray(CATEGORIES) || CATEGORIES.some((c) => !c?.key || !c.label || !Array.isArray(c.types)))
  errors.push('conceptVocabulary.json "relationCategories" must be a list of { key, label, description, types, nests? }');
else {
  for (const c of CATEGORIES)
    if (c.nests !== undefined && typeof c.nests !== 'boolean')
      errors.push(`conceptVocabulary.json relationCategories.${c.key}: "nests" is true or false (whether the kind nests topics in the atlas contents)`);
  const placed = new Map();
  for (const c of CATEGORIES)
    for (const t of c.types) {
      if (!(t in EDGE_TEMPLATES)) errors.push(`conceptVocabulary.json relationCategories.${c.key}: "${t}" isn't a relation type in edgeTemplates`);
      if (placed.has(t)) errors.push(`conceptVocabulary.json: relation type "${t}" is in two categories (${placed.get(t)}, ${c.key})`);
      placed.set(t, c.key);
    }
  for (const t of Object.keys(EDGE_TEMPLATES))
    if (!placed.has(t))
      errors.push(`conceptVocabulary.json: relation type "${t}" has no category — add it to one of relationCategories (docs/AUTHORING.md)`);
}

const TYPE_DEFINITIONS = vocab.nodeTypeDefinitions ?? {};
for (const [type, def] of Object.entries(TYPE_DEFINITIONS)) {
  const where = `conceptVocabulary.json nodeTypeDefinitions.${type}`;
  if (!NODE_TYPES.includes(type)) errors.push(`${where}: "${type}" is not a node type in nodeTypes`);
  for (const key of ['term', 'definition'])
    if (typeof def?.[key] !== 'string' || !def[key].trim()) errors.push(`${where}: "${key}" must be a non-empty string`);
  if (def?.plain !== undefined && (typeof def.plain !== 'string' || !def.plain.trim()))
    errors.push(`${where}: "plain" (the learner-friendly definition) must be text, or left out`);
  for (const key of ['examples', 'distinctions'])
    if (!Array.isArray(def?.[key]) || def[key].some((v) => typeof v !== 'string'))
      errors.push(`${where}: "${key}" must be an array of strings`);
}
for (const type of NODE_TYPES)
  if (!(type in TYPE_DEFINITIONS))
    warn.push(`node type "${type}" has no entry in nodeTypeDefinitions — the legend says "not defined yet"`);

function normalizeRelationship(raw) {
  const key = String(raw).trim().replace(/\s+/g, ' ').toLowerCase();
  return key in EDGE_TEMPLATES ? key : null;
}

if (!Array.isArray(data.nodes)) {
  console.error('✗ Top-level "nodes" must be an array');
  process.exit(1);
}
if (!Array.isArray(data.edges)) {
  console.error('✗ Top-level "edges" must be an array');
  process.exit(1);
}
if (typeof data.version !== 'number') errors.push('top-level "version" must be a number');

// Mirrors src/community/relationRules.ts (Decision 52). A warning, not an error:
// relations written before the rules stay valid until they're redone.
function relationRuleProblem(type, source, target) {
  const ends = [source, target];
  const rule = ends.includes('resource')
    ? { types: ['helps understand'], first: 'resource', why: 'an educational resource is connected with "helps understand", from the resource' }
    : source === 'learning_goal' && target === 'learning_goal'
      ? { types: ['is a prerequisite for', STRICT_PREREQ, 'helps understand'], why: 'two learning goals are connected with "is a prerequisite for", "strict prerequisite for" or "helps understand"' }
      : ends.includes('learning_goal')
        ? { types: [GOAL_OF], first: 'learning_goal', why: 'a learning goal is connected to a concept with "is a learning goal of", from the goal' }
        : null;
  if (!rule) return null;
  if (!rule.types.includes(type)) return `"${type}" — ${rule.why}`;
  if (rule.first && source !== rule.first && target === rule.first) return `points the wrong way — ${rule.why}`;
  return null;
}

const ALLOWED_ATTRS = {
  equation: ['description', 'equation', 'plain', 'variables', 'conditions', 'representations', 'domain'],
  mathematical_object: ['description', 'formulas', 'domain'],
  mathematical_method: ['description', 'formulas', 'domain'],
  learning_goal: ['description'],
  resource: ['description', 'link', 'mediaType', 'mediaTypeOther', 'estimatedTime', 'readingTime', 'listeningTime', 'accessibility', 'access', 'rating', 'reviewCount'],
};
const DEFAULT_ALLOWED_ATTRS = ['description', 'domain'];

function allowedAttrsFor(type) {
  return ALLOWED_ATTRS[type] ?? DEFAULT_ALLOWED_ATTRS;
}

function checkStringArray(where, key, value) {
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string'))
    errors.push(`${where}: attrs.${key} must be an array of strings`);
}

function checkNodeAttrs(where, node) {
  const attrs = node.attrs;
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) {
    errors.push(`${where}: "attrs" must be an object`);
    return;
  }
  for (const key of Object.keys(attrs)) {
    if (!allowedAttrsFor(node.type).includes(key))
      warn.push(`${where}: unknown attrs key "${key}" for type "${node.type}"`);
  }

  if (node.type === 'resource') {
    if (typeof attrs.link !== 'string' || !/^https?:\/\//.test(attrs.link))
      errors.push(`${where}: attrs.link must be an http(s) url`);
    else if (EXAMPLE_DOMAIN.test(attrs.link))
      warn.push(`${where}: attrs.link "${attrs.link}" points at a reserved example domain`);
    if (typeof attrs.mediaType !== 'string' || !attrs.mediaType)
      errors.push(`${where}: missing "attrs.mediaType"`);
    else if (!MEDIA_TYPES.includes(attrs.mediaType))
      warn.push(`${where}: unknown mediaType "${attrs.mediaType}" — add it to conceptVocabulary.json if this is a new kind`);
    else if (attrs.mediaType === 'other' && (typeof attrs.mediaTypeOther !== 'string' || !attrs.mediaTypeOther.trim()))
      warn.push(`${where}: mediaType "other" — say which kind in "attrs.mediaTypeOther" ("podcast", "board game")`);
    if (attrs.mediaTypeOther !== undefined && attrs.mediaType !== 'other')
      errors.push(`${where}: attrs.mediaTypeOther is only for mediaType "other"`);
    if (attrs.estimatedMinutes !== undefined)
      errors.push(`${where}: attrs.estimatedMinutes is now "estimatedTime", as text — "20 min", "20–30 min"`);
    for (const key of ['estimatedTime', 'readingTime', 'listeningTime', 'accessibility'])
      if (attrs[key] !== undefined && (typeof attrs[key] !== 'string' || !attrs[key].trim()))
        errors.push(`${where}: attrs.${key} must be text, or left out`);
    if (!['estimatedTime', 'readingTime', 'listeningTime'].some((k) => typeof attrs[k] === 'string' && attrs[k].trim()))
      errors.push(`${where}: say how long it takes — attrs.estimatedTime (or readingTime, listeningTime), as text: "20–30 min"`);
    if (attrs.description !== undefined && (typeof attrs.description !== 'string' || !attrs.description.trim()))
      errors.push(`${where}: attrs.description must be text, or left out`);
    for (const message of accessProblems(attrs.access)) errors.push(`${where}: ${message}`);
    // A rating comes with the curated list; a resource proposed through the editor has none yet.
    if (attrs.rating !== undefined && (typeof attrs.rating !== 'number' || attrs.rating < 0 || attrs.rating > 5))
      errors.push(`${where}: attrs.rating must be a number in [0, 5]`);
    if (attrs.reviewCount !== undefined && !Number.isInteger(attrs.reviewCount))
      errors.push(`${where}: attrs.reviewCount must be an integer`);
    return;
  }

  if (typeof attrs.description !== 'string' || !attrs.description.trim())
    errors.push(`${where}: attrs.description is required`);
  if (attrs.domain !== undefined && typeof attrs.domain !== 'string')
    errors.push(`${where}: attrs.domain must be a string`);
  else if (attrs.domain !== undefined)
    for (const d of domainsOf(attrs.domain))
      if (!DOMAINS.includes(d))
        errors.push(`${where}: unknown domain "${d}" — use one from conceptVocabulary.json "domains" (several: "A / B"), or add it there first`);

  if (node.type === 'equation') {
    if (typeof attrs.equation !== 'string' || !attrs.equation.trim())
      errors.push(`${where}: attrs.equation is required`);
    else checkLatex(where, 'attrs.equation', attrs.equation);
    checkPlain(where, 'attrs.plain', attrs.plain);
    checkVariables(where, 'attrs.variables', attrs.variables);
    checkStringArray(where, 'conditions', attrs.conditions);
    if (!Array.isArray(attrs.representations)) errors.push(`${where}: attrs.representations must be an array`);
    else
      attrs.representations.forEach((r, i) => {
        const at = `attrs.representations[${i}]`;
        if (!r || typeof r !== 'object' || typeof r.name !== 'string' || !r.name.trim())
          return errors.push(`${where}: ${at} needs a "name" (what this form of the equation is called)`);
        for (const key of Object.keys(r))
          if (!['name', 'equation', 'plain', 'variables'].includes(key)) warn.push(`${where}: unknown key "${key}" in ${at}`);
        checkPlain(where, `${at}.plain`, r.plain);
        if (r.equation !== undefined) {
          if (typeof r.equation !== 'string' || !r.equation.trim()) errors.push(`${where}: ${at}.equation must be LaTeX text`);
          else checkLatex(where, `${at}.equation`, r.equation);
        }
        if (r.variables !== undefined) checkVariables(where, `${at}.variables`, r.variables);
      });
  }

  if (['mathematical_object', 'mathematical_method'].includes(node.type) && attrs.formulas !== undefined) {
    if (!Array.isArray(attrs.formulas)) errors.push(`${where}: attrs.formulas must be an array`);
    else
      attrs.formulas.forEach((f, i) => {
        const at = `attrs.formulas[${i}]`;
        if (!f || typeof f !== 'object' || typeof f.equation !== 'string' || !f.equation.trim())
          return errors.push(`${where}: ${at} needs an "equation" (the formula, in LaTeX)`);
        checkLatex(where, `${at}.equation`, f.equation);
        for (const key of Object.keys(f))
          if (!['name', 'equation', 'plain', 'variables'].includes(key)) warn.push(`${where}: unknown key "${key}" in ${at}`);
        checkPlain(where, `${at}.plain`, f.plain);
        if (f.name !== undefined && (typeof f.name !== 'string' || !f.name.trim()))
          errors.push(`${where}: ${at}.name must be text (or left out)`);
        if (f.variables !== undefined) checkVariables(where, `${at}.variables`, f.variables);
      });
  }
}

function checkVariables(where, at, variables) {
  if (!Array.isArray(variables) || variables.some((v) => !v || typeof v.symbol !== 'string' || typeof v.meaning !== 'string'))
    return errors.push(`${where}: ${at} must be an array of {symbol, meaning}`);
  variables.forEach((v, i) => {
    checkLatex(where, `${at}[${i}].symbol`, v.symbol);
    checkPlain(where, `${at}[${i}].plain`, v.plain);
  });
}

/** "plain": what an equation, a representation or a variable says, in plain words — text, or left out. */
function checkPlain(where, at, value) {
  if (value !== undefined && (typeof value !== 'string' || !value.trim())) errors.push(`${where}: ${at} must be text in plain words, or left out`);
}

/** Equations and symbols are LaTeX, typeset by KaTeX on the card — say so when one won't typeset. */
function checkLatex(where, at, tex) {
  try {
    katex.renderToString(tex, { throwOnError: true });
  } catch (e) {
    warn.push(`${where}: ${at} isn't valid LaTeX for KaTeX (${String(e.message).replace(/^KaTeX parse error: /, '')}) — the card shows it in red`);
  }
}

// A concept's tags, two layers of free words (src/data/tags.ts tagProblems — keep in sync).
const TAG_MAX_LENGTH = 80;
const TAG_MAX_PER_LAYER = 12;
function checkTags(where, tags) {
  if (tags === undefined) return;
  if (!tags || typeof tags !== 'object' || Array.isArray(tags)) {
    errors.push(`${where}: tags must be { "semantic": [...], "representation": [...] }`);
    return;
  }
  for (const [layer, list] of Object.entries(tags)) {
    if (layer !== 'semantic' && layer !== 'representation') {
      errors.push(`${where}: tags: unknown layer "${layer}" (semantic, representation)`);
      continue;
    }
    if (!Array.isArray(list) || list.some((t) => typeof t !== 'string')) {
      errors.push(`${where}: tags.${layer} must be a list of words`);
      continue;
    }
    if (list.length > TAG_MAX_PER_LAYER) errors.push(`${where}: tags.${layer}: at most ${TAG_MAX_PER_LAYER}`);
    for (const t of list) {
      if (!t.trim() || t !== t.trim().replace(/\s+/g, ' ')) errors.push(`${where}: tags.${layer}: "${t}" must be trimmed, not empty`);
      if (t.length > TAG_MAX_LENGTH) errors.push(`${where}: tags.${layer}: "${t}" is longer than ${TAG_MAX_LENGTH} characters`);
    }
    if (new Set(list.map((t) => t.toLowerCase())).size !== list.length) errors.push(`${where}: tags.${layer} lists a tag twice`);
  }
}

const ids = new Set();
const byId = new Map();
for (const n of data.nodes) {
  const where = `node "${n.id ?? n.label ?? '<unnamed>'}"`;
  if (!n.id || typeof n.id !== 'string') errors.push(`${where}: missing string "id"`);
  else if (!SNAKE.test(n.id)) errors.push(`${where}: id must be snake_case`);
  else if (ids.has(n.id)) errors.push(`${where}: duplicate id`);
  else {
    ids.add(n.id);
    byId.set(n.id, n);
  }

  if (!n.label || typeof n.label !== 'string') errors.push(`${where}: missing "label"`);
  if (!n.type || typeof n.type !== 'string' || !NODE_TYPES.includes(n.type))
    errors.push(`${where}: type "${n.type}" not one of ${NODE_TYPES.join(', ')}`);
  else checkNodeAttrs(where, n);

  // Mirrors IMPORTANCE_MAX / GENERALITY_MAX in src/graph/concepts.ts — keep in sync.
  if (n.importance !== undefined && (!Number.isInteger(n.importance) || n.importance < 1 || n.importance > 10))
    errors.push(`${where}: importance must be an integer 1–10`);
  if (n.generality !== undefined && (!Number.isInteger(n.generality) || n.generality < 1 || n.generality > 10))
    errors.push(`${where}: generality must be an integer 1–10`);
  if (n.epistemicStatus !== undefined) {
    if (typeof n.epistemicStatus !== 'string' || !n.epistemicStatus.trim())
      errors.push(`${where}: epistemicStatus must be a non-empty string (delete the field if unknown)`);
    else if (!EPISTEMIC_STATUSES.includes(n.epistemicStatus))
      warn.push(`${where}: unknown epistemicStatus "${n.epistemicStatus}" — add it to conceptVocabulary.json if this is a new status`);
  }
  if (n.review !== undefined) errors.push(`${where}: "review" (an open question for the author) is no longer a field — delete it`);
  checkTags(where, n.tags);
}

const edgeIds = new Set();
const degree = new Map([...ids].map((id) => [id, 0]));
const casingByType = new Map();
const tripleSeen = new Set();
const strictPrereqsByNode = new Map([...ids].map((id) => [id, []]));
const goalOfByNode = new Map([...ids].map((id) => [id, []]));

for (const e of data.edges) {
  const where = `edge "${e.id ?? '<unnamed>'}"`;
  if (!e.id || typeof e.id !== 'string') errors.push(`${where}: missing string "id"`);
  else if (edgeIds.has(e.id)) errors.push(`${where}: duplicate id`);
  else edgeIds.add(e.id);

  const sourceOk = typeof e.source === 'string' && ids.has(e.source);
  const targetOk = typeof e.target === 'string' && ids.has(e.target);
  if (!sourceOk) errors.push(`${where}: unknown source "${e.source}"`);
  if (!targetOk) errors.push(`${where}: unknown target "${e.target}"`);
  if (sourceOk && targetOk && e.source === e.target) errors.push(`${where}: self-loop (source === target)`);

  if (typeof e.relationship !== 'string' || !e.relationship.trim()) {
    errors.push(`${where}: missing "relationship"`);
  } else {
    const type = normalizeRelationship(e.relationship);
    if (!type) {
      errors.push(
        /^assumes/i.test(e.relationship.trim())
          ? `${where}: "assumes" isn't a relation any more — write the assumption into the source concept's "assumes" instead (docs/AUTHORING.md)`
          : `${where}: unknown edge type "${e.relationship}" — add it to conceptVocabulary.json first`,
      );
    } else {
      if (sourceOk) degree.set(e.source, degree.get(e.source) + 1);
      if (targetOk) degree.set(e.target, degree.get(e.target) + 1);

      const variants = casingByType.get(type) ?? new Map();
      variants.set(e.relationship, (variants.get(e.relationship) ?? 0) + 1);
      casingByType.set(type, variants);

      if (sourceOk && targetOk) {
        const triple = `${e.source}\u0000${e.target}\u0000${type}`;
        if (tripleSeen.has(triple)) warn.push(`${where}: duplicate (source, target, type) — "${e.source}" → "${e.target}" as "${type}" already exists`);
        else tripleSeen.add(triple);

        if (type === STRICT_PREREQ) strictPrereqsByNode.get(e.target)?.push(e.source);
        // "G is a learning goal of C" puts C on G's path, like "C is a strict prerequisite for G".
        if (type === GOAL_OF) goalOfByNode.get(e.source)?.push(e.target);
        const ruled = relationRuleProblem(type, byId.get(e.source)?.type, byId.get(e.target)?.type);
        if (ruled) warn.push(`${where}: ${ruled}`);
        // Fluff is fun mode only: it must never pull a joke into a learning path.
        if (type === STRICT_PREREQ && [e.source, e.target].some((id) => byId.get(id)?.type === 'fluff'))
          errors.push(`${where}: a fluff node can't be part of a "${STRICT_PREREQ}" relation — use "relates" or another relation`);
      }
    }
  }

  if (e.conditions !== undefined)
    errors.push(
      `${where}: relations don't carry "conditions" — what a relation holds under is its "assumes", as { "label", "description" } (docs/AUTHORING.md)`,
    );
  for (const key of ['description', 'derivation'])
    if (e[key] !== undefined && (typeof e[key] !== 'string' || !e[key].trim()))
      errors.push(`${where}: "${key}" must be text (Markdown + LaTeX), or left out`);
  if (e.review !== undefined) errors.push(`${where}: "review" (an open question for the author) is no longer a field — delete it`);
  // A learning goal's importance and generality for the concept at the other end.
  for (const key of ['importance', 'generality']) {
    if (e[key] === undefined) continue;
    if (![e.source, e.target].some((id) => byId.get(id)?.type === 'learning_goal'))
      errors.push(`${where}: "${key}" is only for a relation with a learning goal at one end`);
    else if (!Number.isInteger(e[key]) || e[key] < 1 || e[key] > 10) errors.push(`${where}: ${key} must be an integer 1–10`);
  }
}

for (const [type, variants] of casingByType) {
  if (variants.size > 1) {
    const list = [...variants].map(([raw, count]) => `"${raw}" (${count}×)`).join(', ');
    warn.push(`relationship "${type}" authored in multiple casings: ${list} — same edge type once normalized`);
  }
}

// Layers 2 and 3 of a concept (optional): its tags (checked with the node, checkTags) and how
// it's written. Mirrors UNCHARACTERISED_TYPES in src/data/types.ts — keep in sync.
const UNCHARACTERISED_TYPES = ['learning_goal', 'resource', 'fluff'];
for (const n of data.nodes) {
  const where = `node "${n.id}"`;
  const fields = ['tags', 'expressions'].filter((k) => n[k] !== undefined);
  if (fields.length && UNCHARACTERISED_TYPES.includes(n.type))
    errors.push(`${where}: a ${n.type} has no ${fields.map((k) => `"${k}"`).join(' or ')}, delete it`);
  if (n.physicalRole !== undefined || n.mathematicalCharacter !== undefined)
    errors.push(`${where}: "physicalRole" and "mathematicalCharacter" are now "tags": { "semantic", "representation" } (docs/AUTHORING.md)`);
  if (n.expressions === undefined) continue;
  if (!Array.isArray(n.expressions) || n.expressions.length === 0 || n.expressions.some((x) => !x || typeof x !== 'object' || Array.isArray(x))) {
    errors.push(`${where}: "expressions" must be a non-empty list of { "tex", "note" } — delete the field if there's nothing to say`);
    continue;
  }
  n.expressions.forEach((x, i) => {
    const at = `${where}: expression ${i + 1}`;
    for (const key of Object.keys(x)) if (!['tex', 'note', 'plain', 'variables'].includes(key)) errors.push(`${at}: unknown field "${key}"`);
    if (typeof x.tex !== 'string' || !x.tex.trim()) errors.push(`${at}: needs "tex", its LaTeX`);
    else checkLatex(where, `expression ${i + 1}`, x.tex);
    if (x.note !== undefined && (typeof x.note !== 'string' || !x.note.trim())) errors.push(`${at}: "note" must be text, or left out`);
    if (x.plain !== undefined && (typeof x.plain !== 'string' || !x.plain.trim())) errors.push(`${at}: "plain" must be text, or left out`);
    if (x.variables !== undefined) checkVariables(where, `expressions[${i}].variables`, x.variables);
  });
}

// `assumes`: what a concept takes for granted, in words — { label, description?,
// concept? }. Not a relation, so it draws no line; one may point to a concept.
const ASSUMPTION_KEYS = new Set(['label', 'description', 'concept']);
const assumedIds = new Set();
const linksOut = new Set();
for (const n of data.nodes) {
  if (n.assumes === undefined) continue;
  const where = `node "${n.id}"`;
  if (!Array.isArray(n.assumes) || n.assumes.some((a) => !a || typeof a !== 'object' || Array.isArray(a))) {
    errors.push(
      `${where}: "assumes" must be a list of assumptions, each { "label", "description" } (and "concept" when one is on the map)`,
    );
    continue;
  }
  if (n.assumes.length === 0) errors.push(`${where}: "assumes" is empty — delete the field if it assumes nothing`);
  const seen = new Set();
  n.assumes.forEach((a, i) => {
    const at = `${where}: assumption ${i + 1}`;
    for (const key of Object.keys(a)) if (!ASSUMPTION_KEYS.has(key)) errors.push(`${at}: unknown field "${key}"`);
    for (const key of ['label', 'description', 'concept'])
      if (a[key] !== undefined && (typeof a[key] !== 'string' || !a[key].trim()))
        errors.push(`${at}: "${key}" must be text, or left out`);
    if (a.label === undefined && a.concept === undefined) errors.push(`${at}: needs a "label" (or a "concept" it points to)`);
    if (typeof a.concept === 'string') {
      if (a.concept === n.id) errors.push(`${at}: a concept can't assume itself`);
      else if (!ids.has(a.concept)) errors.push(`${at}: points to "${a.concept}", which isn't a concept`);
      assumedIds.add(a.concept);
      linksOut.add(n.id);
    }
    const key = typeof a.concept === 'string' ? `concept:${a.concept}` : `text:${String(a.label ?? '').trim().toLowerCase()}`;
    if (seen.has(key)) errors.push(`${at}: listed twice`);
    seen.add(key);
  });
}
// A relation's `assumes`: what it holds under — the same { label, description?, concept? }.
for (const e of data.edges) {
  if (e.assumes === undefined) continue;
  const where = `edge "${e.id}"`;
  if (!Array.isArray(e.assumes) || e.assumes.length === 0 || e.assumes.some((a) => !a || typeof a !== 'object' || Array.isArray(a))) {
    errors.push(`${where}: "assumes" must be a non-empty list of { "label", "description" } (and "concept" when one is on the map)`);
    continue;
  }
  e.assumes.forEach((a, i) => {
    const at = `${where}: assumption ${i + 1}`;
    for (const key of Object.keys(a)) if (!ASSUMPTION_KEYS.has(key)) errors.push(`${at}: unknown field "${key}"`);
    for (const key of ['label', 'description', 'concept'])
      if (a[key] !== undefined && (typeof a[key] !== 'string' || !a[key].trim())) errors.push(`${at}: "${key}" must be text, or left out`);
    if (a.label === undefined && a.concept === undefined) errors.push(`${at}: needs a "label" (or a "concept" it points to)`);
    if (typeof a.concept === 'string' && !ids.has(a.concept)) errors.push(`${at}: points to "${a.concept}", which isn't a concept`);
  });
}

// `figures`: pictures in content/media/<concept-id>/ — mirrors src/community/figures.ts.
const MEDIA_DIR = join(ROOT, 'content/media');
const FIGURE_FILE = /^([a-z0-9]+(?:_[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.(png|jpg|webp|gif)$/;
const FIGURE_MAX_BYTES = 1_000_000;
const MAX_FIGURES = 4;
const sniff = (b) =>
  b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png'
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg'
  : b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 ? 'gif'
  : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp'
  : null;
const usedMedia = new Set();
for (const n of data.nodes) {
  if (n.figures === undefined) continue;
  const where = `node "${n.id}"`;
  if (!Array.isArray(n.figures) || n.figures.length === 0) {
    errors.push(`${where}: "figures" must be a non-empty list of { "file", "alt", "credit", "caption"? }`);
    continue;
  }
  if (n.figures.length > MAX_FIGURES) errors.push(`${where}: at most ${MAX_FIGURES} pictures`);
  n.figures.forEach((f, i) => {
    const at = `${where}: picture ${i + 1}`;
    if (!f || typeof f !== 'object') return errors.push(`${at}: must be { "file", "alt", "credit" }`);
    for (const key of Object.keys(f)) if (!['file', 'alt', 'caption', 'credit'].includes(key)) errors.push(`${at}: unknown field "${key}"`);
    if (typeof f.alt !== 'string' || !f.alt.trim()) errors.push(`${at}: "alt" — what it shows, for people who can't see it — is required`);
    if (typeof f.credit !== 'string' || !f.credit.trim()) errors.push(`${at}: "credit" — where it's from and its licence — is required`);
    if (f.caption !== undefined && (typeof f.caption !== 'string' || !f.caption.trim())) errors.push(`${at}: "caption" must be text, or left out`);
    const m = typeof f.file === 'string' ? FIGURE_FILE.exec(f.file) : null;
    if (!m) return errors.push(`${at}: "file" must be "${n.id}/<name>.png" (or .jpg, .webp, .gif), under content/media/`);
    if (m[1] !== n.id) errors.push(`${at}: "${f.file}" belongs in content/media/${n.id}/`);
    usedMedia.add(f.file);
    const path = join(MEDIA_DIR, f.file);
    if (!existsSync(path)) return errors.push(`${at}: content/media/${f.file} doesn't exist`);
    const bytes = readFileSync(path);
    if (bytes.length > FIGURE_MAX_BYTES) errors.push(`${at}: content/media/${f.file} is larger than 1 MB`);
    if (sniff(bytes) !== m[3]) errors.push(`${at}: content/media/${f.file} isn't the kind of picture its name says`);
  });
}
if (existsSync(MEDIA_DIR))
  for (const dir of readdirSync(MEDIA_DIR))
    if (statSync(join(MEDIA_DIR, dir)).isDirectory())
      for (const file of readdirSync(join(MEDIA_DIR, dir)))
        if (!usedMedia.has(`${dir}/${file}`)) warn.push(`content/media/${dir}/${file} isn't a picture of any concept — delete it, or add it to the concept's "figures"`);

for (const id of ids) {
  // An assumption in words joins nothing on the map; one pointing to a concept does.
  const inAssumption = assumedIds.has(id) || linksOut.has(id);
  if (degree.get(id) === 0 && !inAssumption) warn.push(`node "${id}" has no edges`);
}
for (const n of data.nodes) {
  if (n.type === 'learning_goal' && ids.has(n.id) && !strictPrereqsByNode.get(n.id)?.length && !goalOfByNode.get(n.id)?.length)
    warn.push(`learning goal "${n.id}" has no path: nothing is a strict prerequisite for it, and it isn't "a learning goal of" anything`);
}

if (errors.length === 0) {
  // A path follows both, so neither may loop back through the other.
  const pathPrereqs = new Map([...strictPrereqsByNode].map(([id, ps]) => [id, [...ps, ...goalOfByNode.get(id)]]));
  const stuck = findCycle(pathPrereqs);
  if (stuck.length) errors.push(`cycle among "strict prerequisite for" and "is a learning goal of" edges involving: ${stuck.join(', ')}`);
}

const noImportance = data.nodes.filter((n) => n.importance === undefined).length;
if (noImportance)
  warn.push(`${noImportance} of ${data.nodes.length} nodes have no importance yet — how far out they stay visible falls back to connection count`);
const noGenerality = data.nodes.filter((n) => n.generality === undefined).length;
if (noGenerality)
  warn.push(`${noGenerality} of ${data.nodes.length} nodes have no generality yet — their circle size falls back to connection count`);
// Fluff makes no claim, so it needs no epistemic status (the card leaves it out).
const claims = data.nodes.filter((n) => n.type !== 'fluff');
const noStatus = claims.filter((n) => n.epistemicStatus === undefined).length;
warn.push(`${noStatus} of ${claims.length} nodes have no epistemicStatus yet — the card shows "To-do"`);

for (const w of warn) console.log(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s) in concepts.json`);
  process.exit(1);
}

const usedNodeTypes = new Set(data.nodes.map((n) => n.type)).size;
const usedEdgeTypes = casingByType.size;
console.log(
  `✓ content/concepts valid — ${data.nodes.length} nodes (${usedNodeTypes} types), ${data.edges.length} edges (${usedEdgeTypes} types), strict prerequisites acyclic`,
);
