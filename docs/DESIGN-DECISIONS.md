# Design Decisions — Sophie SciCom (Physics Prerequisite Graph)

> Decision log, 2026-07-02. Every option is preserved here as a possible future
> pathway — the "Chosen" marks the current path, not a closed door. When we
> divert, add a dated note under the relevant section instead of deleting.

## Vision

An accessible database of physics learning content organized as a
**prerequisite DAG** (directed acyclic graph — not a tree: topics like
calculus and mechanics feed many paths). A final learning goal (e.g.
cosmology) sits at the top and connects down through prerequisites to
fundamentals. Content (books, YouTube lectures, courses) is attached to each
topic. A student picks a goal — ambitious (cosmology) or humble (special
relativity) — and gets a generated curriculum. **v1 is fully static: no backend.**

> *2026-10:* the topic layer is retired (Decision 26) — the concept graph, with any concept
> as a goal, is the whole site, and a small Cloudflare backend takes community proposals
> (Decision 25).

---

## Decision 1 — Stack

| Option | Status | Notes |
|---|---|---|
| **React + TypeScript + Vite** | ✅ Chosen | Typed schema, easy growth into curriculum/progress features, matches web-dev-agent template defaults. Deploys as pure static files. |
| Vanilla JS + Vite | ↩ pathway | Lighter; revisit if the app should become an embeddable widget. |
| Svelte + Vite | ↩ pathway | Leaner output; revisit if bundle size ever matters a lot. |

## Decision 2 — Graph visualization

| Option | Status | Notes |
|---|---|---|
| **Cytoscape.js + dagre layout** | ✅ Chosen | DAG layouts, pan/zoom, events, subgraph highlighting out of the box. |
| D3.js custom | ↩ pathway | Total visual freedom (animated path reveal, custom node cards) at ~2–3× effort. Revisit for a "wow" redesign. |
| React Flow (+ dagre/elk) | ↩ pathway | Rich React-component nodes (inline book/video badges). Revisit if node cards need to be much richer than Cytoscape styling allows. |

## Decision 3 — UI concept

| Option | Status | Notes |
|---|---|---|
| **Home → Concept map → Goal** (2026-10-01) | ✅ Current | Home's "Explore the concept map" button and the first header tab now open `?mode=concepts` (the concept map, Decision 12/13) instead of the topic full map. The topic full map has no nav entry point anymore but is unchanged and still reachable at `?mode=map` (alias `explore`); `TopicPage` "Show on map" and the Home hero search's topic hits still deep-link there, since concept ids can't resolve topic ids. **Learning goal** = curriculum + resources, unchanged. |
| Home → Map → Goal (updated 2026-07-03) | ↩ pathway | The previous current row: landing = cosmic hero (animated spiral galaxies, `Galaxy.tsx`) with hero search + featured-goal chips + "Explore the full map" opening the whole DAG (`large` GraphView variant), floating glass detail card — deliberately *no resources* there; "Build curriculum →" jumps into goal mode. Topic full map still at `?mode=map` (alias `explore`); restore by re-adding the tab + pointing `onExplore` back. |
| Goal-first as landing | ↩ superseded | The v1 landing (goal picker straight away). Still one click away via header tabs. |
| Curriculum-list-first | ↩ pathway | Linear syllabus view, graph secondary. Elements of it live inside goal mode (the ordered curriculum sidebar); could be promoted to its own view later. |

## Decision 4 — Content authoring

| Option | Status | Notes |
|---|---|---|
| **One JSON file + validator** | ✅ Chosen | `src/data/topics.json`, schema documented in `docs/AUTHORING.md`, `npm run validate` catches broken prereq refs, cycles, duplicate ids. |
| Markdown file per topic | ↩ pathway | Revisit when topics need long-form notes; compile step .md → JSON. |
| In-browser editor | ↩ pathway | Revisit when Sophie authors regularly and git editing becomes friction; admin view exports JSON. |

> **2026-07-17** — schema `version: 2`: topics gained optional `subtopics`
> (see Decision 7) and the file gained a top-level `skills` array (Decision 8).
> Still one JSON file + validator; both additions are backwards-compatible.

## Decision 5 — Visual identity (updated 2026-07-02)

**Cosmic dark theme** (user request, ref: dreiraum.studio feel — flowing,
premium, constant subtle motion):
- Deep-space ground `#070b14`, glass panels (`backdrop-filter` blur), Sora
  display face + system body, gradient title.
- Background: canvas starfield (drift + twinkle, `Starfield.tsx`) + three
  CSS nebula blobs (60–95s drift cycles). All motion respects
  `prefers-reduced-motion`. *(The starfield was removed in 2026-10, Decision 40; the nebulae stay.)*
- Node palette re-validated for the dark surface (`#0d1220`, dataviz
  six-checks, worst adjacent CVD ΔE 13.4): foundation `#199e70`, core
  `#3987e5`, advanced `#d55181` (violet failed protan vs blue — magenta
  chosen instead), goal `#d95926`. Light-theme palette preserved in git
  history (pre-redesign) as a pathway.

## Decision 6 — Deployment (default, not yet executed)

GitHub Pages (or Netlify drop) — the build is static. Note: this folder
currently lives inside the larger `dev-bru` git repo; before deploying, give
`sophie_scicom` its own repository.

## Decision 7 — Subtopic granularity (2026-07-17)

Motivation: "to understand the hydrogen atom I need eigenvalues from linear
algebra and integrals from calculus — not the whole courses." Curricula are
now computed at **unit** granularity: a unit is a whole topic (`hs-math`) or a
subtopic (`quantum-mechanics/hydrogen-atom`).

| Option | Status | Notes |
|---|---|---|
| **Nested `subtopics` inside topics** | ✅ Chosen | Map stays at 34 topic nodes; subtopics live in `topics.json` with cross-topic refs (`linear-algebra/eigenvalues-and-eigenvectors`). Subtopics are pickable as goals (search, goal dropdown, map-card chips) and produce minimal curricula grouped by parent topic ("only: …"). Progressive: unannotated topics keep working as one block. Logic in `src/graph/dag.ts` (`buildUnitGraph`, `expandedCurriculumFor`). |
| Subtopics as first-class map nodes | ↩ pathway | Most precise but ~150+ nodes on the map; revisit with clustering/zoom levels. |
| Cytoscape compound nodes (subtopics drawn inside topics) | ↩ pathway | Same data model would feed it; revisit if the map should show fine structure. |
| Separate file per topic's subtopics | ↩ pathway | Ties into the "Markdown file per topic" pathway of Decision 4. |

Data notes: annotating waves-oscillations surfaced a missing topic edge —
`linear-algebra → waves-oscillations` (normal modes are an eigenvalue
problem) — now added. Known simplification: `systems-of-odes` does not ref
linear algebra (LA is not a topic-ancestor of ODEs; keeps the validator
warning-free). Pilot annotation covers the hydrogen-atom chain: calculus-1,
linear-algebra, differential-equations, waves-oscillations, quantum-mechanics.
Classical-mechanics is the natural next topic to annotate (would shrink the
hydrogen path further) — pure data work, no code.

## Decision 8 — Soft skills as sidebar, not DAG nodes (2026-07-17)

| Option | Status | Notes |
|---|---|---|
| **Curated `skills` list, shown as a collapsible panel under every curriculum** | ✅ Chosen | Problem-solving, dimensional analysis, scientific computing, reading practice — habits, not prerequisites. Keeps the map clean. `SkillsPanel.tsx`. |
| Skill nodes in the graph | ↩ pathway | Would let topics require skills; revisit if skills ever gate content. |
| Per-topic skill tags | ↩ pathway | Finer targeting ("this topic is where you start computing"); revisit with more skills. |

## Decision 9 — Client feedback round 1: optional prerequisites, objectives, PDF export (2026-07-20)

Client asked for "clear learning goals; label mandatory and optional" and
"option to download material as PDF".

| Option | Status | Notes |
|---|---|---|
| **Optionality as `optionalPrerequisites` + two-closure curriculum** | ✅ Chosen | Mandatory closure M vs union closure F from the goal; a step is optional iff in F but not M (so an optional step's own prerequisites stay optional unless independently required). Order always computed on F — hiding optional steps is a pure filter, mandatory steps never reorder. Default: shown with "optional" badges + hide toggle. Dashed edges on the map. |
| Weighted/leveled edges (recommended/helpful/…) | ↩ pathway | More nuance than binary; revisit if Sophie needs it. |
| **`objectives` per topic/subtopic** | ✅ Chosen | "After this step you can …" bullets in step detail, map card, PDF. Pilot: QM + its 8 subtopics. |
| **PDF via always-rendered print sheet + `window.print()`** | ✅ Chosen | Dedicated `.print-sheet` (dark-on-white serif, checkbox glyphs, explicit URLs) shown only in `@media print`, scoped with `body:has(.print-sheet)`; no dependency. |
| Client-side PDF library (jsPDF etc.) | ↩ pathway | Real download button without print dialog; revisit if the print flow confuses users. |

Remaining client asks (simulations, exercises w/ hidden solutions, equation
popups, approach labels, ratings) recorded as feature-8…12 in BACKLOG.md with
the client's reference links.

## Decision 10 — Node color encodes category, not altitude (2026-08-30)

`Topic.level` (foundation/core/advanced/goal) drove node color but carried no
information the dagre `BT` layout wasn't already showing via height. What
learners actually want to read off the graph is the *kind* of node: a physics
field, a method/formalism, or a math concept.

| Option | Status | Notes |
|---|---|---|
| **`Topic.category?: 'field' \| 'method' \| 'math-concept'`, optional** | ✅ Chosen | Replaces `level` outright (`src/graph/categoryColors.ts`). Palette re-measured for both surfaces (`--page` dark `#070b14`, light `#f3f5fa`): field `#199e70` (5.78/3.12), method `#e2574c` (5.34/3.38), math-concept `#3987e5` (5.41/3.34), uncategorized `#7a86a0` — the light theme's existing `--muted` (5.38/3.35). Worst adjacent CVD pair (Machado matrices, ΔE76 Lab): Protanopie field/method 14.4; the neutral stays 18.9+ from every category so "not yet categorized" never reads as a fourth content group. Sophie's mapping (34/40 topics) is authoritative — six topics (`lagrangian-mechanics`, `optics`, `standard-model`, `quantum-gravity-frontiers`, `stellar-astrophysics`, `galaxies-large-scale-structure`) intentionally carry no `category` yet: an unclassified topic is a valid, permanent content state (render neutral grey, legend entry "Not yet categorized"), not a migration remnant the validator should flag. **Update (2026-08-30, Decision 11):** those six topics are gone — deleted outright in feature-14, not just left uncategorized. |
| Mandatory `category` | ↩ rejected | Would force Sophie to invent classifications for topics she doesn't yet have an opinion on — exactly the noise that makes color-coding untrustworthy. |
| Keep `level` alongside `category` | ↩ pathway | If the altitude information turns out to be useful after all (e.g. a "how advanced is this" filter), re-add it as a second optional field rather than reviving it as the color driver. |

Also decided:

- **Ziel-Highlighting (Explorer):** picking a learning goal on the map now
  marks it gold (`GraphView.tsx` `.goal-node`, reusing the existing
  gold/silver vocabulary from click-selection) and highlights the exact
  Unit-Closure via `goalPathFor()` (`src/graph/dag.ts`, a thin adapter over
  `expandedCurriculumFor` — no second traversal). Cross-topic **unit** edges
  are drawn on demand so the highlighted units don't render as disconnected
  islands when their parent topic isn't expanded.
- Form-coding per category (e.g. cytoscape `cut-rectangle` for `method`) —
  ↩ pathway, deliberately **not** built now. `width/height: 'label'` shapes
  change text metrics and would touch layout; the weak field/method
  red-green pair is instead covered by the mandatory text-label redundancy
  already required project-wide (node label, legend text, category text in
  map card / topic page / PDF header).
- Fine-grained (unit-level) goal highlighting in `GoalView` — ↩ pathway;
  `GoalView` still dims via the coarse `ancestorsOf`. Bringing the same
  `goalPathFor` treatment there is a follow-up, kept out of this feature to
  stay reviewable.
- A fourth content category (e.g. `application`) — ↩ pathway, revisit if the
  "uncategorized" group turns out to be a real cluster rather than a
  temporary gap.
- **Note (Decision 13):** category colour still applies to the topic views
  (full map, learning goal, topic page); only the concept map colours by node
  type — until feature-18 decides how the two datasets relate.

## Decision 11 — Real deletion, default-open subtopics, viewport-only hover-zoom (2026-08-30)

Direct feedback after the first look at feature-13 live: the six uncategorized
topics read as unfinished clutter, subtopics hid behind a toggle nobody
found, and hovering did nothing to help orient on the large map.

| Option | Status | Notes |
|---|---|---|
| **Delete the six uncategorized topics outright** (`lagrangian-mechanics`, `optics`, `standard-model`, `quantum-gravity-frontiers`, `stellar-astrophysics`, `galaxies-large-scale-structure`) | ✅ Chosen | Removed from `topics.json` with their prerequisite references cleaned up (not left as dangling ids). No new filter/hide logic needed — Search, Home, the legend and GraphView all just reflect the smaller list. Accepted content regression: `general-relativity`, `quantum-field-theory`, `black-holes-gravitational-waves` and `cosmology` each lose one prerequisite step; `quantum-mechanics` loses its only optional prerequisite. Sophie re-adds any of these later as properly `category`-tagged topics when she has real content for them. |
| Keep them, just hide from the map | ↩ rejected | Would need a second "hidden" concept next to the existing optional `category`; the six topics had no content or classification anyway — nothing worth preserving in the live data. |
| **Annotated topics default-open on the map** | ✅ Chosen | `expandedIds` now initializes to all topics with `subtopics`, not an empty set (`MapView.tsx`). The ⊕/⊖ toggle still works for manual collapse — this only changes the starting state. Makes subtopics part of the normal map reading experience instead of a feature nobody discovers, and is also the structural precondition for cheap hover-zoom below (child nodes already exist in the graph on hover, so zooming is a pure viewport op, never a re-layout). |
| **Hover-zoom as a pure `cy.animate({fit})` viewport op, gated to `large && !goalId`** | ✅ Chosen | Second, independent use of the same pattern the search-jump `focus` effect already uses (`GraphView.tsx`) — no new mechanism. Dwelling over an open topic node (`node.isParent()`) fits the viewport to that node + its children with padding, then reverts to the exact pre-hover pan/zoom on mouse-out; both directions animate (respecting `prefers-reduced-motion`) and use the project's existing 350ms interaction-timing convention (the double-tap window). Explicitly **not** a fisheye/lens distortion — cytoscape has no such primitive, and a real lens would fight the dagre layout. Gated off once a goal is picked (`goalId` set): the view is then deliberately pinned to the highlighted path, and re-fitting on every hover would fight that focus. |
| Fisheye / isolate-lens on hover | ↩ pathway | Would need a custom rendering layer (cytoscape has no built-in lens); revisit only if plain zoom/pan turns out to be insufficient for orientation on a much bigger graph. |
| Hover-zoom always on, even with a goal picked | ↩ rejected | Would undo the goal-path focus (Decision 10) on every stray hover — confusing right when the user most wants the view to hold still. |

## Decision 12 — Concept graph as a second dataset (2026-09)

Sophie's pilot CSVs (54 concept-level nodes, 12 types, typed sentence edges —
`docs/physics-atlas-migration-brief.md`) model a finer granularity than
`topics.json`'s 35 course-level topics. Landing the schema (feature-15)
raised the question of how the two relate.

| Option | Status | Notes |
|---|---|---|
| **Coexist: `src/data/concepts.json` next to `topics.json`, nothing renders yet** | ✅ Chosen | Different granularities (course-level topic vs. concept-level node); mechanically converting would force the agent to invent type assignments and generality values — Sophie's content, not ours. Both datasets validate independently (`validate-topics.mjs`, `validate-concepts.mjs`) until Sophie decides the mapping (feature-18, blocked). |
| Replace `topics.json` now | ↩ rejected | Deletes every current curriculum (8 featured goals incl. Cosmology, the compiled parallel-transport goal) for a dataset that only covers three pilot domains. |
| Convert topics into typed concept nodes mechanically | ↩ rejected | Would mean an agent invents each topic's node type and generality — exactly the "don't invent physics content" line the project draws. |

Also decided:

- **Vocabulary as a shared JSON, not a mirrored table:** `src/data/conceptVocabulary.json`
  (12 node types, the 17-entry edge sentence template table, known
  `mediaType`s) is read by both `src/data/types.ts` and
  `scripts/validate-concepts.mjs` — one source, not two copies that could
  drift (the risk the existing `dag.ts`/`validate-topics.mjs` mirror comment
  warns about). Adding a relationship type means adding one row here.
- **`review` as the flag mechanism:** data-quality questions Sophie needs to
  resolve (a casing duplicate, a likely-reversed edge, an inconsistent
  derived-from/by direction, a questionable edge type, two orphan learning
  goals) are recorded as a `review` string on the node/edge, surfaced by the
  validator as a warning, never silently fixed. Sophie clears one by
  deleting the field.
- **snake_case ids kept from the CSVs**, not renamed to kebab-case — they're
  a disjoint id space from topics.json by construction, and renaming would
  break traceability back to Sophie's source files.
- **`generality` is optional, integer 1–5**, not authored in this migration
  (the seed only has a degree heuristic) — easiest scale for a non-dev to
  assign later; the render fallback (feature-16) lives in one function.
- **Pathway:** if Sophie sends raw CSVs again, port
  `convert_seed_data.py`'s parsing/sentence logic into
  `scripts/import-concepts-csv.mjs` (brief §4) rather than hand-merging JSON
  a second time.

## Decision 13 — Concept map view: type colour, generality size, sentence edges (2026-09)

The concept graph (Decision 12) gets its own view, `?mode=concepts`
("Concepts (pilot)" tab), rendered by `GraphView` as a second input variant
(`concepts` prop) — GraphView stays the only file touching Cytoscape. The
topic views are unchanged.

| Option | Status | Notes |
|---|---|---|
| **Colour = node type, 12-colour palette (`src/graph/typeColors.ts`)** | ✅ Chosen | Derived from the seed's ColorBrewer *Paired* hues by moving each colour's lightness into the band that clears 3:1 on both `--page` surfaces (dark `#070b14` / light `#f3f5fa`) — the pale Paired members (`#ffff99`, `#a6cee3`, `#b2df8a`, `#fb9a99`, `#fdbf6f`, `#cab2d6`) measured 1.04–1.89 on light as-is. All twelve now sit at 3.08–5.79 (dark) / 3.12–5.86 (light); numbers per type in the file header. Paired's hue families are kept, so related types read as siblings; closest pair ΔE76 13.4 (conditions/formalism, same family by design). *2026-10: superseded by Decision 29 (one hue family per type group).* |
| **Size = generality, one fallback rule (`nodeRadius()` / `effectiveGenerality()` in `src/graph/concepts.ts`)** | ✅ Chosen | Learning goals are always the smallest circle (r 7); an authored `generality` 1–5 maps to r 8…24; otherwise the degree fallback `min(24, 7 + 5.7·√degree)` reproduces the seed preview's radii. No node has authored generality yet, so sizes shift automatically as Sophie adds values. |
| **Layout: dagre `BT` over all edges** | ✅ Chosen | Same `layoutFor` as the topic views (only `nodeSep` widened for circles). Every `strict prerequisite for` edge points upward — the ordering the curriculum (feature-17) depends on. Accepted cost: non-prerequisite edges ("is one property of") also read vertically. |
| `cose` force layout | ↩ pathway | Built into Cytoscape (no dependency); a `layoutFor` change if Sophie finds the vertical reading of non-prerequisite edges misleading. |
| Concentric-by-generality layout | ↩ rejected | Double-encodes generality (already size) and ignores the edges entirely. |
| **1-hop highlight** (hover and selection) | ✅ Chosen | A transitive closure over mixed relation types ("relates" chains) is meaningless and lights half the graph; the topic views keep their transitive silver/gold trees. |
| **Relations as sentences** | ✅ Chosen | On hover only (a hovered node's incident edges, or a hovered edge) — 59 always-on labels would be unreadable — and always in full in the detail card, where the other node's name is a button that selects + focuses it. |
| **Zoom-linked fade** | ✅ Chosen | A node recedes (`zoom-faded`, opacity 0.3, no label) when its on-screen radius drops below 6 px, its label hides below 8 px; an edge fades when both ends have. Zoomed out, the general concepts remain; zooming in brings back specific ones and learning goals. Faded nodes stay tappable, hover/selection always show them fully, and the tween is off under `prefers-reduced-motion`. Thresholds are tuning values, not requirements. |
| Shape per type | ↩ pathway | The CVD redundancy channel for twelve hues that cannot all be pairwise CVD-safe. Not built now: every node has a visible text label, the legend names every type, the card states the type in text, and "Browse by type" lists every node grouped by type (also the keyboard path — canvas nodes aren't focusable). |

## Decision 14 — Concept layout: per-component dagre + crossing search (2026-10)

One dagre run over the whole concept graph interleaved unrelated sub-graphs
(e.g. the Einstein-equations resource sat inside the dark-matter cluster) and
left 44 straight-line edge crossings. Now each connected component is laid out
on its own (label-inclusive spacing), unlinked concepts share one compact row,
and the components are shelf-packed to best fit the viewport. A background
search re-runs dagre per component over 24 seeded node orders, each followed
by a rank-swap clean-up, and keeps the arrangement with the fewest crossings +
edges-through-circles (tie-break: total edge length): 44 → 9 crossings on the
current data. The map shows the quick layout first, glides to the better one
(~4 s on first load) and caches it per graph (memory + localStorage).

> *2026-10:* the search now runs once at build time and the layout ships with the site (Decision 34).
Geometry lives in `src/graph/layoutOptimize.ts`; Cytoscape glue in GraphView.

**Cost:** separated components need more room, so the whole-map overview
zooms out further (0.57 → 0.37 at 1440×900). **Open paths:** a compound
(domain-grouped) layout, an ELK layered layout with proper crossing
minimisation (new dependency), orthogonal/bundled edge routing, or
precomputing the layout at build time instead of searching in the browser.

## Decision 15 — Concept layout: direction-free force layout (2026-10)

Supersedes Decision 14's per-component dagre run. Dagre ranked every concept
graph bottom-to-top, so all edges pointed upward even where the relation has no
"up" (e.g. "is one property of") — the layout spent its freedom on direction
instead of legibility. Each connected component is now arranged by a seeded
spring-electrical (Fruchterman–Reingold) layout in which edge direction plays no
part: each pair's ideal distance grows with both nodes' label boxes, the result is
rotated so its long axis runs horizontally, overlapping names are pushed apart,
and a greedy clean-up swaps node positions while that lowers the score. The score
counts edge crossings + edges passing through another node's circle *or name* +
overlapping name boxes (tie-break: total edge length). The background search,
component packing, glide and cache from Decision 14 are kept (search over 24
seeds per component; cache key bumped to `-v2`). Pure geometry in
`src/graph/layoutOptimize.ts`. The topic maps keep dagre `BT`.

**Cost:** "fundamentals at the bottom" no longer holds on the concept map — the
arrowheads carry direction. **Open paths:** `fcose`/ELK stress layouts (new
dependency), keeping dagre as one more candidate in the search, or a learner
toggle between a layered and a free layout.

## Decision 16 — Conditions are edge attributes; 16 node types (2026-10)

> *2026-10:* conditions on relations were replaced — assumptions are concepts listed in a concept's `assumes` (Decision 33).

A condition only means something relative to a relation: the Zel'dovich
approximation approximates structure formation *under the assumption of* a
linear potential. As a `conditions` node it was joined to only one end of that
claim ("Zel'dovich approximation assumes Linear Potential"), and the relation it
qualified didn't show it at all. The `conditions` node type is gone. An edge can carry
`conditions: [{label, description?}]`, which the sentence renders as "under the
assumption(s) of …", the map label shows as a second line ("assuming …"), and the
card lists by type (Valid under / Applies under / Conditions / Linked conditions).
Migrated: linear potential → e63 (approximates), weak-field low-velocity limit
→ e13 (Einstein eqs. leads to Newtonian gravity), large number → e58 (decay
equation describes alpha decay), ultralight mass → e66 (wave dark matter exhibits
interference, `review` open). Lorentz invariance had no relation to qualify and
stays a node, retyped to `property` (`review` open).

The node-type ontology's five types without a counterpart were added:
`process`, `theory`, `dataset`, `claim`, `finding`. Their colours are
placeholders in the validated contrast band (`typeColors.ts`); they have no
glyph yet and no nodes yet.

**Cost:** an edge now carries more text, so labels on conditional edges take two
lines. **Open paths:** conditions as reusable shared entities (e.g. one "weak-field
limit" referenced by many edges), a "condition" relation from an edge to a node
(reification), or conditions on nodes as well as edges.

## Decision 17 — Importance drives size and a map-style zoom level of detail (2026-10)

Supersedes Decision 13's "size = generality" and "zoom-linked fade" rows. A new
node field `importance` (1–5) sets the circle radius (7…27) and the label size
(12…18 px). Zooming works like a street map: a concept of importance *i* is shown
only once the zoom reaches a multiple of the whole-map overview zoom (5 always,
4 from 0.8×, 3 from 1.45×, 2 from 2.2×, 1 from 3.2×). Edges to a hidden concept
hide with it, and hidden concepts are fully transparent and can't be clicked,
rather than faded to 0.3. Because the thresholds are relative to the overview, they
keep working as the graph grows. The selected concept, its neighbours, the goal and
the goal path are pinned and always show, and hovering a concept briefly reveals
its hidden neighbours. Names too small to read on screen are dropped
(`min-zoomed-font-size`). The fallback chain is importance → generality → a degree
estimate. Every node got a placeholder importance (7 × 5, 11 × 4, 18 × 3,
13 × 2, 15 × 1) for Sophie to revise.

The mouse-wheel zoom also got faster: `wheelSensitivity` went from 0.3 to 1, Cytoscape's default.

**Cost:** zoomed out, whole sub-graphs can drop to their landmark (or vanish
if they have none), and the overview shows fewer lines. **Open paths:**
hiding by on-screen collision instead of fixed thresholds (Google Maps' actual rule),
a "show everything" toggle, or clustering hidden concepts into a count badge.

## Decision 18 — GitHub as the backend for community review (2026-10)

Overrides "no backend, no accounts" from the v1 constraints, for one purpose: letting experts
propose, review and confirm concepts with a public, immutable history
(`.claude/plans/epic-community-review.md`). The git repository stays the **only source of
truth**:

- a proposal is a branch + pull request (one proposal per PR);
- votes are structured PR reviews (Verify / Dispute / Needs clarification), not commits;
- the quorum rule is a required GitHub Action check;
- the merge commit records who approved.

The app stays a static SPA on GitHub Pages. The only addition is a tiny serverless proxy for
the OAuth token exchange and cached API reads, with no database.

Also decided: keep Cytoscape (no React Flow); show status by outline + badge + text, never by
colour; Markdown + LaTeX (KaTeX) instead of TipTap; dragging a ghost node is a visual aid
whose position is never saved; a curator approves expertise tags; quorum has a bootstrapping
mode for domains with few experts.

**Cost:** contributors need a GitHub account; we depend on GitHub's API and its rate limits
(mitigated by the proxy cache, plus a build-time snapshot so the map always works). **Open
paths:** an own backend (a Postgres event log + server-side git) behind the same
`ProposalStore` interface, if GitHub accounts or public votes become a barrier.

## Decision 19 — The concept graph is stored one file per node and edge (2026-10)

`src/data/concepts.json` was one 1,200-line file. For per-concept history ("blame") and
proposals that never collide, every node and edge is now its own file in
`content/concepts/{nodes,edges}/<id>.json`, plus `graph.json` for top-level fields. The files
are compiled into a generated, gitignored `src/data/concepts.json`, so the app and its types
are unchanged. The format lives in one module, `scripts/lib/concept-files.mjs`, which the
compiler, the validator and the tests share. The validator checks file name = id and
canonical formatting.

The output is **ordered by id**, never by authoring order. A shared order file would put every
proposal back into conflict. The two lists that showed authored order ("All concepts as a
list", concept search) now sort alphabetically by label. Edges were already in id order; node
order changed, so a first-time visitor's layout search starts differently (the layout cache is
keyed by the sorted id set, and its key was bumped to v4 for the overlap fix below).

`attrs.domain` is now a **controlled vocabulary** (`conceptVocabulary.json` → `domains`,
several as "A / B"), because steward routing and quorum need exact domain names. The 14
values were kept exactly as authored.

Found by the first unit tests: `removeOverlaps()` stopped pushing at exactly the margin, so
floating-point residue (~1e-15 px) counted as phantom overlaps in the layout score. It now
pushes 1 px past the margin.

**Open paths:** per-domain folders (if `CODEOWNERS` routing is wanted; today the quorum
Action can read `domain` directly), YAML instead of JSON for easier hand-editing.

## Decision 20 — Proposals are an overlay on a fixed confirmed layout (2026-10)

The proposed layer (community review, Phase 1) is drawn **on top of** the confirmed graph,
never mixed into it. The confirmed graph is laid out, searched and cached exactly as before.
Proposals are added afterwards and placed by `placeNew()`:

1. each proposed concept starts at the centre of the concepts it connects to;
2. a short local force run settles it, with every confirmed node fixed;
3. it's pushed clear of every name it would overlap.

So proposals can't move a confirmed concept or invalidate the layout cache, which the smoke
test checks (0 px moved). When the background search improves the confirmed layout,
proposals are re-placed and glide along.

Status never borrows a colour, because fill already means type (Decision 13). A proposal has
a **dashed** outline, a contested one a **double** outline and ⚑, edges are dashed or dotted,
and every proposed concept carries its status and tally in words in its label ("Proposed ·
✓2 ✗0 ?1"). The legend, the card and the concept list repeat it in text.

The proposal card loads lazily with KaTeX (~265 kB, plus fonts), so the map's own bundle
grows only by the small proposal logic.

**Open paths:** clustering many proposals around one concept into a count badge once there
are dozens; per-proposal hover previews; drawing proposed *edits* to confirmed concepts
(Phase 2+).

## Decision 21 — The proposal editor: a draggable sketch, click to connect (2026-10)

The proposal editor (community review, Phase 2) puts a **ghost** of the new concept on the
map. The proposer drags it to work out where the idea fits. Large graphs are hard to picture
in your head, and that's all the drag is for:

- **The position is never data.** It lives only in `GraphView` for the session. The draft
  (`src/community/draft.ts`) holds content only, and the export carries no coordinates (a
  test checks this). Once merged, a concept is placed by the normal layout.
- **Confirmed concepts never move** for the ghost; the smoke test checks 0 px.
- **Connecting is a click, not a drag.** While drafting, clicking a confirmed concept adds a
  relation to it, and the concepts nearest the ghost say "＋ Connect?" in their labels. This
  replaced the planned `cytoscape-edgehandles` edge drawing: no new dependency, and it isn't
  a dragging-only action (WCAG 2.5.7).
- **The form is a complete route of its own.** Search connects, and suggestions then come
  from the graph neighbours of what's connected. The ghost glides next to its connections, so
  a keyboard user gets the same visual aid without dragging.
- **Conflicts are hints, not blocks** (`src/graph/conflicts.ts`): similar names
  (normalisation, trigram similarity, a short abbreviation list), duplicate or reversed
  relations (against the map, the draft and other open proposals), strict-prerequisite loops.
  A curator may well accept a near-duplicate on purpose. Only missing fields and malformed
  evidence stop an export.
- **One draft per browser**, in localStorage, until Phase 3 submits drafts as pull requests.
  New ids are a slug plus a fixed random suffix (`jeans_scale_k3f9`), so a renamed draft keeps
  one identity and two drafts never collide.

**Open paths:** several drafts at once; proposing an *edit* to a confirmed concept;
edge-only proposals without a new concept (possible in the data, not offered by the editor);
real edge drawing if experts ask for it.

## Decision 22 — Generality sizes the circle, importance sets zoom visibility (2026-10)

> *2026-10:* importance now runs 1–10 (Decision 31); the numbers below are the old 1–50 scale.

Supersedes the size half of Decision 17. Size and zoom visibility were both driven by
`importance`; they're now two independent attributes:

| Attribute | Scale | On the map |
|---|---|---|
| `generality` | 1 (most specific) – 10 (most general) | circle radius, 7 … 27 px |
| `importance` | 1 (minor detail) – 50 (landmark) | how far out the concept stays visible, and its name's size (12 … 18 px) |

The finer scales let authors rank concepts against each other without ties at every step.
Zoom visibility is interpolated between the old five thresholds (`revealZoom()` in
`src/graph/concepts.ts`), so 50 always shows and about 37 and up show on the overview, as 4
and 5 did. Each attribute falls back to a connection-count estimate, never to the other, so a
big general idea can be a minor stop and a narrow one a landmark.

**Migration:** importance × 10, Sophie's 12 generality values × 2. The other 52 concepts got
generality from their placeholder importance × 2, so their size didn't change. Ten circles
changed size, so the layout cache key moved to v5. Both values are optional fields in the
proposal editor, which also made the claim optional: without one, reviewers vote on the
concepts and relations as written.

**Open paths:** label size following generality instead of importance; a "size by" switch
in the map controls.

## Decision 23 — Many drafts, one proposal each; dependencies instead of bundles (2026-10)

A subgraph proposal (several concepts reviewed as one) was considered and set aside: it
makes votes all-or-nothing and reverses the "one proposal = one concept + its relations"
rule. Instead:

| Need | How |
|---|---|
| Sketch several related concepts | The editor holds several drafts; each new concept has its own ghost. Each draft is exported, and later submitted, on its own. |
| Relate to something not yet accepted | A relation into another draft or into someone else's open proposal adds that proposal to `dependsOn`. |
| That other proposal is rejected | `resolveDependencies()` drops the relations into it (they're listed as `dropped` on the card); the rest of the dependent proposal stands. Discarding one of your own drafts does the same to your other drafts. |
| Order | A dependent proposal merges only after what it depends on (Phase 5). |
| Change something that exists | An **edit proposal**: the same form, filled in from the concept (`edits`, `removals`, new `edges`). It keeps fields the form doesn't show, in the file's key order, so its diff and blame stay readable. |

**Why not bundles:** reviewers judge one idea at a time, a disputed concept can't hold an
uncontroversial one hostage, and the history stays one concept per pull request.

**Open paths:** a "submit these together" convenience that opens several PRs at once;
showing a dependency chain on the map; edits to relations themselves (today a changed
relation is a removal plus a new one).

## Decision 24 — Depth by zoom: much bigger general concepts, importance as depth (2026-10)

> *2026-10:* importance now runs 1–10 (Decision 31) — every value ÷ 5, the same depths.

Refines Decision 22's numbers; the graph stays a graph (nesting general concepts around
specific ones was considered and set aside). The goal is a depth effect: zooming in around
Dark Matter reveals specific concepts and relations that don't show until you're close.

| Piece | Rule |
|---|---|
| Size | Generality 1–10 → radius 7 … 270 px, ×1.5 per step (10 is ten times the old maximum). Geometric, so small stays visibly small. |
| Depth | Importance sets the reveal zoom: 50 always, 40 on the overview, each 8 points lower twice as close (`revealZoom()`), down to ~30× for 1. Every value is its own depth. |
| Names | From radius 50 (generality 6), the name sits inside the circle on a plate, radius ÷ 3 in size, so the biggest concepts read on the overview. Smaller concepts keep 12–18 px names below the circle. |
| Zoomed past | A circle wider than 90% of the view fades to a faint outline and stops catching clicks — you're looking at what's around it. |
| Layout | Long-range repulsion uses one typical spacing for every pair; a node's size only counts when two nodes are close. Without this, ten huge circles spread the whole graph out and the specific concepts around them ended up a screen apart. Layout cache v6. |

Verified: overview of 64 concepts shows 18, with 9 landmark names readable; 6× closer to
Dark Matter shows Wave Dark Matter, PDF, Structure Formation, Vlasov eq.,
Schrödinger–Poisson eq., Zel'dovich approximation and Airy solution with their relations.

**Open paths:** label collision handling (importance as priority) once the graph is denser;
a "you are near …" orientation line; tuning the reveal curve per the real content.

## Decision 25 — A GitHub App opens proposals; people only sign in (2026-10)

Phase 3 (submitting proposals) while the repository stays **private** and is shared with many
experts, none of whom should be able to push.

| Option | Verdict |
|---|---|
| Repository collaborators | ↩ rejected: on a personal account a collaborator can always push; read-only roles need an organisation, and branch protection on a private repository needs a paid plan |
| Fork + pull request | ↩ rejected: needs every expert to have read access first, invited one by one |
| **A GitHub App writes; people only sign in** | ✅ chosen |

How it works: a proposer signs in with GitHub (the App reads their profile once and discards
the token). The App's own installation token creates a branch, one commit **authored by the
proposer** (their noreply address), and the pull request. Only handles on the invite list
(`community/experts.json`) may submit while the repository is private. Everyone else still
browses, drafts and exports. The pull request carries the proposal as hidden JSON, so the map
rebuilds the proposed layer from open pull requests. The backend runs in the site's Cloudflare
Worker (`worker/index.ts` → `server/api.ts`): no database, a signed session cookie, short caches.

**Trade-off:** attribution rests on the App and this backend, not on GitHub's own review
records. Every action is still in the pull request's history. Once the repository is public,
native reviews can take over voting (Phase 4) without changing submission.

**Open paths:** ORCID linking for the badge; a public mode where anyone signed in may
propose; hiding open proposals from people who aren't invited, if that's ever wanted.

## Decision 26 — The topic layer is retired; the concept map is the whole site (2026-10)

The "Learning goal" tab and everything only it led to — the topic map, topic pages, the
topic data (`src/data/topics.json`), the Markdown learning-goal maps (`content/goals/`),
their compile and validate scripts, print sheets and dagre — are removed. The concept graph
already covers the same ground: a learning goal is a concept of type `learning_goal`, and any
concept can be a goal with a path of strict prerequisites (`conceptPathFor()`).

| Piece | Now |
|---|---|
| Home search | Searches concepts and opens the concept map centred on the pick |
| Home chips | "Start from a landmark": the importance-50 concepts, taken from the data |
| Old addresses | `?mode=goal`, `topic`, `map` and `explore` land on the concept map |
| Progress | Unchanged: the same storage key, concept ids prefixed `concept:` |

The topic data stays in git history (last at commit `795a9bc`) if any of it should be
carried into concepts. **Open path:** a curated list of featured goals for the home page,
if landmarks turn out not to be good starting points.

## Decision 27 — A relation's line takes the larger attributes of its two ends (2026-10)

> *2026-10:* its *name* now takes the smaller end's size (Decision 34); the line is unchanged.

Zoomed out, lines were 1.5 model px wide — about 0.15 px on screen at the overview, so the
landmarks looked unconnected. Now each line keeps an **on-screen** width, from the more
general of its two concepts, and an opacity from the more important one (`edgeWeight()`):

| Attribute | Line |
|---|---|
| Generality (larger end) | Narrowest on-screen width 1 px (two generality-1 ends) … 4 px (a generality-10 end), on the same log scale as the circles but damped — circles span 7–270 px |
| Importance (larger end) | Opacity 0.30 … 0.65 dark, 0.42 … 0.75 light |
| Zoomed in | The model width (1.5) takes over once it's wider on screen; highlighted lines (hover, path, proposals, drafts) use 2.5 and full opacity |

A line still hides when either end is hidden by the zoom: a line into nothing reads as a
broken map. **Open path:** fading a line toward a hidden end instead of hiding it.

## Decision 28 — The layout packs tighter: spacing 0.84 (2026-10)

> *2026-10:* relation names now get their own room in the layout (Decision 32); `SPACING` still scales the rest.

Every ideal distance in the force layout (attraction, long-range repulsion, contact push) and
the gaps between separate clusters are scaled by `SPACING` (`layoutOptimize.ts`).
`removeOverlaps` keeps concept names apart, but nothing keeps relation names clear of the
circles, so the factor trades compactness against relation names hidden under circles.
Measured on the 64-concept graph (a relation name counts as covered when its label box
touches a circle):

| `SPACING` | Mean relation length | Overview zoom | Relation names covered |
|---|---|---|---|
| 1 (before) | 633 model px | 0.106 | 2 |
| 0.7 (first try) | 441 (−30%) | 0.141 | 14 |
| **0.84 (chosen: 0.7 + 20%)** | 540 (−15%) | 0.125 | 4 |

The four left (e13, e15, e16 around Einstein Field Equations / Newtonian Gravity /
the gravity goal, and e66) are short lines between big circles; two of them were covered
even at spacing 1. Layout cache v8.

**Open path:** room per relation for its own name — make an edge's ideal length at least
its two radii plus its label's width — instead of spreading the whole map.

## Decision 29 — One hue family per type group (2026-10)

The legend's three groups (Learning, Research, Knowledge) now each have their own hue family,
so a type's group reads from its colour: Knowledge cool (green → teal → blue), Research
violet → pink, Learning warm (red → amber). Each colour is generated in OKLCH at its hue and
a lightness of 0.51–0.63 (alternating, so neighbours in a family differ in lightness too),
then checked:

| Check | Result |
|---|---|
| Contrast on both surfaces (WCAG 1.4.11, ≥ 3:1) | All pass; tightest experiment 3.18 dark, phenomenon 3.19 light — `typeColors.test.ts` guards it |
| Closest pair within a group (CIEDE2000) | theory / formalism 10.9 |
| Closest pair across groups | finding / formalism 18.3 |
| Colour-vision deficiency | Some cross-hue pairs come close (e.g. dataset / model regime 2.2 under deuteranopia) — unavoidable for 16 hues in one lightness band; the type is always also in words (label, legend, card) |

Supersedes Decision 13's palette row; numbers per type in the file header.

## Decision 30 — Fun mode: lonely concepts speak up, fluff is a type of its own (2026-10)

A playful view of the same map, behind a **Fun mode** button in the map controls. It's off
on every visit and stays on while switching between Concept map and Community.

| Piece | Rule |
|---|---|
| Lonely concepts | Every shown concept with no shown relation gets a speech bubble ("I'm lonely, please connect me with someone!", or one of two variants, always the same per concept). The bubble follows the concept's importance: it shows and hides with it at every zoom, and its text is the size of the concept's name. Clicking it opens the concept, like clicking the circle. |
| Bubbles are HTML | Real buttons over the canvas, not canvas drawings: crisp text, keyboard-reachable, a visible name that starts with the concept's (WCAG 2.5.3). They sit under every panel, hide while their concept is under the card, and when two would overlap the more important concept keeps its bubble (like map labels). |
| Fluff | A node type, `fluff`, in its own **Fun** legend group: mustard (hue 110, the gap between Learning's amber and Knowledge's greens) and a smiley glyph, so it never relies on colour. Considered: a `fluff: true` flag on any type — set aside so a joke never looks like physics. |
| Fluff stays out of the way | With fun mode off it's in no search, list, legend or editor type list, and the proposed layer hides fluff proposals. It never joins a learning path: the validator refuses fluff in `strict prerequisite for`. It has no epistemic status. |
| Nothing moves | Fluff is drawn as a layer, like proposals: placed around what it connects to with every confirmed concept fixed, never in the layout cache. Turning fun mode on or off leaves the map exactly where it was. |

`sample_schrodingers_cat` (with relation `e71`) is a labelled sample to rename or delete.
**Open paths:** more fun-mode additions; a "connect me" shortcut from a bubble into the
proposal editor in the Community view.

## Decision 31 — Map and editor adjustments: the view stays, importance 1–10, LaTeX equations (2026-10)

| Change | Rule |
|---|---|
| The view stays | Clicking off a concept, or closing the proposal editor, no longer glides back to the whole map — the view stays where the user is. Opening a concept still fits its connections; **⤢** is the way back to the whole map. |
| Importance 1–10 | Same range as generality. Every value was divided by 5 (all were multiples of 10), and the depth curve rescaled to match: the overview shows from 8 (was 40), and each step below is ~1.5× closer (1.6 points per doubling, was 8) — so every concept appears at exactly the zoom it did. Drafts saved in a browser carry a version; older ones are read at a fifth of their importance. Open pull requests made before this hold the old numbers and no longer fit (importance > 10) until edited. |
| Relation picker | The relation type is picked from its sentences with the relation **bold** and the two concepts quieter (`--muted`, still ≥ 8.7:1 — dimmed, never grey text). A native `<select>` can't style part of an option, so it's the WAI-ARIA APG select-only combobox (`RelationPicker.tsx`): a button and a listbox with the keyboard of a native select (arrows, Home/End, Page keys, type-ahead on the relation's words, Enter/Space/Tab to choose, Escape to close). Considered: CSS `appearance: base-select` — Chromium only so far. |
| Relation names grow with their line | A relation's name is sized like its line: 11 px × the line's generality factor (1–4), nudged by importance (×0.8–1.2) — 11 to ~53 model px. *Capped at 2.5× (±10%) in Decision 32.* Highlighted names and the wrap width scale with it. So a landmark's relations read at the zoom where its line is bold, and short-range detail stays small. |
| The map guide steps aside | The "Colour = kind of concept…" guide shows for 3 seconds, then folds into a **How to read this map** button at the top middle; opened again, it stays until closed. (WCAG 2.2.1: the content moves out of the way, but stays one click away with no time limit.) |
| Equations are LaTeX | The equation and every variable symbol are LaTeX, typeset on the card by KaTeX exactly like the editor's preview (loaded on demand: the card shows the source for a moment). The six equations were transcribed from Unicode text into LaTeX — same formulas. The validator warns when KaTeX can't typeset one. |
| Several representations | `representations` holds other ways of writing the same equation: `{name, equation?, variables?}`, each with its own variable names. The editor edits the main form's variables and each representation's. Einstein's three representation names became objects with only a name. |

## Decision 32 — The layout makes room for every relation name (2026-10)

> *2026-10:* names are now sized from a glyph table at build time, and by the smaller end (Decision 34).

Until now the layout didn't know relation names existed: every relation got the same fixed
90 px (× `SPACING`) between its two concepts' footprints. Once names grew with their line
(Decision 31), 30 of the 66 sat under a circle. Now the names are part of the layout:

| Piece | Rule |
|---|---|
| Each relation's own length | A relation's ideal length is the usual spacing, or — when its name needs more — both circles plus the name's measured length, the target's arrowhead and 14 px either side (`labelRoom`). While a line is shorter than that, the force layout pushes its ends apart instead of pulling. |
| Measured, not guessed | Names are measured in the font they're drawn in (`edgeLabelSize`, italic), wrapped where Cytoscape wraps them, with their plate. Cytoscape centres a name on the *visible* part of its line (between the circles, short of the arrowhead), so the layout does too. The arrowhead is taken at its largest — at the zoom where the name first shows, where lines are widest. |
| Scored | A name under a circle (or under a concept's own name) counts twice a crossing in the layout search, so of the 24 arrangements the one with clear names wins. |
| Stretched | After the search, any relation still too short for its name has its ends moved apart along its line, then overlapping concepts are pushed apart again — a few rounds (`stretchForLabels`). Proposals, fluff and drafts are placed the same way, moving only themselves. |
| Safety net | A name a shown circle still covers is hidden until its relation is highlighted (hover, selection, goal path). |
| Names grow less | A relation name grows with its line up to 2.5× (±10% by importance) instead of 4.8×: 11 to ~30 px. Bigger, and the names alone forced very long lines between the big concepts. |

Measured on the 64-concept map (checked exactly: each name as Cytoscape draws it, rotated,
against every circle): relation names under a circle **30 → 0**, none hidden by the safety
net; mean relation length 538 → 700 model px, whole-map zoom 0.125 → 0.111. In the
Community view no shown name is covered; 3 proposal relations, placed among fixed concepts,
have their names hidden until hovered. Layout cache v9.

**Open paths:** names overlapping each other (where lines cross) aren't scored yet; a
proposal could be allowed to nudge the confirmed concepts next to it.

## Decision 33 — Assumptions are concepts a concept `assumes`; relations get cards (2026-10)

> *2026-10:* an assumption is now words on the concept, pointing to a concept only when the map has one; the concepts created for assumptions were removed (Decision 35).

Supersedes Decision 16's "conditions are edge attributes". Assumptions will be common, so
each is a concept of its own and a concept lists what it assumes — no line on the map.

| Piece | Rule |
|---|---|
| `assumes` | An optional top-level list of concept ids on a concept. Not a relation: nothing is drawn. The card lists it under a type-specific heading (Valid under, Applies under — also through the linked system or model — Conditions, else Assumes), the other side lists **Assumed by**, and selecting either marks the other with a dotted outline (pattern, not colour; the card says it in words). The layout ties them together invisibly, so they sit near each other without counting as crossings. Lonely-concept bubbles (fun mode) don't fire for a concept held by an assumption. |
| Migration | The four relation conditions became concepts — Weak-field low-velocity limit, Large number, Linear potential (model/behaviour regime) and Ultralight mass (property) — each assumed by its relation's **source** (the user's choice, over a hand-picked mapping that would have put the weak-field limit on Newtonian Gravity). Descriptions carried over unchanged; type, importance and generality are placeholders under a `review`. The `assumes` and `assumes a` relationship types were removed; the validator refuses relation `conditions` and points to `assumes`. |
| Relation cards | Clicking a line, or **Details** beside a relation in a concept's card (the keyboard route), opens the relation's card: its type, the sentence, From / To, and two optional fields — `description` (how they connect) and `derivation` — both Markdown + LaTeX. The proposal editor has both per relation. The relation and its two concepts stand out on the map while the card is open. Proposing a description or derivation for an *existing* relation isn't possible from the editor yet (open path). |
| Formalism formulas | A mathematical formalism's `attrs.formulas`: `{equation, name?, variables?}[]` — formulas that show how it works, typeset on its card ("Formulas"), editable in the proposal editor. The validator checks each with KaTeX. |
| Map guide | Its button moved into the header, between the search and the view tabs. |
| Legend | Ends with: "This categorization does not claim to be exhaustive or fundamental — we welcome discussion and contribution on this framework." |
| Glyphs | Every type has one now: ten more from Sophie's second sketch (flag, open book, thought with ≠, question, magnifier, flask, bar chart, step in a cycle, gear, Newton's apple), drawn in the same 24-unit line style. |

**Open paths:** an "edit relation" proposal (description, derivation, type) for confirmed
relations; assumptions of a proposal on another proposal's concept (only confirmed ones now).

## Decision 34 — Big concepts spread out, small ones gather round; the layout is built once (2026-10)

The map read the wrong way round: the big concepts sat in a clump in the middle, touching
(Einstein Field Equations and Spacetime 15 px apart), and the specific ones drifted to the
edge on long lines (big ↔ small: median 909 model px, the longest of any pair). The cause
was the force layout itself: every concept pushed equally, big ones are pulled to the middle
by their many relations, and a small concept, held by one line, was pushed outwards by all
the others. Now:

| Piece | Rule |
|---|---|
| Clearance | Two circles keep at least 1.5 × the smaller radius between their rims (`clearance`): a circle-and-a-half between two landmarks, the usual margin between two details. The force layout's contact push and `removeOverlaps` both enforce it, the score counts a breach like a tangle, and the gaps between separate groups and in the row of unconnected concepts respect it too. |
| Push by size | A concept pushes in proportion to √(its radius ÷ the median radius), within 0.3–3: big ones keep each other at a distance, small ones barely push, so they can gather. |
| Short lines to details | A relation's ideal length is its two radii plus a short gap (90 × `SPACING`), or the room its name needs if that's more — no longer padded by both concepts' name boxes. |
| Pulled to its parent | A concept is pulled 3× harder by its most general neighbour, so it settles beside that one rather than between several. |
| Names by the smaller end | A relation's name takes its size from the *smaller* of its two concepts (`relationFontSize`); the line keeps the larger (Decision 27). A detail only shows once you zoom in to it, so its relation needn't carry an overview-sized name — and a shorter name lets it sit close to its big concept. |
| No stray lines | A relation longer than 2.5× its ideal length counts as a tangle, once more per further multiple (`countStretched`). Without it the swap clean-up traded a few crossings for lines across the whole map: Einstein Field Equations ended up alone at one edge, 13× its ideal length from its neighbours. Longest relation now 4.6× its ideal. |
| Swaps scored incrementally | Swapping two concepts only changes what involves them, so each trial swap scores just that (their relations, their boxes, the names they could cover) instead of the whole layout — the same result (a test checks it against the full re-score), 5× faster. The 85-concept map, one group of 72, takes about 45 s instead of 4 minutes. Limiting swaps to similar-sized concepts would be faster still but scored clearly worse (best 18 → 20 tangles), so it isn't done. |
| Built once | The layout is a pure function of the graph (`src/graph/conceptLayout.ts`: no Cytoscape, no DOM). `npm run build:content` runs it (`scripts/build-layout.mjs`, under a minute for 24 seeds per group) and writes `src/data/conceptLayout.json`, which the app ships; the browser only packs the groups for its viewport. The file is reused while the graph and the layout code are unchanged; it's generated, not committed (like `concepts.json`), so Cloudflare's build makes it for every deploy. The browser's search and its localStorage cache are gone; the search runs in the browser only if the shipped file doesn't match the graph (a content edit without a rebuild). |
| Measured without a browser | Names are sized from a glyph table (`src/graph/glyphWidths.json`, `scripts/measure-glyph-widths.mjs`): each character's width, the larger of the system font (Segoe UI) and Arial (close to Helvetica / San Francisco), so a name is never drawn longer than the layout planned. A concept's box takes its wrapped height and its unwrapped width, whichever way the browser wraps it. The layout key is built from the data (types, sizes, names, relations), never from measured sizes, which can differ in the last digit between Node and a browser. |

Measured: big ↔ small lines **909 → 176** median, big ↔ mid **481 → 351**, big circles at
least 1.5 radii apart (was 15 px at the closest); in the app, no relation name hidden at
any zoom and nothing moves after load. (Before: the 69-concept map; after: the 85-concept
map pulled since, so the extents aren't comparable — 9805 × 5199 before, 9277 × 7740 after.)
The covered-name check no longer reads a circle's border as a name under it.

**Content fixed with it:** the merged proposals in the old format were migrated —
importance on the 1–50 scale ÷ 5 (Euler equation 5, Fluid 4, General relativity 10), and
the four relation conditions moved into the `assumes` of each relation's source (at first
as concepts of their own; Decision 35 made them words): At non-relativistic energies
(Electron), A single valued velocity field (Euler equation), On large scales (Spacetime),
Locally (Special Relativity). A
relation to a concept that doesn't exist (the validator's error) is now skipped when the app
loads, with a console warning, instead of stopping the map from drawing.

**Open paths:** a layout that goes from big to small (place the big concepts first, then
each smaller size around them with the bigger ones held still), if the forces stop being
enough as the map grows — the build's search grows roughly with the cube of the largest
group; per-pair gaps between packed groups instead of one gap for all.

## Decision 35 — An assumption is words on the concept, not a concept of its own (2026-10)

Revises Decision 33. Making every assumption a concept filled the map with concepts that
didn't exist before and were nothing more than the assumption's name — Large number,
Locally, On large scales — each with placeholder sizes and a review note. An assumption
needn't be a concept: what it means is written on the concept that assumes it.

| Piece | Rule |
|---|---|
| Shape | `assumes` is a list of `{ label, description?, concept? }`: a few words, more detail if it helps, and — only when the map has one — the concept it is. Each needs a label or a concept; with a concept and no label, the concept's name is used. |
| Card | Listed under the type's heading (Valid under, Applies under, Conditions, else Assumes), each in its words with its description under it; one pointing to a concept is a link to it. |
| Map | Only an assumption pointing to a concept does anything on the map: the dotted outline on selection, **Assumed by** on that concept, the invisible layout tie, and it keeps a concept from counting as lonely. An assumption in words only is on the card alone. |
| Editor | A row per assumption (name, "In more detail"); **Add an assumption**, or a search that adds one pointing to a confirmed concept (unlinkable again). Drafts saved with the old list of ids load as rows pointing to those concepts. |
| Validator | Checks the shape, unknown fields, the concept exists and isn't the concept itself, and that nothing is listed twice (the same concept, or the same words). |
| Content | The eight concepts created for assumptions were removed and written back into the concepts that assumed them, in their words: Weak-field low-velocity limit (Einstein Field Equations), Large number (Decay equation), Linear potential (Zel'dovich approximation), Ultralight mass (Wave Dark Matter) — each with its description — and At non-relativistic energies (Electron), A single valued velocity field (Euler equation), On large scales (Spacetime), Locally (Special Relativity). Reviews: Wave Dark Matter keeps Sophie's open question about Ultralight mass; Spacetime and Special Relativity ask whether the assumption sits on the right concept, since it came from a relation. 86 → 78 concepts. |

**Open path:** linking an existing assumption in words to a concept later, from the editor
(today: add the concept from the search and remove the words).

## Decision 36 — The atlas as pages: a page per concept, chapters from the map (2026-10)

An alternative to the canvas, after university lecture notes (a contents sidebar, Previous /
Up / Next, numbered blocks): every concept has a page. Planned in five steps — (1) pages
from the data we have, (2) written pages (`content/pages/<id>.md`, numbered blocks),
(3) pages in proposals (the page file in the same pull request — the backend builds each
file's path from the id, so it can add this one too), (4) static HTML per page at
`/atlas/<id>/`, held to the strictest accessibility, (5) figures, equation numbers,
exercises, a PDF. Step 1 is done:

| Piece | Rule |
|---|---|
| Chapters | Like the map reads (Decision 34): a concept's parent is its most general neighbour that's more general than itself (relations, and assumptions that point to a concept); one with none is a chapter. Chapters and sections go bigger first, then more important, then A→Z, and are numbered like a book (3, 3.1, 3.1.1); reading order walks the tree depth-first. `src/graph/contents.ts`, pure. *Replaced by Decision 39: the closest more general concept along the map, not only a neighbour.* |
| The page | Section number, the concept with its kind, field and status, **Show on the map**; Definition (a ruled block); the equation or formulas typeset; what it assumes (type's heading); **How it connects** — every relation as a sentence, out and in, with its description and derivation folded; the type's own sections (Explains, Applies to…); Assumed by; **In this chapter/section**. Previous / Up / Next above and below, and the trail of chapters. |
| Sidebar views | **Contents** (the tree, sections folded except around the current page), **Neighbours** (the current page's relations, out and in, and linked assumptions), **By kind** (type families → kinds → A→Z). One filter for all: a name, kinds of concept, and kinds of relation (the Neighbours view). Filtering keeps the tree's shape — a section above a match shows as context. The chosen view is remembered in this browser. |
| Ways in | **Open its page** on every concept's card; an **Atlas pages** tab; search opens the page while on the pages; **Read the atlas as pages** on the home page; **Show on the map** back. |
| Address | `?mode=page&concept=<id>` (`?mode=page`: the chapters); each move is a history entry. Fluff has no page. |
| Card | Stays as it is — short; the page is the long form. |
| Loading | The page view is its own chunk, loaded on first visit. |

Accessibility is in docs/ACCESSIBILITY.md → Atlas pages (axe clean in both themes and on a phone).

**Open paths:** a curated contents file that overrides the automatic order; the next four
steps above.

## Decision 37 — Pages in Markdown + LaTeX at many depths; relation pages; connections; relation categories (2026-10)

Corrections to step 1 of the atlas pages (Decision 36), which also bring in most of
steps 2 and 3:

| Piece | Rule |
|---|---|
| Markdown + LaTeX | A page is written in the cards' Markdown + LaTeX, with what a page needs on top (`src/lib/pageText.ts`): headings, lists, display maths, blocks (`::: definition` … `:::`) and links (`[[concept_id]]`, `[[relation:edge_id\|words]]`, `[words](https://…)`). One file per depth: `content/pages/<id>/depth-<n>.md`. Parsed into React elements, never inserted as HTML — only KaTeX's own output is, and KaTeX adds MathML, so equations are read out. `scripts/check-pages.mjs` stops the build on a page that won't show as written (a gap in the depths, an open block, a link to nothing, maths KaTeX can't typeset); the site loads the files as they are, one small chunk each (`src/data/pageSources.ts`). Typst was built first (commit ce2531d) and set aside: its browser compiler (30 MB) is over Cloudflare's 25 MiB per-file limit, so the editor could only approximate it; one format for cards and pages keeps a single preview that is exact. |
| Depths | A page has as many depths as its authors write — unnamed, 1, 2, 3…, each going further, each standing alone. A reader picks one (a "Depth" radio group); the choice carries to the next page. Blocks are numbered within the section: Definition 3.1.2 on page 3.1 (definition, theorem, lemma, example, remark, checkpoint; objectives and proof unnumbered). |
| Editor | A **Page** field — a text per depth, **Add a deeper level**, a quick reference, and a preview drawn by the page's own renderer (links in it open in a new tab, so the draft stays). An edit leaves the page alone until "Edit the page" loads it, so a proposal can't wipe a page by accident. The page travels in the same pull request (`pages` in the proposal; the backend builds each path from the checked id; dropped depths are deleted). Equations stay LaTeX. |
| Relation pages | Every relation has a page (`?mode=page&relation=<id>`): the relation as a sentence, its category, its two concepts with their definitions, how they connect, the derivation, other relations between the two. For now from the card's information. Reached from "About this relation" on a concept's page and **Open its page** on the relation's card. |
| How it connects | A drawing of the page's neighbourhood — first-order connections on the inner ring, second-order on the outer (by the neighbour that reaches them) — then the relations grouped by category, each with **Further, through X** listing that neighbour's other connections. |
| Relation categories | Ten broader kinds of relation (`relationCategories` in conceptVocabulary.json): Learning order, Dependence, Derivation, Description, Explanation and prediction, Evidence, Classification and parts, Occurrence, Conditions, Association — the two directions of a relation together (derived from / by, describes / described by), relates with links. Every type is in exactly one; the validator refuses a new type without one. |
| Filters | Kinds of concept by family and kinds of relation by category, each group folding, with an "All of …" checkbox that's checked, unchecked or mixed. |

**Open paths:** showing a proposed page in the Community view; written relation pages
(`content/pages/relations/…`); figures and equation numbers on pages (images need the
rules in BACKLOG feature-66 first).

## Decision 38 — Feedback as GitHub issues; the map on a phone (2026-10)

| Piece | Rule |
|---|---|
| Feedback | A **Feedback** link in the header (and on the home page) opens `?mode=feedback`: anyone signed in with GitHub — no invitation needed — picks what it's about, writes a title and a message, and may say which page it's about (the page they came from). The backend opens it as an **issue** in the atlas repository through the GitHub App (`POST /api/feedback`), labelled `feedback` and `feedback: <kind>`, naming the writer with an @mention so they follow the replies. Other @names in the words are made inert (a zero-width space) so the form can't ping strangers; one person may send 5 an hour per Worker instance. The form says before sending that issues are public. Without the backend (local development) it points to the GitHub issues page. |
| Why issues, not email | The backend already has the App and sign-in; issues are tracked, labelled, answered and linked to the pull requests that fix them, in the same place as proposals; replies reach the writer without the site storing an address; and a Worker can't send email without a third-party mail service and another secret. The cost is that feedback is public — said on the form, with GitHub's private vulnerability reporting for security problems. Needs the App's **Issues: read and write** permission (docs/COMMUNITY-BACKEND-SETUP.md); until it's granted the form says the site can't open issues yet. |
| Legend | Folds to one **Legend** button (`aria-expanded`); folded at first on every screen (since Decision 77; before, only on a phone), then as the reader last left it (localStorage, a convenience). The Community tab's account panel folds the same way, though at first only on a phone, to **Account · not signed in** (or who's signed in); a sign-in problem shows either way (`lib/useFold.ts`). On a phone the map controls sit above the folded legend, the concept list keeps the top. |
| Panning on a phone | A drag that starts on a concept pans the map, as one on the background does (an 8px slop keeps taps as taps). Cytoscape leaves such a drag still because the concepts can't be moved — and at the whole-map zoom on a phone the circles and their touch margin cover most of the screen, so a finger rarely found anywhere that panned. Also works around a Cytoscape 3.34 throw on a pinch that starts on a concept. |
| Zoom-out limit | The map zooms out to half the whole-map view (`minZoom`, following the layout and the window). Past three quarters of it, or panned until none of the map is on screen, a **Take me back!** button returns to the first view. |

## Decision 78 — A fluid map on weaker computers, and names that show importance again (2026-12)

Requested after the map lagged on a weaker laptop, and Decision 77 made every zoomed-out name look alike.

| Piece | Rule |
|---|---|
| Cause of the lag | Every frame of a zoom gave names and lines a new size — all 230 relations, though 42 showed — and Cytoscape styled and measured each again. Mostly older than Decision 77, which added to it. |
| Sizes at rest | Names, lines and which concepts show are worked out once the map has been still for 0.15 s. While it moves, everything scales with it. Hidden relations are sized only when they show, or on hover. |
| Drawing | At rest everything is drawn directly, so it's sharp; while the map moves, Cytoscape's stored images of each element are used. Its whole-layer images stay off: they made the start of a zoom slower. |
| Measured | Median frame with the processor slowed 4×: zooming about 450 → 14 ms, sliding about 30 → 14 ms. The first few frames of a movement are slower while the images are made. |
| Kept so | The browser test fails if anything is resized while the map moves, or a frame is slow at a quarter of the speed. |
| Names | Zoomed out, 14px up to importance 5, then up to 20px at 10 (it was all 14px). Regular weight, not bold: bold didn't make them easier to read, and the style guide asks for it only as emphasis. Size says importance; a relation's name is told apart by running along its line on a plate, and turns bold when highlighted. The layout still measures concept names in bold, so no concept moved. A name with no room at its size is written at 14px before it's left out. |
| Inside the circle | A big concept's name is written inside its circle, under a smaller glyph, wherever it fits at 14px or more; else beside it. |
| Unchanged | Which concepts show at which zoom. Considered: opening with importance 9 and 10 only (21 concepts instead of 42) — for Sophie to decide. |

## Decision 77 — Dyslexia-friendly reading: cream, no italics or capitals, one Reading menu (2026-12)

Requested after checking the site against the British Dyslexia Association's style guide.

| Piece | Rule |
|---|---|
| Light theme | Dark ink on cream instead of near-white; panels are opaque in both themes and light has no nebulae, so nothing shows through behind text. Links reach 7:1. Circles are filled lighter and names on them have no outline. |
| Type | No italics, no block capitals; 14px at least, 16px for reading; about 70 characters a line. |
| Map names | Concepts bold (regular since Decision 78), relations regular: that replaced upright/italic (Decision 69). Both layouts were redone from regular and bold glyph tables. |
| Zoomed out | Cytoscape's `min-zoomed-font-size` rounds the zoom up to a power of two, so names well under the 9px floor were drawn. Now a concept's name too small at its own size is written at 14px (since Decision 78, up to 20px) below, above or beside its circle, the more important first, and left out where there's no room (`src/graph/mapNames.ts`); a relation's name shows from 12px and never over a concept's. Fitting the view still counts names at their own size, or it would chase itself. |
| Reading menu | Background, font, spacing and text size in one header menu, for the whole site and the map. It replaces the pages' toolbar (Decisions 66, 67) and the map's OpenDyslexic button (Decision 69); choices made there are kept. Another paper only recolours the map. |
| Theme | Follows the device until the reader picks one (it was always dark). |
| Build | Open Sans gets a layout too: three searches instead of two, each in its own process. |
| Not done | Text to speech; simpler descriptions (Sophie's). |

## Decision 76 — Mathematical objects and methods, methods under Knowledge, and Other (2026-12)

| Piece | Rule |
|---|---|
| Mathematical formalism | Split in two: `mathematical_object` (a function, operator, space, distribution, map) and `mathematical_method` (a procedure, or a field of maths used as a toolkit). Both may carry `formulas`. |
| Considered | "Mathematical representation" for the first — set aside: it doesn't suit a vector space or a PDF, and the tags' second layer already says how a concept is represented (Decision 12's types stay about what it is). |
| Re-filed | 16 formalisms became objects; Linear Algebra and Differential Geometry methods, joined by Parallel Transport and Orthogonal Projection (were `method`); Kinetic theory a `theory`. |
| Method/technique | Moves from the legend's Research to Knowledge, so the category filter marks it there too; its colour from pink to green (Decision 29: a type's group reads from its colour). |
| Other | `other`, for a concept that fits no kind. Under Knowledge, in a neutral grey. |
| Old data | Drafts in a browser and personal maps may still say `formalism`: they're read as `mathematical_object` (`currentType()` in types.ts). No database migration. |
| Open path | Glyphs for Mathematical method and Other — plain circles until Sophie draws them. Mathematical object kept the f(x) at first; since 2026-12-30 it has three overlapping circles, from a new sketch. |

## Decision 75 — A personal map can have its own relation types (2026-12)

| Piece | Rule |
|---|---|
| Adding one | **Other…** in a personal map takes a new relation ("is implemented by") and its broader kind (Decision 37), saved with the connection. From then on the map offers it between those two kinds of concept, and suggests it under **Other…** elsewhere, without asking its kind again. It never reaches the atlas or another map. |
| Stored | On the relation itself: `category`, the key of its broader kind. The map's own types are the ones its relations use, so there's no list to keep and no database migration; a type goes when its last relation does. The server checks the words as for the atlas, and that one type has one kind across the map. |
| Shown | As its own words everywhere; under its broader kind on the pages and in their relation filter. |
| Open path | Renaming a type, or changing its kind, means removing its relations and adding them again. |

## Decision 74 — A personal map's concepts may stand alone (2026-12)

| Piece | Rule |
|---|---|
| Connections | Optional for a new concept in a personal map, so a map can be about any subject, with nothing from the atlas. On the atlas a new concept still needs at least one. |
| Connected drafts | Saved together, in one save: the draft and every draft it's connected to, directly or through another. Before, each had to wait for the other to be saved, so two drafts connected to each other couldn't be saved at all. If one of them isn't finished, the form names it and links to it. |
| Unchanged | Proposals to the atlas: one pull request per concept, in the order of their dependencies. |

## Decision 73 — The relation picker offers what the two kinds already use (2026-12)

| Piece | Rule |
|---|---|
| Offered | Between two kinds of concept, the picker lists the relation types the atlas already has between them, in **either direction** (**Swap direction** turns the connection round), and in a personal map also the map's own. **Relates to** is always there: it's the neutral start of a new connection. A connection's current type stays listed. Until the concept has a kind, every type is listed. The fixed pairs of Decision 52 are unchanged. |
| Other… | Refines Decision 40: the field suggests the types not in the list. Words that name an existing type, by its key or as its sentence reads ("is described by"), use that type and add nothing to the vocabulary; only a new relation asks for its category. Without this, a type the pair doesn't use yet could be neither picked nor written. |
| Not a rule | The list is a shortcut, not a check: a proposal may use any type, and once accepted it's offered for that pair from then on. |

## Decision 72 — Sign in from the header; a filter lifts what it keeps; course goal names (2026-12)

| Piece | Rule |
|---|---|
| Sign in | The header has **Sign in** (GitHub) on every view, once the site is connected to GitHub; it comes back to the same address. Signed in, it shows the GitHub username and **Sign out**, which reloads the page so every view starts again signed out. The Community tab's Account panel stays as it was, with the invite and privacy notes. |
| Filter lift | While a type filter is on (Decision 63), what it keeps counts as more important: its concepts and the relations among them as **2 points more important** (`FILTER_IMPORTANCE_BOOST`), so the lines are thicker and the relation names larger, and the relation names are drawn 1.2× larger again. A kept concept's name is drawn 1.2× its size, at least its larger hover size; zoomed out it grows to hold 12 px on screen, up to **4×** its own size (`FILTER_GROW_MAX`). At 8× the names showed on the whole-map overview but piled into each other where learning concepts cluster; at 4× they show one or two zoom steps in, where the clusters have spread. A name written inside its circle keeps its size. Clearing the filter puts every size back. Nothing is moved. |
| Course goal names | **Edit name** sits under a course goal's name (editors only), not among Move up / Move down / Delete; the name becomes the field in its place, **Save name** or Enter saves it. The new and renamed name fields span the panel and wrap onto more lines (a two-line text field, line breaks turned into spaces); a name may be up to 200 characters (was 120), checked the same on the server. |

## Decision 71 — A smaller map shows its concepts as close in as the atlas does (2026-12)

| Piece | Rule |
|---|---|
| Before | A concept showed from `revealZoom(importance) × the map's whole-map zoom` (Decision 17): importance 1 about 20× closer than the overview. On the atlas that is about zoom 1.5. A personal map has fewer concepts, so its overview is already closer in — a 12-concept map's is about 5× the atlas's — and the same 20× pushed its minor concepts to zoom 8: of its 20 relations, 3 showed on the whole-map view and 10 even at 5×. |
| Now | `revealZoomAt(importance, overview)` in `src/graph/concepts.ts`: the same, but counted from `min(overview, ATLAS_OVERVIEW_ZOOM)` — the atlas's whole-map zoom on a desktop screen (0.075). Circles and names are the same size on every map, so a concept shows once you're as close as the atlas needs. Same maps: 12 concepts — 10 of 20 relations on the whole-map view, all 20 from 2×; 40 concepts — 16 of 67 on the whole-map view (was 13), 40 at 2× (was 16), all at 5× (was 40). |
| Unchanged | The atlas (its overview is at or below 0.075, so the rule is the old one); a map larger than the atlas likewise. |

## Decision 70 — Typing in the proposal forms costs only the field (2026-12)

Some visitors saw three to four seconds between a key and the letter. None of it was the server: LaTeX is typeset in the browser (KaTeX), and a draft is only sent when it's submitted. Each keystroke redrew the whole map and the page around the form. Measured on the production build with the CPU slowed six times: a new concept's name went from 6.1 s to 51 ms a key (median), its description from 11 s to 36 ms; an edit's description 60 ms, its equation 71 ms.

| Piece | Rule |
|---|---|
| Draft on the map | A draft's ghost on the map follows the form once typing pauses (250 ms, `useSettled` in `src/lib/useSettled.ts`), not on every key. Opening, switching or closing a draft still shows at once. The draft's shape is compared by what the map draws (`shapeSignature` / `stableShapes` in `src/community/draft.ts`): a description, a source or a note never redraws the map. |
| Concept list | The hidden "All concepts as a list" is built only when the concepts, the filter or the selection change, not on every key. Look-alike names ("similar concepts") are checked only when the name changes. |
| Previews | Formula and text previews are memoised and deferred (`useDeferredValue` in `src/components/RichText.tsx`): the letter shows first, the preview follows. The form's checks (formulas that don't typeset) and the pull request text are worked out the same way, from a deferred copy of the draft. |
| Kept | The draft is still saved in this browser on every key (cheap, and nothing is lost on a crash). A name change still redraws the map once typing pauses: the ghost has to fit its new name. Previews still typeset, deferred. |

, OpenDyslexic on the map; relation names larger, on up to three lines (2026-12)

| Piece | Rule |
|---|---|
| Site font | **Lexend**, the site's body font (`src/index.css`), served from the site like the reading fonts (`src/assets/fonts`, now loaded for every view). Headings and the wordmark keep Sora (`--display`). On the atlas pages, "Default" is now Lexend, so its own entry went; a reader who had picked Lexend there gets the default. |
| Map font | Lexend, or **OpenDyslexic** from the map's control bar (a pressed button, kept in this browser: `useMapFont` in `src/lib/useReading.ts`). Concept and relation names are drawn in it; the map is drawn again once the font's file has loaded. Separate from the atlas pages' reading font, which also offers Open Sans. |
| Two layouts | Names are measured from glyph tables, not the visitor's browser, so the layout can be worked out at build time: `src/graph/glyphWidths.json` now holds one table per map font, measured from the site's own font files (`scripts/measure-glyph-widths.mjs`). The build lays the map out once per font (`conceptLayout.json`: `even.lexend`, `even.opendyslexic`, one key for both). OpenDyslexic runs about 40% wider, so its names claim more room and its map is laid out looser on its own — nothing else is relaxed for it. Building the layout takes about three minutes instead of one. |
| Relation names | Larger: 17 px at least when zoomed in (was 14), the scale they grow from 13 (was 11); zoomed out they hold 14 px on screen (Decision 68's 12). A name wraps into **three lines at most** (`relationWrapEm`): a short one stays on one line, a longer one wraps at 7 em, wider only if three lines aren't enough; a status line ("proposed") never wraps. The wrap is in em, so the same words share a line at any size; hovered and highlighted names (larger, bold) wrap wider to keep their lines. The layout measures the wrapped block — shorter along the line, taller across it. |
| Spacing | The Even layout's gap between concepts along a relation is 160 (was 140), for the taller names. The layout's model of where a name sits was half an arrowhead off toward the source; Cytoscape draws it halfway between the rims, and so does the model now — the larger names had made the difference visible (a resource circle clipping "has a"). |
| Placing beside | The satellite search (learning concepts, proposals, a draft) steps outward in rings of a fifth of the new concept's width (was a half), up to 16: a big proposal stops at the first free spot instead of a whole circle further out. |
| Open | Two names of relations that cross can still overlap each other (only circles are checked, Decision 68); with larger names it shows more, in OpenDyslexic most. |

## Decision 68 — Relation names stay readable zoomed out, without growing over the concepts (2026-12)

| Piece | Rule |
|---|---|
| Before | A relation's name had a fixed size on the map (relationFontSize), so on screen it was that size × the zoom. As the map grew, the whole-map zoom fell, and names were under Cytoscape's 9 px cut-off at most zoom levels (on the map of 2026-12: none readable up to 3× the overview, 27 of 126 at 5×). |
| Now | Zoomed in, a name is its own size and grows with the map, as before. Zoomed out, it grows on the map to stay about 12 px on screen (`RELATION_READABLE_PX`, `relationFontAt` in `src/graph/concepts.ts`) — but only as far as its **room**: the largest of 1.25×…3× at which no circle that doesn't already touch it would cover it (`relationCovers` in GraphView, measured with the covers after the map moves). Past that it shrinks with the zoom until the 9 px cut-off drops it, so names still thin out when zoomed far out. Same map: 4 readable at 1.5×, 25 at 2×, 74 of 101 at 3×, 112 of 126 at 5×. |
| Unchanged | The layout still makes room for each name at its own size (Decision 32), so nothing is laid out again; the covered-name safety net is unchanged. Names of two crossing relations can still overlap each other — only circles are checked. |

## Decision 67 — A reading font for the atlas pages (2026-12)

| Piece | Rule |
|---|---|
| Choice | **Font** beside **Text size** in the pages' toolbar: Default, **OpenDyslexic**, **Open Sans**, **Lexend**. Kept in this browser (`src/lib/useReading.ts`). |
| Where | The page and its contents, headings included (`data-font` on `.atlas-pages`). Maths (KaTeX) and code keep their own fonts. Not the map: its labels are sized from a measured glyph table (`glyphWidths.json`), so another font there would misplace them. |
| Files | In the repository, `src/assets/fonts/<family>/`, taken from Fontsource 5.3.1 with each font's SIL Open Font License (`OFL.txt`); latin and latin-ext (OpenDyslexic: latin), regular and bold, italic where the family has one. Served from the site like Sora (Decision 51) — no font CDN, no new dependency. `fonts.css` loads with the pages; a face downloads only once it's chosen. |

## Decision 66 — Text size on the atlas pages; required fields inside optional lists; the resource's kind asked once (2026-12)

| Piece | Rule |
|---|---|
| Text size | A **Text size** slider in a toolbar above the atlas pages (the atlas's and a personal map's): 100% is the base size, up to 200% in steps of 10. It scales the page and its contents (CSS `zoom`, so maths and diagrams grow with the text) and widens the contents column with it, up to 40% of the width. Kept in this browser (`src/lib/useTextSize.ts`). In the toolbar, not the header, so the header still fits on one line, and the slider is never resized by the size it sets. |
| Variables | An equation's or formula's variables are optional, but a variable in the list needs its symbol and what it stands for. Once there are rows the list says so; Symbol and Stands for are marked **required** (`aria-required`); a half-filled row says what it still needs and its empty field is marked invalid. Example placeholders only on the first row, so empty rows don't look filled. |
| Resource kind | **Which kind** (free text) shows only for **Other**. The access questionnaire's kind follows **Kind of resource**: text → text, video → video, quiz → exercise, set when the kind changes; the questionnaire asks the kind itself only for Other. A resource saved before keeps its stored kind until its Kind of resource is changed. |

## Decision 65 — Experiment: circle size grows linearly with generality (2026-12)

| Piece | Rule |
|---|---|
| Why | The difference between big and small concepts read as too high. Generality 1–10 multiplied the radius by ≈ 1.5 per step (Decision 34), 7 → 270 px, so most concepts were small next to a few huge ones. |
| Rule | `SIZE_SCALE = 'linear'` in `src/graph/concepts.ts`: the same 7 → 270 px range, ≈ 29 px added per step. Mid-size concepts are about 3× bigger than before (generality 5: 124 px instead of 35), so the step from them to the largest is much smaller. A relation's width follows the same scale (`radiusShare`). `'geometric'` brings back the old sizes. |
| Proposals | Proposals are as big as their generality says too, and `placeNew`'s local push left them 300–640 px from their connection in a crowded neighbourhood. They (and a draft's ghost) are now placed like learning concepts (Decision 62): `placeAround` in `satellites.ts` sets each beside the biggest concept it connects to, in the freest direction, far enough for its relation's name and clear of the names already drawn; a chain of proposals follows its anchor; one connected to nothing yet still goes to `placeNew`'s column. Confirmed concepts never move. Fun mode's fluff keeps `placeNew`. |
| Side effects | Names written inside a circle start at radius 50, now generality 3 and up instead of 6. The smoke test's covered-name check skips a circle zoomed past (only a faint outline), like the map's own safety net. |

## Decision 64 — Educational resources carry an access assessment (2026-12)

| Piece | Rule |
|---|---|
| Taxonomy | Organised by **the kind of access a resource provides**, not by disability: nobody should have to say they're dyslexic to find clearly structured text. UDL is the foundation, not the list: UDL describes design principles; a filter needs concrete capabilities. Seven categories, `src/data/accessTaxonomy.json`: **Visual** (not colour alone, diagram descriptions, contrast or customisable, real text, scalable text and maths, visual content described aloud, no flashing and motion can be paused), **Auditory** (captions, transcript, spoken explanations in writing, visual alternative to sound, sign language, playback speed), **Physical access and input** (keyboard, no time-critical interactions, no precise pointing, assistive technologies, alternative input), **Cognitive and language** (structured and chunked, plain language, definitions, step by step, worked examples, summaries, own pace, prerequisites named, no distracting ads or autoplay, more than one language), **Mathematical** (equations as accessible text, notation in words, symbols defined, derivations in steps, several representations, visual reasoning in words), **Engagement and flexibility** (several approaches, several representations, optional activities, no time pressure, levels of depth, practice with feedback, non-linear), **Practical** (free, no account, phone or tablet, offline, slow connection). Added to the first proposal: audio description, no flashing, sign language, playback speed, no distractions, languages, and the whole Practical category (cost, sign-up, device and connection are access barriers too). Not exhaustive; open to discussion. |
| Capability, not quality | Each answer says whether the resource provides it — yes, no, not sure, doesn't apply — not how well (accurate, synchronised captions are a later level, BACKLOG feature-95). |
| Questionnaire | In the editor, required for every resource (new or edited): **1.** what kind of resource it is (ten formats; guessed from its media type), which decides the questions (a capability lists the formats it applies to: 40–44 questions per kind); **2.** the questions by category, each a short observable question with four answers, folded per category with its progress, and "Not sure for the N left"; **3.** how the answers were established. The free-text Accessibility field stays, optional, as "Anything else about access". Stage C of the proposal (an automated check) is left for later. |
| Status | One per assessment: **Self-reported** (the contributor's claim), **Checked** (each answer checked specifically), **User-tested** (tried with the relevant access method). An automatic checker only confirms what it tests, never the whole resource. A status per answer is the path when checks arrive (BACKLOG feature-95). |
| Data and checks | `attrs.access = { format, status, answers }`; the validator, the proposal checks and the draft all require every question its format asks answered, and no other. |
| Card | **Access** on a resource's card: its status as a chip and its kind, what it provides by category (✓), and, folded, what it doesn't (✗) and what's not known (?). |
| The atlas's resources | The seven were classified as **self-reported**, Yes only where there's evidence: the atlas's own text (a description, a picture's description, a curator's accessibility note) or the resource's page where it could be read (only the Physlets page loaded fully; four Physics Classroom pages refused the request, the PhET page loaded without its content). Everything else is Not sure, to be answered by someone who uses them. |

## Decision 63 — "Filter by": a menu, and the chosen categories with their relations (2026-12)

| Piece | Rule |
|---|---|
| Control | The control bar's **Highlight** row (Decision 59) becomes one button, **Filter by**, that slides open a small menu upwards: a checkbox per category (Knowledge, Research, Learning) with its types' colours and what it holds in words, a line saying what filtering does, and **Clear filter**. The button names what's chosen ("Filter by: Learning"). Escape or a click elsewhere closes it; the menu is `inert` while closed. (`TypeFilterMenu`) |
| Map | The chosen categories' concepts are left unmarked; they and the relations **between two of them** keep full strength (a quiet line too, arrow included); every other concept and relation fades (a relation from a chosen concept to another category's too); nothing is hidden. The matches show at any zoom. *Corrected the same month: at first the concepts one relation away kept full strength too, which made the filter read as wider than the chosen categories; the ring around the chosen ones was dropped, the fading alone does the work; and only the relations among the chosen categories stay clear, not every relation they have.* |
| Why no glow | The first version marked matches with a Cytoscape underlay; a reader saw one concept stay marked after the filter was cleared, though its classes were right. The ring has no underlay. |

## Decision 62 — Learning concepts are placed after the layout; their lines recede (2026-12)

| Piece | Rule |
|---|---|
| Layout | Learning concepts (learning goals, educational resources, misconceptions) are of secondary value on the map, so the layout's search never sees them: a group of the other concepts is laid out alone (its crossings and spacing counted among those only), and the learning concepts reachable from it are then set close around the concept they hang off (the biggest neighbour already placed; a chain, such as a resource on a goal, follows in order), in the direction freest of other concepts and lines, never over a relation's name nor with its own name covered (the layout's own name boxes, `labelFrame`/`coversName`), ring by ring outward if crowded (`src/graph/satellites.ts`). Done wherever a layout is packed, so the shipped layout holds the other concepts only. A concept whose only neighbours are learning concepts, and learning concepts on their own, are laid out as before. |
| Lines | A learning goal's relations are drawn as faintly as an educational resource's (Decision 61), `.quiet-edge`. Misconceptions' lines keep full strength: they are about the physics. |
| Filter | The control bar's **Highlight** (Knowledge, Research, Learning; Decision 59) is the broad category filter: the chosen categories are marked, the others fade, nothing is hidden. |

## Decision 61 — My maps as rows in groups; quieter resources; fuller expressions (2026-12)

| Piece | Rule |
|---|---|
| My maps | Two groups, **Your maps** (owned) and **Shared with you**. Each map is one row, all of it a single link (not a row of buttons): its title, then its role as a chip, its owner (shared ones), how many concepts and members, and when it last changed. `GET /api/maps` sends `owner`, `concepts`, `members`. A small preview per map (its concepts as dots in their colours) is kept for later (BACKLOG feature-90). |
| Resources' lines | A relation to or from an educational resource is drawn at about half the strength of the others (`.resource-edge`): resources point to material, not the physics. Its name keeps full contrast, and hovering or selecting brings the line to full strength like any other. |
| Learning goals | The editor no longer has a relation's **For this goal** ratings (a learning goal's importance and generality towards each concept it's a goal of): they repeated the goal's own importance and generality, which stay (`SHOW_GOAL_RATINGS` off). Values a relation already has are kept. |
| Expressions | A mathematical expression may also say what it says in plain words (`plain`) and list its variables (`variables`, as an equation's), edited like a formula's and shown under it on the card and page. |

## Decision 60 — A personal map shows where it leaves off on the atlas (2026-12)

| Piece | Rule |
|---|---|
| What | Each of the map's atlas concepts with relations on the atlas to concepts the map doesn't use gets short dashed stubs off its circle, ending in a dot in the other concept's type colour (`atlasExits` in `src/maps/exits.ts`; never fluff; the map's own concepts have none). |
| How many | The 3 most important per concept (`EXITS_PER_CONCEPT`); more than 4 shows 3 and a **+N** stub for the rest. |
| Where | Into the widest gaps between the concept's relations in the map, leaning away from the map's middle (`stubAngles` in `GraphView`); a fixed 44 px past the circle at any zoom; hidden with their concept. HTML over the canvas, like comment marks, so the map's layout never counts them. |
| Click | Each dot is a button: it opens the atlas centred on that concept with its card open (**+N**: on the map's concept itself, its relations all there). Back returns to the map. Its name ("Velocity (on the atlas)") shows on hover and focus and is the button's name, so the colour never carries it alone. |
| Switch | **Atlas connections** in the map controls (`aria-pressed`), on at first. |

Also 2026-12-01: the map's panels take the concept card's look: section titles in terracotta capitals
on a soft band, a type disc beside each concept's name, roles as chips (owner terracotta, editor sage,
commenter creme, viewer plain), also on **My maps**.

## Decision 59 — Highlight concepts by kind (2026-11)

| Piece | Rule |
|---|---|
| Where | The map's controls: **Highlight** · **Knowledge** · **Research** · **Learning** — the legend's three families, not its single types. Toggles (`aria-pressed`); several may be on. Every concept map: the atlas, the Community view, a personal map and the atlas while picking. |
| Effect | Concepts of the chosen families keep full strength, glow in their own colour and show at any zoom; the rest fade (a fifth of their strength), as do relations not between two highlighted concepts. Nothing leaves the map. |
| State | The view's own, not in the address; fun mode's fluff is never highlighted. |

Also 2026-11-29: a personal map's **Add a concept to this map** is now **Create a new concept**.

## Decision 58 — Several atlas concepts are picked on the atlas, unconnected ones said before saving (2026-11)

**Aim:** build a course map from the atlas faster than one search at a time, without concepts
floating alone on the map by accident.

| Piece | Rule |
|---|---|
| Entry | **Add several from the atlas**, on the map under **Create a new concept** (editors; until 2026-11-29 in the map's panel). The atlas map takes the personal map's place under the map bar; a panel under the bar holds the picks. |
| Picking | A click on a concept picks it, a second puts it back; the panel's search and the concept list (`aria-pressed`) pick too, so the keyboard does everything. Relations open nothing. The map's concepts can't be picked; they say **● In your map**, with a soft halo (a faint wide glow around a thin outline). |
| Connected | A pick is connected when relations (the atlas's, and the map's own) lead from it to the map, through the map and the other picks. In an empty map, the picks hang together around their largest group. |
| While picking | A pick says **✓ Picked**, or **✓ Picked · not connected** (dashed outline) when it isn't; the atlas concepts on the shortest way from it to the map (at most 3, `LINK_STEPS`; never fluff) say **＋ Would connect**. Words in the label, so colour never carries it alone. |
| Before saving | **Review and add** lists each unconnected pick with three choices: add it with the concepts that connect it (named; the default when there are any), add it unconnected, or leave it out. It names what will be added, and which of those weren't picked. |
| Saving | One save: a reference per concept (`pickChanges` in `src/maps/pick.ts`); the atlas's relations between them come along, as for any reference. |

**Open paths:** connecting an unconnected concept with a relation of the map's own (a **Connect it**
prompt on its card), for a course that links things its own way; a longer `LINK_STEPS`; keeping
the picks in the address so a picking session survives a reload.

## Decision 57 — Layers 2 and 3 are tags (2026-11)

Replaces Decision 55's `physicalRole` and `mathematicalCharacter` lists (merged 2026-11-25); its
`expressions`, its physical domain and its display stay.

| Piece | Rule |
|---|---|
| Layers | The kind (`type`) is the first layer — what kind of concept it is. Two more, as tags: **Semantic attributes** (what role it plays in physics) and **Mathematical and representational attributes** (how it's represented). A concept may carry several in each. |
| Format | `tags: { semantic?: string[], representation?: string[] }` on the node (docs/AUTHORING.md); checked by the validator, by proposals and by personal maps alike. A tag may be qualified ("Conserved quantity (under appropriate conditions)"): up to 80 characters, 12 per layer. Not on learning goals, resources or fluff (`UNCHARACTERISED_TYPES`). A draft kept with the older lists reads them as tags. |
| Words | Free, not a closed list: typed in, with suggestions — the starting words (`conceptVocabulary.json` → `tagLayers`, from the layers' table, with Decision 55's extra ones: State characteristic, Extensive, Intensive) and every tag a concept already carries (on the atlas, in the map, in open proposals and drafts). A new tag needs no vocabulary change: it's suggested once a concept with it exists. A known tag keeps its usual capitals. |
| Editor | One section, **Role and mathematical character**: a tag field per layer (chips with a remove button, a text field with the browser's suggestion list — Enter, a comma or **Add** — and the unused suggestions as buttons), then Decision 55's **Mathematical expressions**. |
| Shown | Decision 55's block on the card and page: **Physical role** and **Mathematical character** as tag chips, the physical domain, the expressions. |

**Open paths:** filtering or colouring the map by tag; merging near-duplicate tags (a curator's tool);
moving the kind itself to the image's eight broader kinds.

## Decision 56 — Comments on a personal map work in comment mode (2026-11)

| Piece | Rule |
|---|---|
| Mode | The map bar's **Comments** button (`aria-pressed`) opens the comments beside the map — a sheet over its lower half on a phone — and puts the map in comment mode, as in Lovable or Zotero: a click on a concept or relation picks it for a new comment instead of opening its card. |
| Parts | A comment is on the map, a concept (in general, or one of its parts: name, kind, description, details, relations, importance and generality, its page), a relation, or a page depth (`node:<id>:<part>` joins the anchors). |
| Marks | Each concept and relation with open threads shows a small numbered circle — a button naming the count and what it's on — pinned visible at any zoom while comment mode is on. Text on it measured: 6.0:1 dark, 7.5:1 light. |
| The panel | A new comment (what it's on, preset by the click; which part), then the threads: **To address** / Resolved / All, and only those on what was clicked. Each thread is answered, resolved or reopened in place. |
| Keyboard | Everything the map clicks do is in the panel's own controls too: the **On** list names every concept, relation and page depth. |

Replaces Phase 3's panel under the map bar.

## Decision 55 — Three layers of a concept: kind, physical role, mathematical character (2026-11)

**Aim:** say more about a physical concept than its kind: what role it plays in physics, and
how it's represented mathematically (Energy: a state characteristic, conserved under
appropriate conditions; a scalar, extensive; written $E$, $E = T + V$, $E = mc^2$).

| Piece | Rule |
|---|---|
| Layer 1 | Its kind (`type`), as before. The picture's own list (System, Quantity, Process, Phenomenon, Principle, Model, Mathematical object, Method) mostly maps onto the existing kinds; no kind was added or renamed. |
| Layer 2 | `physicalRole`: a list of text. `conceptVocabulary.json` → `physicalRoles` only **suggests** (the form offers them one click away): a concept may name others or qualify one, "Conserved quantity (under appropriate conditions)". |
| Layer 3 | `mathematicalCharacter`: the same, suggested by `mathematicalCharacters`. Plus `expressions`: how it's written, `{ tex, note? }`. |
| Physical domain | Its existing `attrs.domain` (the Field, a controlled list); not a second field. Shown with the layers when they're there. |
| Where | Top-level on the concept, optional, all empty for the existing concepts. Not on learning goals, resources or fluff (`UNCHARACTERISED_TYPES`; the validator refuses them there). Shown on the card and page only when one is filled in. |

**2026-11-25:** layers 2 and 3 are now tags (Decision 57): `tags.semantic` and `tags.representation`
replace `physicalRole` and `mathematicalCharacter`. Expressions, the physical domain and the display stay.

**Open paths:** a controlled list (refusing other values), once the suggestions settle; filtering
the map by role or character.

## Decision 54 — Even: fewer crossings between relations of the same standing (2026-11)

**Aim:** at each zoom level, the relations you see together (the ones of the same standing)
cross as little as possible. The total number of crossings isn't the aim: a landmark's line
crossing a detail's matters little, since they show and read apart.

| Piece | Rule |
|---|---|
| A relation's standing | The zoom level it shows from (`ZOOM_LEVELS` 8 / 6 / 4 / 2 / rest, by `revealZoom`: a relation shows once both its concepts do, so the less important one decides) and how thick it's drawn (its more general concept's size). `relationStanding` in `src/graph/evenLayout.ts`. |
| Weight of a crossing | `evenWeights`: 1 + 8 × alike, where alike is 1 for the same level and thickness, ½ one level apart, 0 from two apart (and less the more the thicknesses differ). A line through a concept costs 100, so it's never traded for crossings. A table per component; a lookup is all a crossing test adds. |
| The step | `untangleSameLevel`, after the existing search: crossings taken out one zoom level at a time — the overview's concepts among themselves, then, with those held, moving only what the next level adds (`untangle` gained `movable`), and so on; then concepts off lines again. Kept only if the weighted score improves. A crossing depends only on its two relations' four concepts, so a held level can't gain one between its own relations later. |
| Cost | ~3 s of the layout step (~76 s in all). |

Measured on the current graph (112 concepts; relations per level 41 / 40 / 48 / 24):

| | Same-level crossings (overview / 2.4× / 5.7× / 13.5×) | All crossings | Lines through concepts |
|---|---|---|---|
| Before | 1 / 2 / 0 / 0 — 3 | 13 | 0 |
| With the step | 1 / 1 / 0 / 0 — 2 | 14 | 0 |

**Tried and not kept** (same measure, same graph):
- The weights inside the whole search (seed choice, swaps, untangle): 2 same-level, but up to 22
  crossings in all and a line through a concept.
- **Building the map zoom level by zoom level** (not kept in the code: the overview's concepts laid out
  by stress among themselves, held, the next level placed among them): the overview reached 0
  crossings, but the deeper levels had many more (up to 24 in all); with an untangle per level,
  332 s. As extra seeds beside the normal ones: no better than the step above.
- Weighting each crossing by how much of the zoom range it shows (rather than by likeness).

**Open paths:** the one overview crossing left seems structural for stress layouts of this
graph; building by level removes it at the cost of deeper levels — worth retrying if the
overview matters more than the closer levels. A crossing-aware stress term remains open (Decision 47).

## Decision 53 — An atlas guide page replaces "How to read this map" (2026-11)

| Piece | Rule |
|---|---|
| Page | **Atlas guide** (`?mode=guide`): how to use the map (cards for concepts and connections, colour, size, zoom, search), the atlas pages, proposing an edit or a concept and submitting it as a pull request, how to become a contributor or moderator (by e-mail), and what we're working on (the layout; moving through the atlas by its pages). Text in `content/guide/en.md`, drawn by the pages' renderer like the privacy notice. |
| Header | The **Atlas guide** link takes the place of the **How to read this map** button, on every view. The short map guide still greets a visitor on the map for a few seconds; its content is in the guide page now. |

## Decision 52 — Relations fixed by kind, "other" resources named, the editor groups by topic (2026-11)

| Piece | Rule |
|---|---|
| Educational resources | Connected only with **helps understand**, from the resource to what it teaches. |
| Learning goals | Between two goals: **is a prerequisite for** (new, in *Learning order*; not part of a learning path, which follows only the strict one), **is a strict prerequisite for**, or **helps understand**. Between a goal and any other concept: only **is a learning goal of**, from the goal. A resource with a goal follows the resource rule. |
| Where it holds | The editor's relation picker offers only the allowed relations for the pair (no **Other…**), says why under the field, and starts a new connection with the allowed one the right way round. Drafts and proposals with any other relation are refused (`src/community/relationRules.ts`). The content validator warns, rather than fails, on relations written before the rule (14 at the time), so Sophie can redo them. |
| Other kind of resource | Choosing **Other** as the kind of resource asks **Which kind** (free text, required): `attrs.mediaTypeOther`, shown on the card instead of "other". |
| Fluff | Defined as *a node meant for entertainment and shared suffering, mixed with useful physics information and advice*. Still fun mode only, never on a learning path. |
| Editor order | Refines Decision 49: required before optional, **but topics stay together**. A kind's optional details (an equation in detail, a formalism's formulas, a resource's accessibility) now sit straight after **The concept**, before **Connections**, instead of after it. |

## Decision 51 — Personal maps keep only a GitHub account about a person (2026-11)

| Piece | Rule |
|---|---|
| Personal data | A signed-in person's GitHub **account number** and **username** — nothing else: no e-mail (never requested from GitHub), no name, no avatar, no IP address in the database. Plus what they write (maps, comments) and do (edits, membership). |
| Link viewers and readers | Nothing stored. Learned ticks, drafts and preferences stay in the browser. |
| Account deletion | Username and number are deleted; maps they own go with them; in others' maps their comments and edits stay as **"former member"** (`ON DELETE SET NULL`, `migrations/0001_personal_maps.sql`). On request, their comments are removed too. |
| Who sees what | Members see the map, each other's usernames, comments and history; a share link shows the map only. |
| Responsible | Guilherme Daudt and Sophie Ashworth, jointly (Art. 26 GDPR), based in Germany; contact morph_initiative@protonmail.com. |
| Notice | Published at `?mode=privacy` (English) and `?mode=privacy&lang=de` (German), linked from the header and next to every "Sign in with GitHub"; text in `content/privacy/en.md` and `de.md` (the German file is the repository's one exception to "everything in English"); maintainers' notes in `docs/PRIVACY-NOTICE.md`. Supervisory authority: LDI NRW. No Impressum for now (private, no financial benefit) and no separate joint-controller arrangement. |
| Fonts | Sora is served from the site (`@fontsource/sora`) instead of Google Fonts, which sent every visitor's IP address to Google (LG München I, 2022). The smoke test checks that reading the site contacts no third party. |

## Decision 50 — Personal maps live in a database (Cloudflare D1) — accepted (2026-11)

Personal maps (`.claude/plans/epic-personal-maps.md`): maps a user builds from scratch,
referencing the atlas's concepts, shared with chosen editors, commenters and viewers, and
with anyone holding a link. The pilot is one educator's course map, built with Sophie and
mhardtke; long term, a premium feature for educators and researchers.

| Option | Status |
|---|---|
| **Cloudflare D1 behind the existing Worker** (members, roles, links, comments, revision history in tables; editors sign in, link viewers don't) | ✅ **Accepted** 2026-11-20 — the schema is `migrations/0001_personal_maps.sql`, the binding `MAPS_DB`, set up by hand (docs/PERSONAL-MAPS-SETUP.md); who may create maps: `"maps": true` in `community/experts.json` |
| One GitHub repo per map in an organisation | ↩ path: keeps git as the truth, but every edit is a commit, comments live outside the app, every editor needs GitHub |
| Course maps as files in this repo | ↩ path: public to everyone, every change waits for a merge and deploy, no comments in the app |

It lifts *"no own server or database"* (Decisions 18, 25; `CLAUDE.md`) for
**personal maps only**: the atlas stays in git, reviewed through pull requests. A personal
map uses the atlas's own format for concepts, relations and pages, so the same checks,
renderer and accessibility apply, and a map can be exported to files.

## Decision 49 — The proposal form: required first, pages written on the page, no claim (2026-11)

| Piece | Rule |
|---|---|
| Order | What a proposal needs comes first: **The concept** (name, kind, description, and the kind's own required fields — an equation's formula; a resource's link, kind and time), then **Connections**. Then the optional sections, each marked *optional* in its title: the kind's details (an equation's plain words, variables and representations; a formalism's formulas; a resource's accessibility), **Field and scale**, **What it assumes**, **Pictures** (two sections, no longer one), **Its page**, **Source/Evidence**, **About you**. **Check and export** stays last. |
| Pages | Every concept has its page from the start, built from its card — definition, equation, assumptions, connections. The written depths are edited **on the page**: **✎ Edit this page** opens them in the concept's edit draft (the same one the Community editor opens, kept in the browser), with previews and the maths check; **Review and submit** opens the draft in the Community view. The form shows only a note: what the draft carries, and **Edit its page**. A new concept's page is written once it's on the map. |
| Claim | Removed from the form and the draft. A draft saved with one drops it when read back; a proposal no longer carries one. Open proposals that already have one still show it on their card. |
| Source/Evidence | The evidence section is **Source/Evidence**: **Add a source or evidence**, "Source 1 isn't a valid DOI". The data keeps its name (`evidence`). |
| Colour | Every field's title in the editors (the form, the page editor) is in the accent's ink (`--terra-ink`, Decision 48), like the section titles. |

**Open path:** a new concept's page written in the form again, for proposers who want to
send the page with the concept.

## Decision 48 — The concept map is the front page; terracotta accents (2026-11)

| Piece | Rule |
|---|---|
| Front page | The home page (galaxy hero, search, landmark chips) is retired: the site opens on the concept map, at the site's own address (`?mode=concepts` without a goal is written as `/`). Old links (`?mode=home`, the retired topic views) land on the map. The wordmark goes to the map. `Home.tsx`, `Galaxy.tsx` and the search's hero variant are gone. |
| Show path to this | Removed from every card: it served no purpose in this iteration. A path still opens from `?goal=<id>`, with its panel and goal bar. |
| Colour | Blue stays the main colour — links, focus, pressed controls, selection. **Terracotta** is the accent, after the reference (morphorganizer.lovable.app: navy with a terracotta primary): titles in capitals in its ink, section titles with a soft highlight, cards and side panels with a 3px side border, the active tab underlined, the card's **Open its page** outlined, atlas page headings with a short rule, the wordmark fading blue → terracotta, one nebula warm. Tokens `--terra`, `--terra-ink`, `--terra-soft`, measured in both themes (ACCESSIBILITY.md). |

**Open paths:** the reference's other accent, a muted sage, for a second family (e.g. the
Learning or Community side); a serif display face for the wordmark and page titles, as the
reference has; terracotta for primary buttons instead of an outline.

**2026-11-24:** the accent is fixed on terracotta. The header's accent picker and its two
alternates (forest green, creme, `lib/usePalette.ts`) are removed; they stay in git history
as a path.

## Decision 47 — Two arrangements of the map: Clustered and Even; sharper, more legible map (2026-11)

The map gets a second arrangement beside the existing one, chosen with **Clustered** /
**Even** in the map's control bar (remembered in the browser; both map tabs share it), so
the two can be compared.

| Piece | Rule |
|---|---|
| Clustered (as before) | The force layout: big concepts push harder, a specific concept is pulled to its most general neighbour (Decisions 15, 28, 32, 34, 41). New last step: concepts a line passes through are moved off it (`clearLines`), kept only when no crossing is added. |
| Even (new, `src/graph/evenLayout.ts`) | No gravity, no pull. Stress majorization: every pair of concepts sits as far apart as the shortest path between them, each relation as long as its two concepts' boxes plus a comfortable gap (`EVEN_GAP` 140) or what its name needs. Then the clustered view's clean-up — names given their room, concepts' places swapped to take crossings out — and `clearLines`. Scored with a line through a concept as bad as a crossing (`evenScore`). |
| Shipped | Both are worked out at build time (`scripts/build-layout.mjs`) and shipped in `conceptLayout.json` (`components`, `even`). Without a match, the browser works out a quick Even arrangement (one seed, no swaps). The build's layout step takes ~5 minutes instead of ~3. |
| Switching | The map glides from one to the other and is framed again; proposals, drafts and fluff are placed around it as before. |
| Relation names | No name is smaller than 14 model px (`EDGE_LABEL_MIN`; it was 11 between two small concepts) — the layout makes room for the larger names. |
| Sharp glyphs and names | Cytoscape drew elements from bitmaps cached at fixed zoom steps and showed a coarser one while zooming — fuzzy glyphs and names, and a glyph cached before its image loaded stayed missing. The caches are switched off (`sharpRendering`; measured: no slower, since the map's per-zoom updates kept invalidating them anyway). Glyph images are 512 px instead of 96, for browsers that scale an SVG's pixels. A circle zoomed past keeps its glyph at 22% instead of 8%. |

Measured on the current graph (one connected group, 90 concepts):

| | Crossings | Concepts on a line | Names covered | Spacing variation (nearest-neighbour CV) |
|---|---|---|---|---|
| Clustered | 5 | 5 | 4 | 0.65 |
| Even | 12 | 0 | 2 | 0.46 |

**Update (2026-11-21): Clustered switched off for now.** With the atlas grown to one group of
112 concepts, the clustered search made a fresh build take ~15 minutes (Cloudflare and CI
build without the cached `conceptLayout.json`), and Even reads better. `CLUSTERED_LAYOUT = false`
in `src/graph/conceptLayout.ts`: the build skips the clustered search (layout step ~80 s), every
map shows Even, and the control bar has no arrangement switch. The code and its tests stay;
`true` brings it back. Making `untangle` and `clearLines` score only what a move changes (as
`swapNodes` does) instead of the whole layout per trial is the path to affording it again.

**Open paths:** Even has more crossings — stress layouts keep distances, not planarity; a
crossing-aware term in the stress, or a planarization step, could take more out. Concepts
are still sized by generality in both; an Even variant with uniform sizes is possible.

## Decision 46 — Model, goals rated per concept, resources described, equations in plain words (2026-11)

| Piece | Rule |
|---|---|
| Model | *Model/behaviour regime* became **Model**, with a learner-friendly definition (`plain`, shown first in the legend and the editor) and the extended one, and new examples. States and regimes are no longer part of it. The id stays `model_regime`, so the five concepts of that kind and open proposals keep working. |
| Learning goals | A relation with a learning goal at one end may carry `importance` and `generality` (1–10): how central and how broad the goal is *for the concept at the other end*. A goal linked to two concepts can rate differently for each. The card's **Learning goals** (a "TBD" placeholder until now) lists the linked goals, the most important first; the relation's card shows both. Any other relation refuses them. |
| Show path to this | Sophie links goals with **is a learning goal of** (goal → concept), which the path didn't follow: her alpha-decay goal's path was the goal alone. The path now reads it backwards, as `strict prerequisite for` into the goal; the cycle check covers both. A resource joins every step it's linked to by any relation, not only **helps understand**. |
| Educational resources | **Kind**: text, video, quiz, or **other**. **Time** is free text, so a range fits ("20–30 min"), with a reading and a listening time beside it (at least one of the three). An **Accessibility** box on the card says who it works for (Markdown; "Not described yet" until it does). `estimatedMinutes` became `estimatedTime`; a draft's minutes carry over. |
| Plain words | An equation, each representation, a formalism's formula and each variable may say what it means without symbols (`plain`). The editor has a field for each; the card shows "In plain words: not written yet" under an equation without one. |
| Removed | The four sample resources (`example.com` links) and their relations; the `review` field ("Open question for the author") on concepts and relations, with its card box — the validator now refuses it. The twelve questions are in git history. |

## Decision 45 — Review happens on GitHub: the map shows the pull request's review (2026-11)

The plan had experts vote on the site (verify, dispute, needs clarification) and mark a
proposal *contested* with a dispute summary (Phase 4). Review moved to GitHub with the
pull requests, so none of it was ever fed: every live proposal showed "✓0 ✗0 ?0" and
"Voting opens in a later phase".

| Piece | Rule |
|---|---|
| Review state | The backend reads each open proposal's pull request reviews when it lists them (`GitHub.reviewOf`): each reviewer's latest verdict (approved / changes requested; a dismissal clears it) and the comments (on the conversation, plus reviews left as comments). `Proposal.review = { approvals, changesRequested, comments }`. |
| On the map | The badge says it in words: "Proposed · ✓2 approvals · 1 comment", or "awaiting review". A proposal a reviewer asked to change is `state: "changes"` — the double outline and **⚑ Changes requested** that *contested* had. The card's **Review on GitHub** lists the three numbers and links the pull request's files. |
| Gone | The vote tally, `contested`, the dispute summary; the `ALLOWED_PROPOSERS` setting (`community/experts.json` is the only invite list); the editor's **Download as one proposal file** (it only fed the samples). **Download the files** stays: it's the way to propose for someone not on the invite list. |

Phase 4's voting and quorum (epic-community-review.md) stay a deliberate path, should
reviews on GitHub not be enough.

## Decision 44 — Educational resources can be proposed (2026-11)

"Educational resource" (`resource`, in the Learning family) was a kind on the map but left
out of the editor, as curated links rather than concepts. It's now in **Kind of concept**
like the rest, with its own fields: **Link** (http/https), **Kind of resource** (text, video,
quiz — `mediaTypes` in the vocabulary) and **Time to work through it, in minutes**; a
description says what it covers; no field of physics. Connected with **helps understand**,
it joins the learning paths of what it teaches. `rating` and `reviewCount` became
optional: they came with the curated sample list, and a proposer has none to give; an edit
keeps a resource's rating.

## Decision 43 — Curators may publish directly, for now (2026-11)

| Piece | Rule |
|---|---|
| Who | Experts marked `"publish": true` in `community/experts.json`. The grant lives in the repository, so it has its own history; `ALLOWED_PROPOSERS` never grants it. `DIRECT_PUBLISH=off` (a Worker setting) turns it off for everyone at once. `/api/me` says `canPublish`. |
| How | The editor shows **Publish now** beside **Submit as a pull request**, which stays the primary button. The backend runs every check a submission gets, opens the pull request as usual, and merges it at once through the GitHub App with a merge commit, as the curators do by hand. Its description says it was published directly. If GitHub won't merge it (a conflict, say), it stays open as an ordinary proposal, and the editor says so. |
| Why merge a pull request, not commit to `main` | Every change keeps a number, a description and GitHub's **Revert** button, which the curators already use (#39, #40). A commit pushed straight to `main` has none of these. |
| Dependencies | A proposal that depends on open proposals can't be published: merged, it would point `main` at concepts that are only proposed. It can still be submitted as a pull request. |
| Accepted costs | The checks (`checks.yml`) run after the merge, not before, so a change the server's own checks miss can break the build on `main`. Cloudflare then keeps the last good build live. Checks run against the concepts of the last deploy, so two quick edits of one concept are checked against the older version. A published edit may conflict with an open pull request on the same concept. The concept reaches the map with the next build, a few minutes later. |

**Open paths:** protect `main` so the checks must pass, and turn on GitHub's auto-merge for
these pull requests instead of merging at once. Changes would then land 2–3 minutes later,
and only once the checks pass. Retire the flag once the graph is built and review is the
norm again.

## Decision 42 — The editor helps with variables and checks page maths (2026-11)

| Piece | Rule |
|---|---|
| Variables | A formula's variable rows read the formula's symbols from KaTeX's parse (`lib/equationSymbols.ts`): listed until described, **Add these as variables** (one row each, symbol filled in), suggestions in each symbol field (a native `datalist`), and "Not in the equation above" on a row whose symbol isn't. A suggestion list, not a dropdown, so a symbol defined elsewhere can still be written. Symbols are compared written one way (`\vec v` = `\vec{v}`). KaTeX's `__parse` isn't documented API; tests pin what it returns. |
| Page maths | The editor runs the build's maths check on each page depth (`lib/pageMaths.ts`, shared with `scripts/check-pages.mjs`), with the fix for display-only LaTeX between single dollars. A page with `$ \begin{equation} … $` (PR #35, Lagrangian Formulation) reached `main` and stopped every build; its delimiters are now `$$`. |

## Decision 41 — Crossings first in the layout (2026-10)

The layout's score was one count of every problem — crossings, lines through circles,
crowding, stretched lines, covered names (×2). Now crossings come first: a layout with
fewer crossings beats any other, whatever else it has; the rest only decide between
layouts that cross as often (`LayoutScore.crossings`, `better`).

| Piece | Rule |
|---|---|
| Ranking | Crossings, then the other tangles, then length — in the seed search and the swap pass. |
| Untangling | `untangle`: each concept at an end of a crossing is tried around each neighbour (at the relation's length, 24 angles) and at their centre, and moved where the score is best. A spot is taken only if the concept overlaps and crowds nothing there and no more lines pass through circles. The 4 best arrangements of the search are untangled, then the best is shipped. Build time ~50 s → ~70 s. |
| Today | 6 → 3 crossings; lines through circles 5 → 4; covered names 5 → 3; lines longer than they should be 14 → 17. |
| Not done | Over 40 seeds the fewest found was 1 crossing — at the price of 10 covered names (from 3), 24 stretched lines and 7 lines through circles. That isn't shipped, as a line through a circle or a hidden name reads worse than a crossing. The map is sparse (74 concepts, 89 relations) and likely drawable with none at all; getting there means laying it out from a planar embedding rather than forces — a larger change. |

## Decision 40 — The editor's order, relation assumptions, new relation types, pictures; motion and the background (2026-10)

| Piece | Rule |
|---|---|
| The form's order | What the concept is comes first — name, kind, description, its maths, field, generality, importance — then what it assumes, its pictures and its page, and only then its connections, the claim, the evidence and the export. |
| A relation's assumptions | A relation can hold only under an assumption again ("under the assumption of small velocities"): `assumes` on the relation, the same `{ label, description?, concept? }` as a concept's. It's about that relation; a concept's own `assumes` (Decision 35) stays for what the concept always takes for granted. Shown on the relation's card and page and beside the relation on a concept's page; edited under each relation (**Under the assumption of…**). |
| Other… | The relation list ends with **Other…**: the proposer writes the new relation as it reads ("is a limit of") and picks its category, since every type has to fit one (Decision 37). The proposal lists it (`relationTypes`); its pull request adds the template and the category entry to `conceptVocabulary.json` as two inserted lines (`community/relationTypes.ts`), so the type ships with the request that needs it. Until merged it reads as its own words wherever the relation is shown. |
| Pictures | Up to four per concept (`figures`: file, alt, caption?, credit), files in `content/media/<concept-id>/`, PNG/JPEG/WebP/GIF up to 1 MB — no SVG (it can carry scripts). Alt text and a credit with the licence are required. The editor resizes a large picture to 1600 px and keeps new pictures in IndexedDB (localStorage is too small for them); a submission sends them beside the proposal, never in the pull-request description, and the backend writes each as a git blob after checking it's a picture the proposal names, of the kind its name says (its first bytes), and not too large. An edit that drops a picture deletes its file. Built into the site through `import.meta.glob` (`src/data/media.ts`). |
| Motion | The map glides by default, and **Reduce motion** stays (header and home page). Motion is on until a reader turns it off, whatever the operating system's setting; the choice is kept in the browser. The glides are short and follow what the reader does, so WCAG 2.2 AA asks nothing of them; 2.3.3 Animation from Interactions (AAA) asks that they can be turned off, which the button does. The backdrop that moves on its own — the home galaxy, the nebulae — has to be stoppable at any level (2.2.2, A): the same button. The stars in the app's background (`Starfield.tsx`) are gone. (For a moment the site was kept still with no button; that was undone.) |
| LaTeX outside maths | A page whose text has a LaTeX command outside `$…$` / `$$…$$` ("\\mathbf" written bare) is flagged, in the editor and by the build: it would show as plain text. |

## Decision 39 — The contents nest by closeness along the map (2026-10)

The first rule (Decision 36) only looked at direct neighbours, and only at strictly bigger
ones: two concepts just as general never nested, so 30 of 79 pages were chapters — Wave
function among them, its one equal neighbour (Schrödinger Equation) unable to hold it,
though Dark Matter is three concepts away.

| Piece | Rule |
|---|---|
| Chapters | The concepts of the greatest generality (10). Also the top of a part of the map no such concept is connected to (an isolated concept, say). |
| Everything else | Goes under the **closest more general concept**, wherever it is on the map — not only a neighbour. Closeness is counted along the relations, either direction: a relation of a **nesting kind** (`"nests": true` on its category in conceptVocabulary.json — Classification and parts, Description, Derivation) is one step; any other relation, or an assumption pointing to a concept, two. So the kinds that say one topic belongs in another decide where nothing else does, and a direct "relates" still beats a long detour. |
| Between two as close | The one that ranks higher: more general, then more important, then more relations, then A→Z (the same order sections come in). |
| The tie-break | Only when nothing more general can be reached: the concept goes under the closest one just as general that ranks above it, so two equals don't both become chapters. |
| Why it's there | Each page says it under its kind: "In Dark Matter, its closest more general concept: connected through “Wave function” - condensate and Wave Dark Matter." — or "the two are directly related", or why it's a chapter. |

Today: 15 chapters (12 at generality 10, plus three concepts with no relations), down to
five levels deep. Seven generality-10 chapters have no sections, as every neighbour they
have is also a 10 — a curated contents file (BACKLOG feature-64) or a tie-break among the
10s would gather them. A parent always ranks above its child, so the tree can't loop.

## Multi-agent workflow (web-dev-agent-system)

**Installed 2026-07-02** (Setup B from `../web-dev-agent-system-main`):
`.claude/` agents, `.mcp.json` (Chrome DevTools MCP), `scripts/preflight.sh` +
init-template.sh`, `start-dev-session.command`, `BACKLOG.md`, `ROADMAP.md`.
`CLAUDE.md` carries the real stack commands (npm, port 5173) and architecture.
Preflight: ✅ (gh CLI missing → `github: disabled` until the repo split).

Remaining manual step: create `.claude/settings.local.json` from
`.claude/settings.local.json.example` — it grants the agent session its
Bash/Write permissions, so it must be created by the user, then restart
Claude Code so `.mcp.json` loads.

**Slimmed down 2026-09-25:** the 13 template agents were reduced to five
(`planner`, `developer`, `reviewer`, `committer`, `live-qa`) plus the
`orchestrator.md` playbook; waves are derived from `live-qa:` commits instead
of a lock file, and the GitHub issue workflow was dropped. See `CLAUDE.md` →
Agent System. Start a session with `./start-dev-session.sh`.

## Roadmap hooks (later)

- Progress tracking (localStorage checkmarks per topic → curriculum shows % done)
- More domains (quantum computing, particle physics, astro instrumentation)
- Difficulty/effort estimates per topic; multiple curricula presets
- Search + filter by content type (book / video / course / paper)
