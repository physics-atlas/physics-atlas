# Authoring Guide — adding concepts & relations

All content is the **concept graph**: concept-level nodes with 19 types and typed,
directional relations that read as sentences ("Einstein Field Equations leads to
Newtonian Gravity"). It renders as the "Concept map" tab (`?mode=concepts`), and the
"Community" tab (`?mode=community`) is where others propose additions and edits.

| You want to add… | Edit | Format |
|---|---|---|
| A **concept** | `content/concepts/nodes/<id>.json` | JSON — [see below](#where-concepts-live-one-file-each) |
| A **relation** between two concepts | `content/concepts/edges/<id>.json` | JSON — [see below](#writing-an-edge) |

Edit, run `npm run validate`, done. The site rebuilds the map automatically.

(The older topic layer — `topics.json`, the topic map, topic pages and the "Learning goal"
view — was retired in Decision 26. A learning goal is now a concept of type
`learning_goal`, and any concept can be a goal: see
[How the concept curriculum is built](#how-the-concept-curriculum-is-built).)

## Where concepts live: one file each

Every concept and every relation is its own small file in `content/concepts/`:

```
content/concepts/
├── graph.json                    { "version": 1 }
├── nodes/parallel_transport.json one concept
└── edges/e6.json                 one relation
```

```json
// content/concepts/nodes/parallel_transport.json
{
  "id": "parallel_transport",
  "type": "mathematical_method",
  "label": "Parallel Transport",
  "importance": 8,
  "generality": 8,
  "attrs": { "description": "…", "domain": "General relativity" }
}
```

```json
// content/concepts/edges/e6.json
{
  "id": "e6",
  "source": "tangent_vector",
  "target": "parallel_transport",
  "relationship": "Strict Prerequisite for"
}
```

- **To add a concept or relation, add a file; to change one, edit its file; to remove one,
  delete its file.** The file name must be the `id` plus `.json`, and the validator refuses
  a mismatch.
- **Why one file each:** every concept gets its own history (`git log content/concepts/nodes/parallel_transport.json`
  shows who changed it and when), and two people editing different concepts never conflict.
  The community-review work builds on this.
- **`src/data/concepts.json` is generated** from these files by `npm run build:content`
  (which `dev`, `build`, `validate` and `test` all run first). It isn't in git. Don't edit it:
  your changes would be overwritten. While `npm run dev` is running, saving a concept file
  recompiles automatically and the map reloads.
- Keep the files in the standard format: 2-space indentation, as above. The validator warns
  about a hand-formatted file. It still works, but its history becomes harder to read.
- The order of files doesn't matter. The map, the search and the lists sort concepts
  themselves.

## Domains

`attrs.domain` names the research area(s) a concept belongs to. It must come from the
`domains` list in `src/data/conceptVocabulary.json`, so the same field is always spelled the
same way. That matters: the community-review work will route proposals to experts by domain.
Separate several with " / ", for example `"General relativity / Astrophysics"`. To use a new
domain, add it to the list first, and `npm run validate` points out any typo.

> **Open for Sophie:** the list contains both `Relativity` (4 concepts) and the more specific
> `Special relativity` / `General relativity`. They were kept exactly as authored, so nothing
> changed meaning, but you may want to settle on one.

## Node types

The 19 types (key → what it means), from `src/data/conceptVocabulary.json`:

| Type | Meaning |
|---|---|
| `physical_system` | Physical system — a thing being modeled (spacetime, a nucleus, a plasma). |
| `property` | Property/quantity — an attribute of a system (curvature, half-life, four-velocity). |
| `phenomenon` | Phenomenon — an observed effect (gravitational lensing, alpha decay). |
| `process` | Process/dynamics — a change or evolution over time or space (diffusion, radioactive decay). |
| `model_regime` | Model — a simplified representation of a physical system or phenomenon that helps us understand or predict its behaviour (ideal gas, Bohr model, ΛCDM). The id stays `model_regime`; its name and definition are in conceptVocabulary.json. |
| `theory` | Theory/framework — an organised body of concepts and principles (general relativity, quantum field theory). |
| `mathematical_object` | Mathematical object — a function, operator, space, distribution or map (a wave function, a Hamiltonian, a vector space). |
| `mathematical_method` | Mathematical method — a mathematical procedure, or a field of maths used as a toolkit (parallel transport, linear algebra). |
| `equation` | Law/equation — a named equation, with its own attribute shape (below). |
| `method` | Method/technique — a technique applied to get a result (free body diagrams, an N-body simulation). |
| `experiment` | Experiment/evidence — an observation or apparatus (the 1919 eclipse expedition, RHIC). |
| `dataset` | Data/dataset — recorded measurements or simulation output (CMB maps, a galaxy catalogue). |
| `claim` | Claim/hypothesis — a proposition that can be tested (a dark-matter mass range is excluded). |
| `finding` | Finding/result — a reported outcome (a measured Hubble constant, a detected spectral line). |
| `learning_goal` | Learning goal — a "can do X" outcome; a small, minimal node (no `domain`). |
| `resource` | Educational resource — a text, video or quiz (no `domain`); proposable in the editor. |
| `misconception` | Misconception — a common wrong idea, linked to the concept it's about. |
| `other` | Other — belongs on the map but fits none of the kinds above; look for a closer one first. |
| `fluff` | Fluff — meant for entertainment and shared suffering, mixed with useful physics information and advice. Only shown in **fun mode** (below). |

### Fluff and fun mode

The map's **Fun mode** button (off on every visit) shows a playful side of the atlas:
every concept without a relation says so in a speech bubble — clicking it opens that
concept — and `fluff` concepts appear, with their relations. A fluff node is written
like any other concept, `"type": "fluff"`, with an `attrs.description`:

```json
{
  "id": "spherical_cow",
  "type": "fluff",
  "label": "Spherical cow",
  "importance": 5,
  "generality": 3,
  "attrs": { "description": "Assume a spherical cow in a vacuum…" }
}
```

Connect it with an ordinary relation (`relates`, `concerns`, …) to the concept it pokes fun
at. Rules: a fluff node can't be part of a `strict prerequisite for` relation (the
validator refuses it, so a joke never joins a learning path), needs no `epistemicStatus`,
and is left out of search, the concept list and the proposal editor's types while fun mode
is off. `content/concepts/nodes/sample_schrodingers_cat.json` is a sample — rename or
delete it (and its relation `e71`).

**What learners see.** Clicking a type in the concept map's legend opens its
definition from `conceptVocabulary.json` → `nodeTypeDefinitions`, keyed by the
type key above:

```json
"phenomenon": {
  "term": "Phenomenon",
  "definition": "An empirically observed or theoretically characterised effect …",
  "examples": ["Interference", "superconductivity"],
  "distinctions": ["Phenomenon versus process: …"]
}
```

`term` is the ontology's name for the type (shown when it differs from the short
label), `examples` is a list of short names, and `distinctions` spells out types
that are easy to confuse with this one (use `[]` when there are none). A type
with no entry shows "no agreed definition yet", and `npm run validate` warns about
it. Every type currently has one.

## Per-type `attrs`

| Type | Fields |
|---|---|
| Every type except `equation`, `learning_goal`, `resource` | `description` (required), `domain` (optional) |
| `mathematical_object`, `mathematical_method` | `description`, `formulas` (optional: `{equation, name?, variables?}[]` — how it works, LaTeX), `domain` (optional) |
| `equation` | `description`, `equation` (the main formula, LaTeX), `plain` (optional: what it says in plain words, no symbols), `variables` (`{symbol, meaning, plain?}[]`, symbols in LaTeX), `conditions` (`string[]`), `representations` (other forms, below), `domain` (optional) |
| `learning_goal` | `description` only — **no `domain`** |
| `resource` | `link` (http/https), `mediaType` (`mediaTypes` in conceptVocabulary.json: text, video, quiz, other — with `other`, say which kind in `mediaTypeOther`, e.g. `"podcast"`), how long it takes as text — `estimatedTime`, `readingTime`, `listeningTime` (at least one; a range fits: `"20–30 min"`), `access` (**required**, its access assessment — see [Access](#access--access-on-a-resource-decision-64) below), `accessibility` (optional, Markdown: anything about access the questions don't cover), `description` (optional: what it covers), `rating` (0–5) and `reviewCount` (integer) — both optional — **no `domain`** |

### Equations: LaTeX, and more than one way to write them

`equation` and every variable's `symbol` are **LaTeX**, typeset on the card exactly as
in the proposal editor's preview (`G_{\mu\nu}`, `\frac{8\pi G}{c^4}` — in the JSON file
every backslash is doubled: `"G_{\\mu\\nu}"`). `npm run validate`
warns about any that KaTeX can't typeset. `representations` lists other ways of writing
the same equation (for, say, `F = ma`) — each with a `name`, and optionally its own `equation`,
`plain` and `variables` as they're named in that form:

```json
"representations": [
  {
    "name": "In terms of momentum",
    "equation": "F = \\frac{dp}{dt}",
    "plain": "Force is how fast momentum changes.",
    "variables": [{ "symbol": "p", "meaning": "Momentum", "plain": "How much motion something carries" }]
  },
  { "name": "In a rotating frame" }
]
```

`plain` — on the equation, a representation, a mathematical object's or method's formula, or a variable — says it in
plain words for someone new to the notation. It's optional; the card shows "In plain words:
not written yet" under an equation without one.

A name alone is fine while the formula is still to come (the three on Einstein Field
Equations are names only). The six equations were written as Unicode text before
2026-10 (`Gμν + Λgμν = …`); they're now the same formulas in LaTeX.

In the proposal editor, a formula's variables follow its LaTeX (`src/lib/equationSymbols.ts`):
the symbols it's written with are listed until each is described, **Add these as
variables** makes a row for each with the symbol filled in, each symbol field suggests
the ones still to describe, and a row whose symbol isn't in the formula says so. A
symbol is a letter with its indices, accent or font (`T_{\mu\nu}`, `x^\mu`, `\vec{v}`,
`\mathbf{q}`); powers (`c` in `c^4`), operators (`\partial`, `\nabla_\mu`), the
exponential's `e` and `\pi` aren't. A row written with what the symbol depends on
(`\psi(x,t)`) counts as that symbol. It's a help, not a rule: a variable that isn't in the
formula can stay.

## Writing an edge

`source` + `relationship` + `target` must read as a sentence: *"{source
label} {relationship} {target label}."* The `relationship` string is looked
up (trimmed, case-insensitive) against the template table in
`conceptVocabulary.json` — an edge whose relationship isn't in the table
fails validation. The 30 known relationships (an assumption isn't one of them: it's
[`assumes` on the concept](#assumptions--assumes-on-the-concept)):

| `relationship` | Sentence template |
|---|---|
| `strict prerequisite for` | `{s} is a strict prerequisite for {t}.` |
| `is a prerequisite for` | `{s} is a prerequisite for {t}.` |
| `relates` | `{s} relates to {t}.` |
| `helps understand` | `{s} helps understand {t}.` |
| `described by` | `{s} is described by {t}.` |
| `has a` | `{s} has a {t}.` |
| `is one property of` | `{s} is one property of {t}.` |
| `is derived by` | `{s} is derived by {t}.` |
| `is derived from` | `{s} is derived from {t}.` |
| `is a condition of` | `{s} is a condition of {t}.` |
| `leads to` | `{s} leads to {t}.` |
| `depends on` | `{s} depends on {t}.` |
| `explains` | `{s} explains {t}.` |
| `links` | `{s} links to {t}.` |
| `is a` | `{s} is a {t}.` |
| `describes` | `{s} describes {t}.` |
| `happens in` | `{s} happens in {t}.` |
| `exhibits` | `{s} exhibits {t}.` |
| `under` | `{s} is under {t}.` |
| `predicts` | `{s} predicts {t}.` |
| `applies to` | `{s} applies to {t}.` |
| `valid under` | `{s} is valid under {t}.` |
| `uses` | `{s} uses {t}.` |
| `expressed by` | `{s} is expressed by {t}.` |
| `tested by` | `{s} is tested by {t}.` |
| `concerns` | `{s} concerns {t}.` |
| `requires` | `{s} requires {t}.` |
| `supported by` | `{s} is supported by {t}.` |
| `addresses` | `{s} addresses {t}.` |
| `approximates` | `{s} approximates {t}.` |
| `is a class of` | `{s} is a class of {t}.` |

The twelve from `exhibits` to `addresses` follow the intended pattern by node type (not enforced by the
validator):

| Source type | Relationship | Target type |
|---|---|---|
| Physical system | `exhibits` | Phenomenon |
| Model | `explains` / `predicts` | Phenomenon |
| Model | `applies to` | Physical system |
| Model | `uses` | Mathematical object or method |
| Model | `expressed by` | Law/equation |
| Model | `tested by` | Experiment |
| Learning goal | `concerns` | any physics node |
| Learning goal | `requires` | Learning goal |
| Learning goal | `supported by` | Educational resource |
| Learning goal | `addresses` | Misconception |

On the concept map every edge carries its relationship name as a label along
the line (hidden when zoomed far out, larger when the edge is highlighted);
hovering the line enlarges its name and pops out the two concepts it joins.
The full sentence appears in each concept's card under **Relations**.

Adding a new relationship type means adding a row to `conceptVocabulary.json`
first — the validator refuses any edge whose relationship isn't in the table — **and
putting it in one of the broader categories** (`relationCategories` in the same file);
the validator refuses a type without one. The categories group the relation filters and
the relations on a page; a new type has to fit one of them:

| Category | Relationships |
|---|---|
| Learning order | strict prerequisite for, is a prerequisite for, helps understand |
| Dependence | depends on, requires, uses |
| Derivation | is derived from, is derived by, approximates, leads to |
| Description | describes, described by, expressed by |
| Explanation and prediction | explains, predicts |
| Evidence | tested by, supported by, addresses, concerns |
| Classification and parts | is a, is a class of, has a, is one property of |
| Occurrence | exhibits, happens in, applies to |
| Conditions | is a condition of, valid under, under |
| Association | relates, links (when no more specific kind fits) |

**Relations fixed by kind** (Decision 52, `src/community/relationRules.ts`): an educational
resource is connected only with `helps understand`, from the resource; two learning goals
with `is a prerequisite for`, `strict prerequisite for` or `helps understand`; a learning
goal and any other concept only with `is a learning goal of`, from the goal. The editor
offers only these; the validator warns about older relations that break the rule.

Three of them — Classification and parts, Description and Derivation — are **nesting
kinds** (`"nests": true`): in the atlas pages' contents a relation of these kinds counts as
one step between two topics, any other as two. Every concept below the greatest
generality goes under the closest concept more general than it (Decision 39), so these
relations are what nest one topic inside another; a new category says whether it nests.

### How two concepts connect: `description` and `derivation`

Clicking a line opens the relation's card (so does **Details** beside it in a concept's
**All relations**): its type, the two concepts, and how they connect. Two optional
fields, both Markdown with LaTeX (`$…$` inline, `$$…$$` on its own line):

```json
{
  "id": "e13",
  "source": "einstein_eq",
  "target": "newtonian_gravity",
  "relationship": "leads to",
  "description": "Sample: a sentence or two on how the two are linked, with $x$ inline.",
  "derivation": "Sample: the first step …\n\n$$a = b$$\n\nso the second follows."
}
```

`description` is a few sentences on how they're linked; `derivation` shows, step by
step, how one follows from the other. Leave either out until it's written — the card says
*Not described yet* / *No derivation yet*. (The example only shows the format.)

### When a relation holds only under an assumption: `assumes` on the relation

Some relations hold only in a limit or a regime ("approximates … under the assumption of
small velocities"). Say so on the relation, in the same shape as a concept's assumptions
below — a `label`, an optional `description`, an optional `concept` it points to:

```json
{
  "id": "e13",
  "source": "einstein_eq",
  "target": "newtonian_gravity",
  "relationship": "leads to",
  "assumes": [{ "label": "Sample: weak fields", "description": "Sample: and speeds far below c." }]
}
```

It shows on the relation's card and page ("Under the assumption of") and beside the
relation on each concept's page. This is about the relation only; what a concept always
takes for granted goes in the concept's own `assumes`. The editor has it under each
relation: **Under the assumption of…**.

### A relation type that isn't there yet

The editor's relation list shows the types already used between the two kinds of concept
(in either direction), plus **relates to**. When none of them fits, it ends with **Other…**:
start typing to pick a relation used elsewhere on the atlas (suggested as you type), or write a
new relation as it reads between the two (lower case, e.g. "is a limit of") and choose
which broader kind it is. The proposal carries it (`relationTypes`), and its pull request
adds it to `conceptVocabulary.json` — the sentence template ("{s} is a limit of {t}.")
and its place in the category — so the type arrives with the relation that needs it.

## Access — `access` on a resource (Decision 64)

Every educational resource says what access it provides. The taxonomy is organised by **the kind of access a
resource gives**, never by disability, and lives in `src/data/accessTaxonomy.json` (shared by the editor, the
card and the validator): seven categories (visual; auditory; physical access and input; cognitive and language;
mathematical; engagement and flexibility; practical), each a list of capabilities asked as observable questions.

```json
"access": {
  "format": "video",
  "status": "self_reported",
  "answers": { "captions": "yes", "transcript": "no", "keyboard": "unsure", "worked_examples": "na" }
}
```

- `format`: what kind of resource it is (`formats`: text, pdf, video, audio, simulation, website, slides, image,
  exercise, other). It decides which questions are asked: a capability's `formats` lists the kinds it applies to.
- `answers`: **every** question its format asks, each `yes`, `no`, `unsure` (Not sure) or `na` (Doesn't apply) —
  and no others. Not knowing is an answer: `unsure`.
- `status`: how the answers were established — `self_reported` (the contributor's claim), `checked` (each answer
  checked specifically), `user_tested` (tried with the relevant access method). An automatic checker only confirms
  what it tests; it never makes a whole resource `checked`.

## Pictures — `figures` on the concept

A concept can carry up to four pictures, shown on its card and its page. Each is a file
in `content/media/<concept-id>/` (PNG, JPEG, WebP or GIF, at most 1 MB; no SVG, which can
carry scripts) and an entry in the concept's top-level `figures`:

```json
"figures": [
  {
    "file": "vector_space/sample-arrows.png",
    "alt": "Sample: two arrows from one point, and their sum.",
    "caption": "Sample: adding two vectors, $\\mathbf u + \\mathbf v$.",
    "credit": "Sample: own work, CC BY 4.0"
  }
]
```

`alt` says what the picture shows for someone who can't see it, and is read out in its
place — required. `credit` says where it's from and under what licence — required; only
pictures that may be shared go in. `caption` (Markdown + LaTeX) is optional. The validator
checks the file exists, is the kind its name says and isn't too large, and warns about a
file in `content/media/` that no concept uses. The editor's **Pictures** field takes a
file, makes a large one smaller (to 1600 px), and asks for the description and credit;
the picture goes into the same pull request.

## Layers 2 and 3: `tags` and `expressions` (Decisions 55, 57)

Optional, on the concept itself (not in `attrs`), and not for learning goals, resources or
fluff. Layer 1 is the concept's kind; layers 2 and 3 are tags, several words per layer:

```json
"tags": {
  "semantic": ["State characteristic", "Conserved quantity (under appropriate conditions)"],
  "representation": ["Scalar", "Extensive (for ordinary additive systems)"]
},
"expressions": [
  { "tex": "E" },
  { "tex": "E = T + V", "note": "in a suitable mechanical model" },
  {
    "tex": "E = mc^2",
    "note": "rest energy",
    "plain": "Mass at rest holds energy.",
    "variables": [{ "symbol": "m", "meaning": "rest mass" }, { "symbol": "c", "meaning": "speed of light in vacuum" }]
  }
]
```

- `semantic` — **What role does it play in physics?** (Kinematic, Dynamical, Conserved,
  Interaction-related, Thermodynamic, Geometrical, Probabilistic, Observational, State characteristic …)
- `representation` — **How is it represented?** (Scalar, Vector, Tensor, Function, Field,
  Operator, Differential form, Equation, Distribution, Extensive, Intensive …)

The words are free. The editor suggests the starting ones (`conceptVocabulary.json` →
`tagLayers`) and every tag some concept already carries, so a new tag is suggested to
others once a concept with it is on the map. Each tag trimmed, at most 80 characters (room
to qualify one), at most 12 per layer, none twice (whatever its capitals); leave out a layer
with none. (Until 2026-11-25 these were `physicalRole` and `mathematicalCharacter`; the
validator now asks for `tags` instead.)

`expressions`: how it's written. An expression's `tex` is LaTeX (checked to typeset), its
`note` where that form applies; optionally `plain`, what it says in plain words (Markdown), and
`variables`, as an equation's (`{ symbol, meaning, plain? }`). The list is non-empty when present. The physical domain is the
concept's `attrs.domain`. The card and page show **Physical role**, **Mathematical
character**, the physical domain and the expressions, only when there are any.

## Assumptions — `assumes` on the concept

What a concept takes for granted — a limit, an approximation, a condition — is written
on the concept itself, in an optional top-level `assumes`: a list, each entry a short
`label` and, if it helps, a longer `description`. An assumption doesn't need a concept
of its own. When the map does have one, `concept` points to it (the label can then be
left out — the concept's name is used):

```json
{
  "id": "sample_model",
  "type": "model_regime",
  "label": "Sample model",
  "assumes": [
    { "label": "Sample limit", "description": "Sample: what exactly is taken for granted." },
    { "concept": "sample_property" }
  ],
  "attrs": { "description": "Sample: …" }
}
```

It isn't a relation, so no line is drawn — assumptions will be common, and a line for
each would clutter the map. Instead the concept's card lists them under a type-specific
heading (**Valid under** for a model or theory, **Applies under** for a phenomenon —
also through the system or model it's linked to — **Conditions** for a physical system,
**Assumes** otherwise), each in its words with its description under it. One that points
to a concept is a link to it; that concept's card lists **Assumed by**, selecting either
marks the other on the map with a dotted outline, and the layout keeps them near each
other. Rules: each entry needs a `label` or a `concept`; `concept` must be a concept,
not this one; nothing listed twice (the same concept, or the same words); leave the field
out when there are none. The proposal editor has an **Assumes** field: a row per
assumption, and a search to add one that points to a confirmed concept.

Until 2026-10 assumptions were text on a relation (`"conditions": [{ "label": … }]`);
each moved into the `assumes` of the relation's source, in the same words. A relation
that holds only under an assumption now says so in its own `assumes` (above). The
validator refuses `conditions` on a relation, and `assumes` as a relationship.

An equation's own `attrs.conditions` (plain strings, see above) stays as it is.
That list describes the equation itself.

## How the concept curriculum is built

Any concept can be picked as a goal with `?mode=concepts&goal=<id>` (the card's
"★ Show path to this" was retired for now, Decision 48). Two relations build a path: `strict prerequisite for`,
and `is a learning goal of` read backwards (`G is a learning goal of C` puts C on G's
path, as `C is a strict prerequisite for G` would). The goal's steps are every concept
reachable backwards over those, in reading order (a concept comes after everything it
needs; ties go to the shallower concept, then alphabetically by id).
A resource joins every step it's linked to, by any relation; all other relations are
shown as context on the card but never add a step. If another relation (e.g.
`depends on`) should pull concepts into paths, that's a one-line change — ask
for it.

A goal with neither produces a one-step path (just the goal) with a "No prerequisites
are linked to this goal yet" note — currently `lg_alpha_decay_nucleons` and
`lg_alpha_radiation_properties`.

### A learning goal's importance and generality, per concept

A relation with a learning goal at one end may carry `importance` and `generality`
(1–10): how central the goal is for the concept at the other end, and how broad it is
there. A goal linked to two concepts can rate differently for each. The concept's card
lists its learning goals by that importance; the relation's card shows both. The
validator refuses them on any other relation.

```json
{ "id": "…", "source": "predict_…", "target": "alpha_decay", "relationship": "is a learning goal of", "importance": 8, "generality": 3 }
```

## `generality` (1–10): the circle's size

An optional integer, 1 (most specific) to 10 (most general). It sets the size of
the concept's circle on the map. Each step makes the circle 1.5× wider, so 10 is
almost 40 times the size of 1:

| Generality | 1 | 2 | 4 | 6 | 8 | 10 |
|---|---|---|---|---|---|---|
| Circle radius (px at zoom 1) | 7 | 10 | 23 | 53 | 118 | 270 |

From generality 6 up, the name is written **inside** the circle, like a region's
name on a map, and grows with it. Zoom in far enough that a circle is wider than
the screen and it fades to a faint outline: you've zoomed past it, and what's
around it takes over.

The 12 values from Sophie's sheets (on the old 1–5 scale) were doubled. The
other concepts got a **placeholder** generality from Claude's old importance
value (also doubled). Change them freely. A missing value falls back to a
connection-count estimate (learning goals 1).

## `importance` (1–10): how close you have to zoom to see it

An optional integer, 1 (minor detail) to 10 (landmark) — the same range as
generality. The map works like a street map: zoomed out you see only the
landmarks, and zooming in reveals more and more specific concepts, with the
relations between them. Every value is its own depth — each step lower needs a
zoom about 1.5× closer:

| Importance | Appears at |
|---|---|
| 10 | always |
| 9 | before the whole-map view |
| 8 | the whole-map view |
| 6 | 2.4× closer |
| 4 | 5.7× closer |
| 2 | 13× closer |
| 1 | about 21× closer |

(Until 2026-10 the scale ran 1–50. Every value was divided by 5 — 50 → 10, 40 →
8, 30 → 6, 20 → 4, 10 → 2 — so each concept stayed at exactly the depth it had.)

So to have very specific concepts around *Dark Matter* show only when you're
right next to it, give them a low importance; they sit next to it because
they're connected to it. A concept you've selected, its direct connections, and
every step of an active goal path always stay visible, whatever their
importance. Hovering a concept also shows its hidden neighbours. **Show all
concepts** in the map controls turns the depth off.

Every concept has a **placeholder** importance assigned by Claude (landmark
theories and frameworks 10, learning goals and resources 2–4).
Change them freely. A missing value falls back to a connection-count estimate
(learning goals 1).

The two are independent on purpose. A very general idea can still be a minor
stop on this map (a big circle that only appears up close), and a narrow one can
be a landmark (a small circle that's always there).

## What a concept's card shows

Clicking a concept highlights its direct connections in both directions (silver
leads into it, gold leads out of it) and opens its card: the
description, the epistemic status, then sections that depend on its type —
e.g. a phenomenon lists what it applies under (what it assumes, or what the
system/model that exhibits it assumes), where it is seen and what explains
it, plus its learning goals (still TBD). The sections are configured per type in
`src/graph/cardSections.ts`; they list linked concepts of the right type in
either edge direction, so they fill in as you add edges. Every relation is
also listed under **All relations**.

## Atlas pages — `content/pages/<id>/depth-<n>.md`

Every concept has a page in the atlas pages (`?mode=page&concept=<id>`), and so does every
relation (`?mode=page&relation=<id>`, from its card's information for now). A concept's
page shows what the map knows — the definition, the equation or formulas, what it
assumes, how it connects (first and second-order connections) — and what its authors
have written, in the same **Markdown + LaTeX** as the cards: one file per depth.

```
content/pages/<concept-id>/depth-1.md
content/pages/<concept-id>/depth-2.md
```

Depths have no names: depth 1 first, each deeper one going further — as many as the
concept needs. Readers choose how deep to read (and the choice carries to the next page).
Each depth stands on its own; it needn't repeat what the map already shows.

| Write | For |
|---|---|
| `## Heading`, `### Subheading`, `#### Smaller` | headings (`#` is the page's own title, the concept's name) |
| `**bold**`, `*italic*`, `` `code` `` | as on the cards |
| `- item`, `1. numbered item` | lists; an indented line continues the item above |
| `$x^2$` / a paragraph that is `$$x^2$$` | maths in a sentence / on its own line, typeset by KaTeX (with MathML for screen readers) |
| a line `::: definition`, the text, a line `:::` | a block: `definition`, `theorem`, `lemma`, `example`, `remark`, `checkpoint` are numbered within the page's section — on page 3.1, *Definition 3.1.1* |
| `::: theorem A title` | a block with a title |
| `::: objectives`, `::: proof` | not numbered |
| `[[concept_id]]`, `[[concept_id\|words]]` | a link to a concept's page (named after it when the words are left out) |
| `[[relation:edge_id\|words]]` | a link to a relation's page |
| `[words](https://…)` | a link to the web (https or http only) |

Blocks don't nest. `npm run build:content` checks every depth (`scripts/check-pages.mjs`)
and stops, naming the file and line, if a folder isn't a concept's page, the depths
aren't `depth-1, depth-2…` without gaps, a depth is empty or over 100k characters, a
block is left open, a link points to a concept or relation that isn't on the map, or
maths won't typeset — the proposal editor runs the same maths check on each depth
(`src/lib/pageMaths.ts`), so a page is fixed before it's proposed. LaTeX that only works
in display (`\begin{equation}`, `\begin{aligned}`) has to be between `$$ … $$` on lines
of its own, not `$ … $`. The site shows the files as they are (`src/data/pageSources.ts`):
the format is parsed into page elements by `src/lib/pageText.ts`, never inserted as
HTML.

A page is written **on the page itself** (Decision 49): **✎ Edit this page** opens a text
per depth, **Add a deeper level**, and a preview drawn by the same renderer as the
published page. The text goes into an edit draft of the concept, kept in the browser;
**Review and submit** opens that draft in the Community view, and the page goes into the
same pull request as the rest of the edit. A new concept needs no page of its own to be
proposed: its page exists from the start, built from its card, and is written once the
concept is on the map.

## `epistemicStatus`

An optional top-level string on any node saying how settled the concept is,
e.g. `"epistemicStatus": "Candidate"` (Wave Dark Matter). It appears on the
concept's card; a missing value shows a **To-do** marker. Known values live in
`conceptVocabulary.json` → `epistemicStatuses`; using a new value is fine but
the validator warns until you add it there. Leave the field out rather than
writing an empty string.

## Ids

Ids stay **snake_case**, exactly as exported from Sophie's CSVs
(`quark_gluon_plasma`, `lg_pt_3`), kept for traceability back to her source
files.
Concepts added through the proposal editor get a slug of their name plus a short
random suffix (`jeans_scale_k3f9`), so two proposals never pick the same id.

## Taking in a proposal from the editor

The proposal editor (`?mode=community` → **Propose a concept**) exports
exactly the files a merge adds:

1. **Download the files** gives `<id>.json` for the concept and `<id>_e1.json`, `<id>_e2.json`, …
   for its relations. Put the first into `content/concepts/nodes/` and the rest into
   `content/concepts/edges/`.
2. Run `npm run validate`. The files are already in the canonical format and carry no
   positions; the map lays the concept out like any other.
3. The proposer's **pull-request text** (title, what it adds, sources and evidence) is the
   description for the commit or pull request. The sources are for reviewers and stay out of
   the concept files. (Proposals no longer carry a claim — Decision 49; older ones may.)
4. Check `generality` (circle size, 1–10) and `importance` (zoom visibility, 1–10). The
   proposer may have suggested them; if a field is missing, set it yourself, or the concept
   falls back to a size and visibility estimated from its connections.

**An edit** (from **✎ Propose an edit** on a concept's card) exports the concept's file under
its own name: it **replaces** the old one. Its new relations are extra files, and the
relations it removes are listed as files to **delete**. Fields the form doesn't show (equation
conditions, epistemic status, a curated rating) are carried over unchanged.

**A proposal that depends on another one** (its pull-request text has a **Depends on**
section) relates to a concept that isn't accepted yet. Take in the one it depends on first.
If you reject that one, delete the dependent proposal's relation files that point at it, and
take in the rest as usual.

## Before committing

```bash
npm run validate
```

This compiles `content/concepts/**` into the map, then checks it. Catches:
duplicate or malformed ids, relations pointing at concepts that don't exist,
unknown types and relation names, cycles in `strict prerequisite for` and
`is a learning goal of` (A needs B needs A), and missing fields. If it prints `✓ content/concepts valid`, the
site will render.

Lines starting with `⚠` are advisories, not failures — for example a learning
goal with no path (no `strict prerequisite for` into it, not `a learning goal of`
anything), or concepts without
an `epistemicStatus` yet.

## Rules of thumb for good graph shape

- A concept with more than ~5 strict prerequisites is probably too broad — split it.
- If two concepts always appear together, consider merging them.
- Prefer adding a *humbler* intermediate goal over one giant leap — paths that
  end at different depths are a feature of this site.
