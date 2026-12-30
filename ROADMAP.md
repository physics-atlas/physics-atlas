# Physics Atlas — Roadmap

> One block per feature. Status lifecycle: 🟡 Planned → ✅ Implemented (or
> ❌ Skipped). Inserted **newest first** directly below the marker. The planner and
> committer edit this file — no manual edits, otherwise the markers break.

<!-- ROADMAP-INSERT-HERE: planner inserts new entries directly below this line, newest first -->

## feature-105: guidelines for new nodes in the guide

**Status:** ✅ Implemented <!-- status-line: feature-105 -->
**Planned:** 2026-12-30 — requested: guiding principles for a new node at the start of the atlas guide
**Implemented:** 2026-12-30

### Implemented
- `content/guide/en.md`: connections add information and stay few; the first explanation is conceptual, later depths go further
- Other: a plain square as its glyph, for now; Time-evolution Operator is a mathematical object (its kind was the retired `formalism`)

### Review
Not run — direct session.


## feature-104: a fluid map, names by importance, new glyph for mathematical methods

**Status:** ✅ Implemented <!-- status-line: feature-104 -->
**Planned:** 2026-12-30 — requested: the map lags on a weaker laptop; names should show importance again and stay inside their circles where they fit; a new sketch for the mathematical method's glyph
**Implemented:** 2026-12-30

### Implemented
- Decision 78. Names and lines are sized when the map comes to rest; stored images while it moves; a speed check in the browser test
- Names from 14px to 20px by importance, in regular weight, inside big circles where they fit
- Mathematical method: three overlapping circles; mathematical object keeps the f(x)

### Open
- Whether the map opens with fewer concepts, importance 9 and 10 (Sophie)

### Review
Not run — direct session.


## feature-103: dyslexia-friendly reading

**Status:** ✅ Implemented <!-- status-line: feature-103 -->
**Planned:** 2026-12-29 — requested: light mode and typography, map names, and one reading menu, after checking the site against the BDA's dyslexia style guide
**Implemented:** 2026-12-29

### Implemented
- Decision 77. Cream light theme and two more papers, opaque panels, no italics or capitals, larger text, shorter lines
- Map: upright relation names, bold concept names, readable names on the whole-map view, layouts for three fonts
- **Reading** menu in the header; the theme follows the device until chosen
- The legend starts folded on every screen

### Open
- Text to speech on cards and pages
- Simpler descriptions (Sophie)

### Review
Not run — direct session.


## feature-102: mathematical objects and methods, methods under Knowledge, Other

**Status:** ✅ Implemented <!-- status-line: feature-102 -->
**Planned:** 2026-12-29 — requested: Method/technique under Knowledge; Mathematical formalism split into object and method; an "Other" kind
**Implemented:** 2026-12-29

### Implemented
- Decision 76. Vocabulary, definitions, colours, card sections, validator, AUTHORING; 21 concepts re-filed
- Drafts and personal maps saved with the old kind read as Mathematical object

### Open
- A glyph of its own for Other: a plain square for now (feature-105); Mathematical method got its own in feature-104

### Review
Not run — direct session.


## feature-101: a personal map's own relation types

**Status:** ✅ Implemented <!-- status-line: feature-101 -->
**Planned:** 2026-12-28 — requested: new connection types in a personal map, for subjects the atlas's types don't cover
**Implemented:** 2026-12-28

### Implemented
- Decision 75. `category` on a personal map's relation; `mapRelationTypes()`, `edgeCategory()`, `relationTypeGroups()`; checked in `mapProblems()`
- Fixed: two different relation types outside the vocabulary counted as the same one in the duplicate check
- Tests: adding a type, using it again, one kind per type, the duplicate check

### Review
Not run — direct session.


## feature-100: concepts that stand alone in a personal map

**Status:** ✅ Implemented <!-- status-line: feature-100 -->
**Planned:** 2026-12-28 — requested: start a personal map on another subject, without connecting its concepts to the atlas; connections shouldn't be a condition for saving a concept in a personal map
**Implemented:** 2026-12-28

### Implemented
- Decision 74. `DraftContext.personalMap`: a new concept needs no connection there
- `draftGroup()` in `community/draft.ts`: connected drafts are saved together (`proposalChanges()` takes several)
- Tests: a concept alone in a map and on the atlas; two drafts connected both ways saved into an empty map

### Review
Not run — direct session.


## feature-99: the relation picker offers what the two kinds already use

**Status:** ✅ Implemented <!-- status-line: feature-99 -->
**Planned:** 2026-12-23 — requested: when creating a concept, show only the connection types that already exist between the two kinds of concept, and keep "Other" for adding one
**Implemented:** 2026-12-23

### Implemented
- Decision 73. `relationTypesByKinds()` in `src/graph/concepts.ts`; `DraftEditor.tsx` offers those types, "relates to" and **Other…**
- **Other…** suggests the remaining types and reuses one when its words are written (`knownRelationType()` in `community/relationTypes.ts`)
- Tests: the types between two kinds; an existing relation written under **Other…**

### Review
Not run — direct session.


## feature-98: sign in from the header; a filter lifts what it keeps; course goal names; guide notes

**Status:** ✅ Implemented <!-- status-line: feature-98 -->
**Planned:** 2026-12-18 — requested: a sign-in button in the top bar instead of only on the Community tab; the guide notes dyslexia-friendly fonts and asks for feedback instead of explaining OpenDyslexic; "page-only navigation" in the points to improve, and an invitation to tell us how to make the site more accessible or useful; a way to edit course goal names and a longer name field; larger text and a temporary rise in importance for what a filter keeps
**Implemented:** 2026-12-18

### Implemented
- Decision 72. Header **Sign in** / **@username · Sign out** (`App.tsx`)
- `FILTER_IMPORTANCE_BOOST`, `FILTER_TEXT`, `FILTER_READABLE_PX`, `FILTER_GROW_MAX` in `GraphView.tsx`: kept relations as if 2 points more important; kept names larger, growing zoomed out up to 4×
- Course goals: **Edit name** under the name; `GoalNameField`, a wrapping field across the panel; `COURSE_GOAL_LIMITS.name` 200
- Guide: a line on the dyslexia-friendly fonts asking for feedback; sign in at the top of any page; "Page-only navigation" and an invitation to tell us how the site could be more accessible or useful
- `index.html`: the page title is "Physics Atlas" (no subtitle in shared links)
- Smoke: renaming a course goal, the 200-character field, the header when signed in and when signed out

### Review
Not run — direct session.


## feature-97: typing in the proposal forms without delay

**Status:** ✅ Implemented <!-- status-line: feature-97 -->
**Planned:** 2026-12-12 — requested: typing in the forms lagged by up to 3–4 s on some computers; find out whether it's the client or the server, and keep per-key work only where it's needed
**Implemented:** 2026-12-12

### Implemented
- Decision 70. The cause was client-side: every key redrew the map's draft layer, highlights and fades, and the hidden concept list; previews typeset without memo
- `useSettled` (the draft overlay follows after a 250 ms pause; opening, switching or closing a draft is immediate); `shapeSignature` / `stableShapes`, so fields the map doesn't draw never redraw it
- The concept list memoised; look-alike names keyed on the name alone
- `MathText`, `InlineText`, `RichText` memoised with deferred input; DraftEditor's checks and pull request text from a deferred draft
- Measured (production, CPU ×6, median per key): name 6.1 s → 51 ms, description 11 s → 36 ms, edit description 60 ms, edit equation 71 ms

### Review
Not run — direct session.


## feature-96: Lexend for the site; OpenDyslexic on the map; relation names larger, wrapped to three lines

**Status:** ✅ Implemented <!-- status-line: feature-96 -->
**Planned:** 2026-12-12 — requested: Lexend as the default font for the whole site and the concept map, with OpenDyslexic as an alternative on the map (two layouts, fitted to each font's text; OpenDyslexic's can be looser); relation names larger zoomed in and zoomed out, breaking onto three lines at most; more spacing so names don't overlap concepts
**Implemented:** 2026-12-12

### Implemented
- Decision 69. Lexend as the body font (`index.css`, `fonts.css` loaded in `main.tsx`); the atlas pages' "Default" is Lexend
- `MAP_FONTS`, `glyphMeasureFor`, `conceptLayoutInput(graph, font)`; `glyphWidths.json` per font, measured from the site's font files; `build-layout.mjs` ships `even.lexend` and `even.opendyslexic`
- `useMapFont`; the **OpenDyslexic** button in the map's controls; GraphView draws, lays out and measures in the chosen font, and redraws once it has loaded
- `relationWrapEm` (3 lines at most), `labelMax` / `labelMaxEmph` / `labelMaxHover`; `EDGE_LABEL_FONT` 13, `EDGE_LABEL_MIN` 17, `RELATION_READABLE_PX` 14; `EVEN_GAP` 160
- `labelFrame` centres a name between the rims, as drawn; satellite rings a fifth of the width, 16 of them
- Tests: the wrap (one line, three at most, a status line whole), each font's measure and layout input; smoke: the font switch (drawn in it, its own layout, kept, back), no name over three lines
- Guide: the OpenDyslexic button

### Review
Not run — direct session.


## feature-93: access assessment for educational resources

**Status:** ✅ Implemented <!-- status-line: feature-93 -->
**Planned:** 2026-12-07 — requested: evaluate a proposed access-capability taxonomy (organised by kind of access, UDL as foundation) for gaps; a questionnaire that fits it (Stage A: kind of resource; Stage B: observable questions; Stage D: self-reported / checked / user-tested; Stage C skipped for now); classify the existing resources as self-reported; require the questionnaire and its status for every resource from now on
**Implemented:** 2026-12-07

### Implemented
- Decision 64. `src/data/accessTaxonomy.json` (7 categories, 46 capabilities, 10 formats, 4 answers, 3 statuses), `src/data/access.ts`
- `ResourceAttrs.access`; the draft (`accessFormat`, `accessStatus`, `accessAnswers`; filled in from a resource, guessed from its media type; older drafts read), required in `draftProblems`, `proposalProblems` and the validator; proposals list it as a change
- `AccessQuestionnaire` in the editor; **Access** on the resource card (`ResourceInfo`)
- The 7 resources classified, self-reported, Yes only with evidence
- Tests: the requirement, questions per kind, filling in from a resource, every atlas resource round-trips
- BACKLOG: feature-94 (the access filter), feature-95 (status per answer, quality levels, an automated check)

### Review
Not run — direct session.


## feature-92: "Filter by" menu; filtered concepts with their connections

**Status:** ✅ Implemented <!-- status-line: feature-92 -->
**Planned:** 2026-12-07 — requested: fix a concept (Newtonian Mechanics) staying marked after Learning on/off then Knowledge; clearer controls: a **Filter by** button opening a small sliding menu of the categories; highlight the filtered concepts' first-degree connections too
**Implemented:** 2026-12-07

### Implemented
- Decision 63. `TypeFilterMenu` (button + sliding menu, checkboxes, Clear filter, Escape / click away); `FILTER_GROUPS` moved to `typeColors.ts`
- `GraphView`: `type-match` (ring, no underlay), `type-link` (their relations), the rest `type-faded` (correction: the concepts one relation away fade too, no `type-near`)
- The stuck mark: not reproduced in headless Chrome (the classes cleared every time); the underlay that drew it is gone
- Smoke: the menu opens, Learning marks only learning concepts and their links, no neighbours, Learning off → Knowledge on/off leaves nothing marked, Escape closes
- Guide: **Filter by** under "In the map view"
- Learning concepts (feature-91) now also keep clear of relation names, theirs and others' (the smoke test found two covered); `labelFrame`, `coversName` exported from `layoutOptimize`

### Review
Not run — direct session.


## feature-91: learning concepts placed after the layout; learning goals' lines quieter

**Status:** ✅ Implemented <!-- status-line: feature-91 -->
**Planned:** 2026-12-07 — requested: broad category filters (Learning, Knowledge, Research) that fade the others; learning goals' lines as faint as resources'; Learning concepts left out of the layout and placed afterwards close around the concept they connect to
**Implemented:** 2026-12-07

### Implemented
- Decision 62. `conceptLayoutInput`: learning concepts leave the groups the search sees and become each group's `satellites`; `placeSatellites` (`src/graph/satellites.ts`) sets them around their concept when the layout is packed
- `GraphView`: `.quiet-edge` (was `.resource-edge`) for learning goals' and resources' relations
- The category filter was already there (feature-87, **Highlight** in the control bar)
- Tests: `satellites.test.ts` (placement clear of the rest, left out of the search, placed when packed, concepts with only learning neighbours as before)

### Review
Not run — direct session.


## feature-89: My maps as rows; expressions with variables; quieter resources; learning goals without ratings

**Status:** ✅ Implemented <!-- status-line: feature-89 -->
**Planned:** 2026-12-07 — requested: My maps as option 1 (rich rows) with option 3 (grouped), option 2 (previews) kept on the backlog; mathematical expressions with variables and descriptions; no importance and generality when creating or editing learning goals (2026-12-07: only the relations' redundant **For this goal** ratings; the goal's own stay); educational resources' lines fainter than the others
**Implemented:** 2026-12-07

### Implemented
- Decision 61. `MapsView`: **Your maps** / **Shared with you**, a row per map (title; role chip, owner, concepts, members, last change); `GET /api/maps` sends `owner`, `concepts`, `members`; previews → BACKLOG feature-90
- `MathExpression.plain` / `.variables`: the editor (`PlainWords`, `VariableRows` per expression), the draft (kept, cleaned, checked; older drafts read), proposals' change rows, the validator, the card (`FormulaParts`, shared with `EquationView`)
- `DraftEditor`: a relation's **For this goal** ratings removed (`SHOW_GOAL_RATINGS`); a learning goal keeps its own importance and generality
- `GraphView`: `.resource-edge` at about half strength
- Fixed: an educational resource's card had no **Propose an edit** (left over from before resources could be proposed, Decision 44); the editor already fills in and keeps its fields
- Fixed: the validator's tag check (`/s+/` for `/\s+/`) refused every tag with an "s" in it (Observational, Measurement, Tensor)
- Tests: server list fields; draft expressions with plain words and variables; smoke: My maps' groups and row

### Review
Not run — direct session.


## feature-88: stubs out to the atlas; the map's panels in the card's colours

**Status:** ✅ Implemented <!-- status-line: feature-88 -->
**Planned:** 2026-12-01 — requested: optionally show, at the edges of a personal map, stubs in the direction of its concepts' other connections, with a button to follow them on the atlas; more coloured elements in the personal map area, in the style of the concept card
**Implemented:** 2026-12-01

### Implemented
- Decision 60: `src/maps/exits.ts` (`atlasExits`), `GraphView` `exits` / `onExit` (dashed stubs, type-coloured dots, **+N**), `ConceptMapView` **Atlas connections** switch; a dot opens the concept on the atlas
- `.map-section-title` (Contents, From the atlas, Members, Share with a link, Course goals, Picked), `TypeBadge` beside concept names in the panel and the picker, `.role-chip` in the members list and on My maps
- Tests: `src/maps/exits.test.ts`; smoke: the stubs show, one opens its concept on the atlas

### Review
Not run — direct session.


## feature-87: highlight by kind; "Create a new concept"; adding several moved

**Status:** ✅ Implemented <!-- status-line: feature-87 -->
**Planned:** 2026-11-29 — requested: put "Add several from the atlas" under the map's add-a-concept button and rename that one "Create a new concept"; make concepts already in the map more distinguishable while picking (a glow); filter concepts by the three major types, fading the others rather than removing them
**Implemented:** 2026-11-29

### Implemented
- `ConceptMapView`: **Create a new concept**, with **Add several from the atlas** under it (`MapEditing.onPickFromAtlas`); gone from `MapPanel`
- `GraphView` `pick-in`: a soft halo (outline + wide underlay) around the map's concepts while picking
- Decision 59: **Highlight** Knowledge / Research / Learning in the map controls; `GraphView` `typeFilter` (`type-match` glows and is pinned, `type-faded` fades)
- Smoke: the type filter on the atlas; the new button place and name

### Review
Not run — direct session.


## feature-86: personal maps — several concepts picked on the atlas at once

**Status:** ✅ Implemented <!-- status-line: feature-86 -->
**Planned:** 2026-11-28 — requested: a button such as "Add multiple nodes from the map" that takes the editor to the atlas map, where clicks select concepts and a confirmation adds them all; unconnected picks marked while picking, then at confirmation added with the concepts that connect them, added unconnected, or left out
**Implemented:** 2026-11-28

### Implemented
- Decision 58. `src/maps/pick.ts`: `pickReport` (which picks no relation connects to the map, and the fewest atlas concepts that would, at most `LINK_STEPS` = 3) and `pickChanges` (one save of references)
- `MapPanel`: **Add several from the atlas**; `App`: the atlas in the map's place while picking, a click picks (`ConceptMapView` `picking`, also its concept list); `GraphView` `picking`: **✓ Picked**, **✓ Picked · not connected** (dashed), **● In your map**, **＋ Would connect**, all pinned visible
- `AtlasPicker`: the picks (put back, pick by name), then **Review and add** with a choice per unconnected pick, one save, "Added N concepts to the map." in the map bar
- Tests: `src/maps/pick.test.ts`; smoke: picking, the marks, the review's default, the save

### Review
Not run — direct session.


## feature-85: tags in two layers — semantic, and mathematical/representational

**Status:** ✅ Implemented <!-- status-line: feature-85 -->
**Planned:** 2026-11-24 — requested: add the layers (after the node type: semantic attributes, mathematical and representational attributes) as tags, several per node, typed in with suggestions from the tags already used; the image's words as the first ones; a new tag joins the suggestions
**Implemented:** 2026-11-24

### Implemented
- Schema: `tags: { semantic?, representation? }` on a concept (`src/data/types.ts`, `src/data/tags.ts`); the starting words in `conceptVocabulary.json` → `tagLayers`; checked by `validate-concepts.mjs`, proposals and personal maps; docs/AUTHORING.md, Decision 57
- Editor: a **Tags** section (`TagInput`) — chips, a typed field with suggestions (the vocabulary's and every tag in use: atlas, map, proposals, drafts), one-tap suggestions; drafts carry tags (older drafts read with none); an edit lists tag changes
- Card: **Role:** and **Represented as:**
- Tests: tag rules, suggestions growing with use, a draft round trip, old drafts; smoke: tags on a card, picked and typed in the editor
- Merged 2026-11-25 with the parallel `physicalRole` / `mathematicalCharacter` work (Decision 55): tags replace those lists (their extra words join the suggestions, a draft with them reads them as tags, tags may be 80 characters to qualify one); its expressions, its `Characterisation` block on card and page, and its editor section (**Role and mathematical character**, now with the tag fields) stay. Also kept from it: map text without em dashes, completed ticks for students only, a lighter dim behind a chosen concept

### Review
Not run — direct session.


## feature-84: terracotta only; course goals filled in bulk; comment mode on personal maps

**Status:** ✅ Implemented <!-- status-line: feature-84 -->
**Planned:** 2026-11-24 — requested: fix the theme on Terracotta and remove the selector; add learning goals to a course goal in bulk, by ticks in the list of all learning goals; rework comments like Lovable or Zotero — a comment button that lets you click concepts to comment on them, in general or on one of their parts, a side panel with all comments to address (resolve or reply there), and small circle indicators on the map
**Implemented:** 2026-11-24

### Implemented
- The accent picker and the forest / creme alternates removed (`lib/usePalette.ts`, their CSS); terracotta always; privacy notice (EN/DE) no longer lists a palette (Decision 48 note)
- `CourseGoalsPanel`: **Add learning goals** turns the list of all learning goals into a picking list — a tick on each one not yet in the course goal, then **Add N learning goals** at once
- Comment mode (Decision 56): `CommentsPanel` beside the map (a bottom sheet on a phone); a click on a concept or relation picks it for a comment; comments on a concept's parts (`node:<id>:<part>`, `COMMENT_FIELDS`); numbered circle marks on the map (`GraphView` `marks`), pinned visible at any zoom; reply / resolve in place; the map's canvas follows its box (ResizeObserver)
- Tests: anchors with parts, open-thread counts; smoke: comment mode (marks, a click picks, a comment on a part, reply, resolve), course goals added in bulk

### Review
Not run — direct session.


## feature-83: personal maps Phase 4 — sharing with the course by link

**Status:** ✅ Implemented <!-- status-line: feature-83 -->
**Planned:** 2026-11-22 — requested: start Phase 4
**Implemented:** 2026-11-22

### Implemented
- `server/maps.ts`: the owner makes (`POST /api/maps/<id>/link` — a new one revokes the old) or turns off (`DELETE`) the share link; the owner's view carries it; `POST /api/shared { token }` opens the map for anyone — content, pages and course goals, no members, comments or history
- The token after `#` (`?mode=map#share=<token>`, `lib/pageLinks.ts` `shareKey`): never in a request address, so never in request logs; every link inside the map keeps it; the skip link no longer changes the address
- The map panel's **Share with a link** (owner): make, copy, make a new one, turn off — with confirmations; the map bar says **Shared map** and what a link viewer can do
- Students tick completed learning goals there too (in their browser, per map)
- Then (asked the same day): every map has a link from its creation — `migrations/0003_share_links.sql` gives existing maps one, the seed makes one; editors see and copy it; only the owner replaces it or turns it off
- Tests: the link's whole life against the real schema (made, opened signed out, content only, replaced, turned off, cross-site refused); smoke: the owner makes it; a signed-out phone opens it, moves to the pages, ticks a goal; the token never reaches a request address

### Review
Not run — direct session.


## feature-82: personal maps Phase 2, part 2 — editing a map's own content; course goals

**Status:** ✅ Implemented <!-- status-line: feature-82 -->
**Planned:** 2026-11-22 — requested: conclude Phase 2 part 2; course goals — a tab in both the map and its pages listing the map's learning goals; editors add several course-level goals, each a name and a set of topic-level (learning) goals; picking one goes to it on the map or its page; later, students mark goals completed, in their browser
**Implemented:** 2026-11-22

### Implemented
- The proposal editor in a map mode (`DraftEditor` `mapSave`, `ConceptMapView` `mapEditing`): **Add a concept to this map**; **Edit** and **Delete from the map** on the map's own concepts; **Save to the map** instead of a pull request (no evidence, author, pictures or files); only the map's own relations can be removed; drafts kept per map (`useDrafts` scoped by `MapScope`)
- `src/maps/api.ts`: `proposalChanges` (a draft → a save, saying what a map can't hold yet), `deleteConceptChanges`; a concept leaving the map leaves its course goals
- Pages: **Edit this page** on the map's own concepts; the page editor reads the map's pages; **Review and save** opens the draft in the map's editor. A page-only edit now counts as a change (also on the atlas)
- Course goals: `CourseGoal` in `src/maps/map.ts`, items of kind `goal`, `migrations/0002_course_goals.sql`; `CourseGoalsPanel` from the map bar's **Course goals (n)**, in both views: make, rename, move up/down, delete, add and take out learning goals; every learning goal on the map, with its course goals; picking one centres it on the map or opens its page
- Tests: items, mapProblems, proposalChanges, deletion; the API saving own concepts, pages, relations and course goals; migration 0002 keeps rows; smoke: course goals on the map and its pages, a concept added by the editor, a page written and saved

### By hand
- `npx wrangler d1 migrations apply physics-atlas-maps --remote` (applies 0002, and 0003 from feature-83) after deploying

### Also done (2026-11-22)
- Students mark the learning goals they've completed: a "Completed" tick in the course goals panel and on a learning goal's card, counts per course goal, ✓ on the map; per map, in the browser only (`completedKey`, the `useProgress` store); privacy notice (EN/DE) reworded. Link viewers get it with Phase 4's share link

### Review
Not run — direct session.


## feature-81: personal maps Phase 3 — comment threads; "Leave shared map"

**Status:** ✅ Implemented <!-- status-line: feature-81 -->
**Planned:** 2026-11-22 — requested: the member panel's "Leave" button reads as "Leave shared map", and its confirmation says you leave the group and need a new invitation to rejoin; then start Phase 3
**Implemented:** 2026-11-22

### Implemented
- `server/maps.ts`: `/api/maps/<id>/comments` — list, start a thread about the map, a concept, a relation or a page depth (only what the map has), reply (reopens a resolved thread), resolve / reopen, delete (author, or the owner; a thread others replied to stays for its author); not for viewers
- `src/maps/comments.ts` (anchors, threads, "new since"), `src/maps/useComments.ts` (loads, checks every 30 s while visible, last visit in browser storage)
- `CommentsPanel`: the map bar's **Comments (n open, m new)**; start a thread, reply, resolve, reopen, delete, filter (open / resolved / all, only about the chosen concept), "Show on the map"; new comments marked **New** and announced in a live region
- `MapPanel`: **Leave shared map**, with a confirmation that says rejoining takes a new invitation; the roles note
- Privacy notice (EN/DE): the last-read time in browser storage; viewers don't see comments
- `scripts/seed-map.mjs`: says when GitHub's hourly limit, not a missing account, stops it; `GITHUB_TOKEN`; writes the SQL file itself, only on success
- Tests: the comments API against the real schema; anchors and threads; smoke: a thread, a new one, a reply and resolve, all by keyboard

### Review
Not run — direct session.


## feature-80: personal maps Phase 2, part 1 — saved maps, members, atlas concepts; the first course map

**Status:** ✅ Implemented <!-- status-line: feature-80 -->
**Planned:** 2026-11-21 — requested: start Phase 2; remove the sample map; a map for walterpfeiffer1 with sophelsa, mhardtke, onedandelion (and gdaudt) as collaborators, holding the subgraph from Newtonian (Classical) Mechanics (not its relation to Newtonian gravity) to Four-velocity (by its relation to Velocity only)
**Implemented:** 2026-11-21

### Implemented
- `server/maps.ts`: `/api/maps` — list, create (those marked "maps"), read (members only), save (per-item revision check: someone else's newer save of the same item is a 409 with the map as it now is; saves of different items both stay; the whole save is checked with `mapProblems`; history in `map_revisions`), members by GitHub username (owner), leave; pilot limits; `/api/me` says `maps`
- `src/maps/items.ts` (rows ↔ map, applying a save), `src/maps/api.ts`; the sample map and `fixtures.ts` removed
- `?mode=maps` (**My maps**, header link when signed in); a saved map loads from the server; the map bar's **Edit map and members** panel: rename, add an atlas concept by search, remove one (with the map's own relations to it), members
- `scripts/seed-map.mjs` + `scripts/maps-seed/newtonian-mechanics.json`: the course map's 22 atlas concepts, owner walterpfeiffer1, four editors — SQL to run by hand with Wrangler; running it again changes nothing
- Tests: the API against the real schema (Node's SQLite as D1), items, the seed; smoke: a saved map served by a stand-in backend, its panel, My maps

### Not yet (Phase 2, part 2)
- The proposal editor saving a map's own concepts and relations; a page edited on its page

### Review
Not run — direct session.

## feature-79: privacy notice live (EN/DE), font from the site; personal maps Phase 1

**Status:** ✅ Implemented <!-- status-line: feature-79 -->
**Planned:** 2026-11-21 — requested: serve the font from the site (`@fontsource/sora`); a German version of the notice; no Impressum or written arrangement for now; test the database; Phase 1 of personal maps
**Implemented:** 2026-11-21

### Implemented
- `?mode=privacy` (`PrivacyView`, `content/privacy/en.md`, `de.md`): header link, links beside "Sign in with GitHub"; `lang` marked, focus to the title on switching language
- Sora from `@fontsource/sora` (`src/main.tsx`); Google Fonts links removed from `index.html`
- The D1 database checked: EU jurisdiction, migration applied, tables present
- Personal maps Phase 1: `src/maps/` (format, `resolveMap`, `mapProblems`, the sample course map); `?mode=map&map=<id>` and `&view=pages`; the map bar; **From the atlas** marks; links and page text scoped to the map (`lib/mapScope.ts`, `PageSourceContext`)
- Smoke: privacy EN/DE, no third party contacted, the sample map and its pages; fun mode's fluff count from the content; the tab brought to front before clicks (a background tab draws no frames)
- Decision 51 updated; the plan's Phases 0–1

### Review
Not run — direct session.

## feature-78: personal maps, Phase 0 — database decision, privacy, schema

**Status:** ✅ Implemented <!-- status-line: feature-78 -->
**Planned:** 2026-11-20 — requested: personal maps (one educator's course map first, built with Sophie and mhardtke; shared by link; comments; pages with full accessibility; later a premium feature); keep only the GitHub account about a person; a privacy notice; start the plan's first step
**Plan:** `.claude/plans/epic-personal-maps.md`

### Implemented
- Decision 50 accepted (Cloudflare D1, personal maps only); Decision 51 (privacy)
- `migrations/0001_personal_maps.sql`: users (GitHub id and username only), maps, members and roles, share links, items, history, comments; "former member" on account deletion
- `server`: `MAPS_DB` binding (optional), `"maps": true` in `experts.json`, `/api/me` `canMakeMaps`
- Tests: `/api/me`; the schema against SQLite (`scripts/maps-schema.test.mjs`)
- `docs/PERSONAL-MAPS-SETUP.md`; `docs/PRIVACY-NOTICE.md` (draft)

### Still open
- Create and bind the database; apply the migration; mark the educator
- The notice's "Before publishing" list — the font from the site instead of Google Fonts first

### Review
Not run — direct session.

## feature-77: the proposal form — required first, pages on the page, no claim

**Status:** ✅ Implemented <!-- status-line: feature-77 -->
**Planned:** 2026-11-18 — requested: separate "assumes" and "pictures"; remove the page editor from the card (every card gets a default base page) and move page editing to the page view; colour the editor's titles in the secondary colour; optional sections at the bottom, required first; remove the claim; "Evidence" → "Source/Evidence"
**Implemented:** 2026-11-18

### Implemented
- `DraftEditor`: required (the concept, its kind's required fields, connections) then optional sections, each marked; assumes and pictures separate; `EquationFields`/`ResourceFields` split by `part`; `PageNote` in place of the page fields; claim section removed; Source/Evidence
- `pages/PageEditor.tsx`, `ConceptPage` **Edit this page**, `PageView`; `App` wiring both ways (`editOnArrival`, `startEditing`)
- `draft.ts`: no `claim` (dropped when an old draft is read); "Source N" messages
- `App.css`: editor field titles in `--terra-ink`, the page editor's frame
- `GraphView`: the zoom level of detail no longer runs on a map that was rebuilt (a page error when arriving with the editor open)
- Tests: the retired claim; smoke: page editing → review in the Community view, no claim section
- Decision 49

### Review
Not run — direct session.

## feature-76: the map as front page; "Show path to this" removed; terracotta accents

**Status:** ✅ Implemented <!-- status-line: feature-76 -->
**Planned:** 2026-11-17 — requested: remove the home page, the concept map is the default; remove "Show path to this" from every card; add terracotta accents inspired by morphorganizer.lovable.app, keeping blue as the main colour
**Implemented:** 2026-11-17

### Implemented
- `App.tsx`: no `home` mode; the map at `/`; `Home.tsx`, `Galaxy.tsx`, the search's hero variant and their styles removed
- `ConceptMapView`: the card's path button and its styles removed (`?goal=` still works)
- `App.css`: `--terra`, `--terra-ink`, `--terra-soft` (both themes); the accents section at the end
- Smoke test: the front page is the map, no path button, old addresses land on the map; the goal path via `?goal=`
- Decision 48; ACCESSIBILITY.md tokens

### Review
Not run — direct session.

## feature-75: a second, evenly spaced arrangement; legible names; sharp glyphs

**Status:** ✅ Implemented <!-- status-line: feature-75 -->
**Planned:** 2026-11-17 — requested: an alternate graph view beside the current one, switchable for comparison, without gravity, evenly spaced, fewer crossings and no concepts on lines; small concepts' relation names too small; glyphs fuzzy or disappearing
**Implemented:** 2026-11-17

### Implemented
- `src/graph/evenLayout.ts`: stress majorization, `clearLines`, `evenScore`, search; shipped as `even` in `conceptLayout.json` (`build-layout.mjs`)
- `GraphView` `arrangement` prop, glide between arrangements; **Clustered / Even** in the control bar (`ConceptMapView`, `useArrangement`)
- Clustered: `clearLines` as its last step (concepts on lines 17 → 5 after the larger names)
- `EDGE_LABEL_MIN` 14; `sharpRendering` (Cytoscape texture caches off); glyph images 512 px; zoomed-past glyph 22%
- Tests: `evenLayout.test.ts`; smoke: switching arrangements
- Decision 47

### Review
Not run — direct session.

## feature-74: Model, goals rated per concept, resources described, plain words, path fix

**Status:** ✅ Implemented <!-- status-line: feature-74 -->
**Planned:** 2026-11-14 — requested: replace Model/Behavior with Model; importance and generality for learning goals on their relation; accessibility box, "other" kind and free-text times for resources; delete the sample resources and the questions for the author; plain words on equations, representations and variables; fix "Show path to this"
**Implemented:** 2026-11-14

### Implemented
- `conceptVocabulary.json`: Model (`plain` + extended definition, examples); `mediaTypes` + other; Legend and editor show the learner-friendly definition first
- `GraphEdge.importance/generality` on a learning goal's relation: validator, `proposalProblems`, editor ("For this goal"), card's Learning goals (`learningGoalsOf`), relation card
- `conceptPathFor`: `is a learning goal of` read backwards; resources by any relation; validator cycle check and goal warning
- `ResourceAttrs`: `estimatedTime`, `readingTime`, `listeningTime`, `accessibility` (`ResourceInfo.tsx`); `estimatedMinutes` migrated
- `plain` on equations, representations, formulas, variables (`EquationView`, editor `PlainWords`)
- Removed: four sample resources + e17, e32–e34; `review` on 5 concepts and 7 relations, its type, card boxes and styles
- Tests: path via goal-of, resources by any relation, goal list order, plain words round-trip, goal relation numbers, resource times; smoke: "Show path to this" on a goal-of goal
- Decision 46

### Review
Not run — direct session.

## feature-73: GitHub's review state instead of votes; leftovers removed

**Status:** ✅ Implemented <!-- status-line: feature-73 -->
**Planned:** 2026-11-14 — requested (after a graphify pass over the backend): remove the `ALLOWED_PROPOSERS` setting and the "one proposal file" download; show the pull request's GitHub review state in place of the votes and *contested*
**Implemented:** 2026-11-14

### Implemented
- `server/github.ts` `reviewOf`, `server/api.ts`: each open proposal carries `review` and `state` (`changes` when a reviewer asks for changes); a submission can't set either
- `types.ts`: `GitHubReview` in place of `VoteTally` / `dispute`; `ProposalState` `open` | `changes`; `reviewText`, `badgeText`
- `ProposalCard.tsx` **Review on GitHub**; legend and map styles `changes`; sample proposals with sample review numbers
- `ALLOWED_PROPOSERS` removed (`server/config.ts`, docs); `proposalFile` and its download removed
- Tests: the review read from GitHub (latest verdict per reviewer, comments), the badge, a submission can't forge a review; smoke test updated
- Decision 45

### Review
Not run — direct session.

## feature-72: Educational resources in the editor

**Status:** ✅ Implemented <!-- status-line: feature-72 -->
**Planned:** 2026-11-10 — requested: "Educational Resource" as a node category
**Implemented:** 2026-11-10

### Implemented
- `draft.ts`: `resource` proposable (`PROPOSABLE_TYPES`), `link` / `mediaType` / `minutes` on a draft, checks, an edit keeps the rating; `proposals.ts` checks a proposed resource and lists its changes
- `DraftEditor.tsx`: `ResourceFields` (link, kind, minutes; "helps understand" pointer); no Field of physics for a resource
- `types.ts` / validator: `description` allowed on a resource; `rating`, `reviewCount` optional
- Tests: proposing one, its problems, editing one keeps its rating; browser: the kind offered, its fields, the export, axe
- Decision 44

### Review
Not run — direct session.

## feature-72: Curators may publish directly

**Status:** ✅ Implemented <!-- status-line: feature-72 -->
**Planned:** 2026-11-04 — requested: let some allowed users bypass the pull request and commit changes directly for now, since review slows down building the graph. Option A chosen: the pull request is opened and merged at once, so it can still be reverted.
**Implemented:** 2026-11-04

### Implemented
- `community/experts.json` `publish` flag (`Expert.publish`); `DIRECT_PUBLISH=off` Worker setting (`Config.directPublish`)
- `server/api.ts`: `/api/me` `canPublish`; `POST /api/proposals` `publish` (403 unless allowed, 409 when it depends on open proposals), merge after opening, `published` in the reply; `GitHub.mergePullRequest` (merge commit; a refusal leaves the pull request open); the description says it was published directly
- `DraftEditor.tsx`: **Publish now** beside **Submit as a pull request** for those allowed, with what it does and why it's unavailable with dependencies; `ConceptMapView.tsx` status and account panel say published / merged
- Tests: `canPublish` (flag, switched off, not flagged), merged at once, refused to others and when switched off (nothing written), refused with dependencies, left open when GitHub won't merge
- Docs: Decision 43, `community/README.md`, `docs/COMMUNITY-BACKEND-SETUP.md`

### Review
Not run — direct session.

## feature-71: Equation symbols in the editor; page maths checked before proposing

**Status:** ✅ Implemented <!-- status-line: feature-71 -->
**Planned:** 2026-11-03 — requested: the build failing on the Lagrangian Formulation page (and a revert not helping) fixed, the editor checking page maths, and variables offered from the equation (add them, suggestions while typing, a check)
**Implemented:** 2026-11-03

### Implemented
- `content/pages/lagrangian_formulation_fluid_8wkv/depth-1.md`: display maths between `$$` (it came with PR #35; the reverts were of #36 and #37)
- `lib/pageMaths.ts` (the maths check, with the fix for display-only LaTeX), used by `scripts/check-pages.mjs` and the editor
- `lib/equationSymbols.ts`: symbols with indices, accents, fonts; powers, operators, the exponential's e and π left out; `symbolKey` (one spelling, arguments dropped)
- `DraftEditor.tsx` `VariableRows`: the symbols still to describe, **Add these as variables**, suggestions per symbol field, "Not in the equation above"
- Tests: symbols on real equations (EFE, conservation, decay, Vlasov, accents, fonts), keys, the page maths hint; browser: an edit of the Decay equation, a page depth with `$ \begin{equation} … $`, axe on the editor
- Decision 42

### Review
Not run — direct session.

## feature-70: Crossings first in the layout

**Status:** ✅ Implemented <!-- status-line: feature-70 -->
**Planned:** 2026-10-27 — requested: the highest priority on not crossing relations, above the current layout goals; say if that's an issue
**Implemented:** 2026-10-27

### Implemented
- `layoutOptimize.ts`: `LayoutScore.crossings` ranked first (`better`, the swap pass); `untangle` moves concepts off crossings without new overlaps or lines through circles
- `conceptLayout.ts`: the search untangles its 4 best arrangements and ships the best
- Shipped layout: crossings 6 → 3, lines through circles 5 → 4, covered names 5 → 3, stretched 14 → 17
- Tests: crossings outrank everything; untangling a square with its diagonals
- Decision 41

### Review
Not run — direct session.

## feature-69: Editor order, relation assumptions, "Other…" relation types, pictures; no motion

**Status:** ✅ Implemented <!-- status-line: feature-69 -->
**Planned:** 2026-10-27 — requested: the form with the concept's own fields first and its connections after; "under the assumption of" on a relation restored (apart from the concept's assumptions); an "Other" relation type that ships with the request; pictures when creating or editing a concept; LaTeX shown as plain text on the Vector space page; no Reduce motion button, the site still by default — then: keep the button and gliding by default if accessibility needs it (it does, at AAA), and remove the stars from the background
**Implemented:** 2026-10-27

### Implemented
- `DraftEditor.tsx`: sections reordered; `AssumptionRows` shared by the concept and each relation (**Under the assumption of…**); **Other…** with the new phrase and its category; **Pictures** (`FigureFields`, `lib/prepareImage.ts`); the export downloads pictures and the vocabulary change
- Data: `GraphEdge.assumes`, `GraphNode.figures` (`Figure`), `Proposal.relationTypes`; `community/relationTypes.ts` (phrase checks, `withRelationTypes` inserting two lines), `community/figures.ts` (rules, byte sniffing, upload checks), `community/pictureStore.ts` (IndexedDB), `data/media.ts`
- Backend: pictures as git blobs, the vocabulary file for new types, dropped pictures deleted; `submitProposal` sends `uploads`
- Shown: `Figures.tsx` on the card and page; a relation's assumptions on its card, its page and the concept page
- Validator: relation `assumes`, `figures` (file, kind, size, alt, credit), unused media
- Motion: the Reduce motion button and gliding by default kept (WCAG 2.3.3, 2.2.2), regular motion the default whatever the OS setting; the background stars (`Starfield.tsx`) removed
- Pages: LaTeX outside maths flagged (`pageText.ts`). The Vector space page itself was right: the live site still served the Typst-era build (the deploy failed)
- Tests: relation types (insertion keeps the file), figures (rules, sniffing, uploads), drafts (relation assumptions, Other…, pictures, edits dropping one, old drafts), the backend (blob upload, refusals, vocabulary in the tree), the page check; browser: editor order, Other…, assumption, a picture kept across a reload, axe on editor, card and page

### Review
Not run — direct session.

## feature-68: Atlas contents nest by closeness along the map

**Status:** ✅ Implemented <!-- status-line: feature-68 -->
**Planned:** 2026-10-27 — requested: nest topics by only some kinds of relation; a tie-break instead of making two equal concepts both chapters; every connected concept below the greatest generality under one of the more general ones, chosen by how closely they're related (e.g. Wave function under Dark Matter, not a chapter)
**Implemented:** 2026-10-27

### Implemented
- `src/graph/contents.ts`: chapters are the generality-10 concepts; every other goes under the closest more general concept (shortest path, nesting kinds 1 step, others `LOOSE_STEP` 2), ties by rank; the tie-break to an equal only when nothing more general is in reach; `ContentsEntry.via`
- `conceptVocabulary.json` `"nests": true` on classification, description, derivation (+ validator, `RelationCategory.nests`)
- Concept pages say why they sit where they do (`Placement` in `ConceptPage.tsx`)
- Tests: chapters at the greatest generality, past an equal neighbour to a farther landmark (with the path), nesting kinds as one step, the tie-break
- Docs: Decision 39 (36 marked replaced), AUTHORING (nesting kinds)

### Review
Not run — direct session.

## feature-67: Feedback as GitHub issues; the map on a phone

**Status:** ✅ Implemented <!-- status-line: feature-67 -->
**Planned:** 2026-10-27 — requested: a feedback page for signed-in GitHub users (email or issues?); a collapsible legend, as it covers the view on small screens; the graph not panning on mobile (the background moved, the graph didn't); a zoom-out limit, and a "Take me back!" button past a threshold
**Implemented:** 2026-10-27

### Implemented
- `src/community/feedback.ts` (kinds, checks, the issue, inert @names), `POST /api/feedback` in `server/api.ts` (signed in, same origin, 5 an hour), `GitHub.openIssue`; `submitFeedback` in `community/api.ts`
- `components/FeedbackView.tsx` (`?mode=feedback`): signed out → sign in; problems summary; thank-you with the issue; "say which page it's about"; a **Feedback** link in the header and on the home page
- `Legend.tsx` folds to a **Legend** button, folded at first on a phone, remembered; later (2026-10-29) the Community account panel too (`lib/useFold.ts`, shared)
- `GraphView.tsx`: a drag from a concept pans; `minZoom` at half the whole-map view; **Take me back!**; the Cytoscape pinch workaround; phone layout (controls above the folded legend)
- Tests: feedback checks and issue, the server route (signed out, cross-site, incomplete, rate, no permission); browser: touch and mouse panning, tap, pinch to the limit, take-back, legend folding (phone, desktop); axe clean on the phone map and the feedback form

### Review
Not run — direct session.

## feature-65: Atlas pages corrections — Markdown + LaTeX at many depths, relation pages, connections, relation categories

**Status:** ✅ Implemented <!-- status-line: feature-65 -->
**Planned:** 2026-10-25 — requested: collapsible concept families when filtering; pages with unnamed depth levels, created when adding content; pages in Typst only, and Typst for equations (2026-10-27: Typst dropped from the request — pages are Markdown + LaTeX, equations stay LaTeX); a page per relation (card information for now); first and second-order connections in "How it connects"; broader relation categories to group the filters, which new types must fit
**Implemented:** 2026-10-25

### Implemented
- `src/lib/pageText.ts` (the page format: headings, lists, display maths, numbered blocks, links; problems by line), `components/pages/PageText.tsx` (one renderer for the page and the editor's preview), `src/data/pageSources.ts` (`content/pages/<id>/depth-<n>.md` loaded per file), `scripts/check-pages.mjs` in `build:content` and the dev watcher; `lib/scrollableMath.ts`; `content/pages/README.md`
- Built first in Typst (commit ce2531d), then replaced: the Typst compiler, preamble, sanitizer, preview and `notation` were removed
- `components/pages/` — `ConceptPage` (depths, connections diagram, relations by category with second-order lists), `RelationPage`, `Sidebar`, `FilterGroups` (folding, mixed state), `ConnectionsDiagram`; `lib/pageLinks.ts` (`PageRef`, relation addresses); `EdgeCard` **Open its page**
- `conceptVocabulary.json` `relationCategories` (+ validator), `types.ts` `RELATION_CATEGORIES`, `relationCategory`; `contents.ts` `connectionsOf`
- Proposals: `Draft.page` / `pageBefore`, `draftPage`, page files and deletions in the export, `Proposal.pages`, checks in `proposals.ts`, `server/proposalPr.ts` writes `content/pages/…`; editor **Page** (problems by depth and line, links checked)
- Tests: the page parser (blocks, numbering, links, problems), categories, connections, drafts with pages; axe clean on pages with depths (both themes, a phone), relation pages, filters, editor

### Review
Not run — direct session.

## feature-60: Atlas pages, step 1 — a page per concept from the data

**Status:** ✅ Implemented <!-- status-line: feature-60 -->
**Planned:** 2026-10-25 — requested: the atlas viewable as pages, like university lecture notes (contents sidebar, a page per concept with more than the card), reachable from the card and the map; alternative sidebar views (local neighbours, filtering by node and relation type); the card stays; static pages to the highest accessibility standard. Plan in five steps (Decision 36); this is step 1.
**Implemented:** 2026-10-25

### Implemented
- `src/graph/contents.ts` — chapters by most general neighbour, book numbering, reading order, Previous / Up / Next, trail; filters; the Neighbours and By-kind views
- `src/components/PageView.tsx` (lazy) — sidebar (three views, name and kind filters, a phone drawer), the page (definition, equation/formulas, assumptions, relations with folded details, type sections, sub-sections), focus and titles per page, skip link past the contents
- `App.tsx` — `page` mode (`?mode=page&concept=`), history, the **Atlas pages** tab, search opens pages there; `Home.tsx` — **Read the atlas as pages**; `ConceptMapView.tsx` — **Open its page** on the card; `lib/pageLinks.ts`
- Tests: contents tree, numbering, order, filters, views; smoke: card → page → Next, Neighbours; axe clean (both themes, phone)

### Review
Not run — direct session.

## feature-59: Assumptions in words, not concepts

**Status:** ✅ Implemented <!-- status-line: feature-59 -->
**Planned:** 2026-10-25 — requested: the concepts created for assumptions ("Large number" and the others that didn't exist before) shouldn't be concepts; an assumption needn't reference one — it's described on the concept — though it can point to one eventually; remove the created concepts
**Implemented:** 2026-10-25

### Implemented
- `types.ts` — `Assumption {label?, description?, concept?}`, `assumes?: Assumption[]`; `concepts.ts` — `assumedConceptIds`, `assumptionItem`, `assumptionsOf` returns items in words; `cardSections.ts` — sections of assumptions
- `ConceptCard.tsx` — each assumption in its words with its detail, a link when it points to a concept; `DraftEditor.tsx` — **Assumes** as rows (name, detail) plus a search to add a linked one; `draft.ts` — `DraftAssumption`, `cleanAssumptions`, old drafts' ids read as linked rows; `proposals.ts` / validator — the new shape
- Content: the eight created concepts removed, their words (and descriptions) back on the concepts that assumed them; three review notes kept or added
- Tests: assumptions in words and linked, draft export/dedupe/problems, old drafts, layout ties only for linked ones

### Review
Not run — direct session.

## feature-58: Big concepts spread out, small ones close; the layout is built once

**Status:** ✅ Implemented <!-- status-line: feature-58 -->
**Planned:** 2026-10-25 — requested: big concepts clustered while small ones sat far out on long lines; the opposite wanted (a minimum distance by generality, small concepts near their general topic); names sized by the smaller end (option 6); the layout computed at build time instead of in every visitor's browser
**Implemented:** 2026-10-25

### Implemented
- `layoutOptimize.ts` — `clearance` (1.5 × the smaller radius between rims) in the contact push, `removeOverlaps` and the score (`countCrowded`); push scaled by size; relation length from the two radii, not the name boxes (`idealLength`); 3× pull to the most general neighbour; stray lines scored (`countStretched`); `swapNodes` scores each trial incrementally (same result, 5× faster); a circle's border no longer counts as a name under it
- `concepts.ts` — `relationFontSize` (the smaller end)
- `conceptLayout.ts` (new) — the layout as a pure function of the graph: node boxes and names from `glyphWidths.json`, components, a data-only key, the seed search, packing (gaps keep the clearance)
- `scripts/build-layout.mjs` (new, in `build:content`) → `src/data/conceptLayout.json` (generated, gitignored), reused while graph and code match; `scripts/measure-glyph-widths.mjs` (new) makes the glyph table
- `GraphView.tsx` — uses the shipped layout (packs only); the browser search is a fallback, the localStorage cache is gone; shared node/name sizing with the build
- `loadConcepts.ts` — a relation to a missing concept is skipped (console warning) instead of stopping the map
- Content: local `main` fast-forwarded to GitHub (14 merged proposal files, incl. the missing Wave function); old-format proposals migrated — importance ÷ 5 on three concepts, four relation conditions → assumptions on each relation's source (in words since feature-59)
- Tests: clearance, hubs with their details, stretched lines, incremental swaps = full re-score, name size by the smaller end, the build-time layout (boxes, key, determinism, no covered names); smoke checks the shipped layout is used and counts from the compiled graph (proposal anchors still among the nearest 3)

### Review
Not run — direct session.

## feature-56: Formalism formulas, every type's glyph, legend disclaimer, guide button in the header

**Status:** ✅ Implemented <!-- status-line: feature-56 -->
**Planned:** 2026-10-25 — requested: glyphs from Sophie's sketch (in white); LaTeX formulas for mathematical formalisms; the guide button between search and tabs; a disclaimer at the foot of the legend
**Implemented:** 2026-10-25

### Implemented
- `typeIcons.ts` — ten glyphs (flag, open book, thought with ≠, question, magnifier, flask, bar chart, step in a cycle, gear, apple) in the existing line style
- `types.ts` — `FormalismAttrs.formulas` (`Formula {equation, name?, variables?}`); validator shape + KaTeX check; `EquationView.tsx` `FormulaView` on the card; editor **Formulas**
- `App.tsx` — the guide's button in the header (state lifted; greeting fixed for React's dev double run); `Legend.tsx` — the disclaimer

### Review
Not run — direct session. build / lint / test (168) clean; smoke passes with no failures.

## feature-55: Relation cards

**Status:** ✅ Implemented <!-- status-line: feature-55 -->
**Planned:** 2026-10-25 — requested: a card for relations like for concepts, with their type, ends and how they connect, e.g. a derivation
**Implemented:** 2026-10-25

### Implemented
- `EdgeCard.tsx` (lazy) — type, sentence, From / To, How they connect, Derivation, open question; proposed relations say so
- `GraphView.tsx` — clicking a line selects it (`onSelectEdge`), the relation and its ends stand out; `ConceptMapView.tsx` — the card, focus in/out, Escape, **Details** in a concept's relation list
- `GraphEdge.description` / `derivation` (Markdown + LaTeX); editor fields per relation with previews; validator checks them

### Review
Not run — direct session.

## feature-54: Assumptions as concepts (`assumes`)

**Status:** ✅ Implemented <!-- status-line: feature-54 -->
**Planned:** 2026-10-25 — requested: *assumes* as a node attribute holding several concepts, not drawn as a connection; existing data remade; in the editor (scope confirmed: each relation's source assumes; card + highlight)
**Implemented:** 2026-10-25

### Implemented
- `types.ts` — `assumes?: string[]`, relation `conditions` removed; `concepts.ts` — `assumedBy` in the index, `assumptionsOf`, `neighborsOf` includes them; `cardSections.ts` — sections from assumptions
- `GraphView.tsx` — layout ties (invisible), `sel-assumed` dotted outline, no lonely bubble for a held concept; `DraftEditor.tsx` — **Assumes** field; `draft.ts` / `proposals.ts` — export and checks
- Data: four new concepts from the relation conditions (e13, e58, e63, e66), each with a review note; `assumes` / `assumes a` relation types removed; validator refuses relation `conditions`
- Tests: assumptions in the index and drafts, formulas, relation description/derivation; smoke counts 68 concepts

### Review
Not run — direct session.

## feature-53: Room for every relation name

**Status:** ✅ Implemented <!-- status-line: feature-53 -->
**Planned:** 2026-10-24 — requested: a permanent fix for relation names covered by concepts (proposal: names in the layout, scored, a safety net, a smaller growth cap)
**Implemented:** 2026-10-24

### Implemented
- `layoutOptimize.ts` — `SegmentLabel` (length, thickness, arrowhead); `labelRoom`, `labelCovers` (rotated name box vs circles and concept names); the force layout's link length and push; covered names in `scoreLayout` (×2); `stretchForLabels` after the search and in `placeNew`
- `GraphView.tsx` — names measured in their font (`relationLabel`), passed to the layout and to proposal/fluff/draft placement; the layout cache key includes name lengths (v9); `label-covered` hides a still-covered name until highlighted
- `concepts.ts` — `edgeLabelSize`: growth capped at 2.5× (±10% by importance)
- Tests: name geometry, the link push, the stretch pass; smoke: no shown name under a circle at full zoom
- Measured: covered names 30 → 0; mean relation length 538 → 700; overview zoom 0.125 → 0.111 (Decision 32)

### Review
Not run — direct session. build / lint / test (168) clean; smoke passes with no failures.

## feature-52: Relation picker, LaTeX equations, several representations

**Status:** ✅ Implemented <!-- status-line: feature-52 -->
**Planned:** 2026-10-24 — requested: in the relation dropdown, the concept names greyed and the relation bold; several representations per equation, each with variable names; equations shown in LaTeX like the editor
**Implemented:** 2026-10-24

### Implemented
- `RelationPicker.tsx` — WAI-ARIA select-only combobox; each choice its sentence, relation bold, concepts in `--muted` (≥ 8.7:1)
- `types.ts` — `EquationRepresentation {name, equation?, variables?}`; validator checks the shape and warns when KaTeX can't typeset a formula or symbol
- `draft.ts` — drafts carry the main form's variables and the representations (version 3); `DraftEditor.tsx` — variable rows and representation blocks with typeset previews
- `EquationView.tsx` (lazy, KaTeX) — the card typesets the formula, the symbols and each representation
- Data: the six equations and their symbols transcribed from Unicode text into LaTeX; Einstein's three representation names became objects; the Vlasov edit fixture likewise
- Tests: representations and variables in drafts (export, problems, edit round trip); smoke: the card is typeset

### Review
Not run — direct session. build / lint / test (164) clean; smoke passes with no failures.

## feature-51: The view stays, importance 1–10, relation names, the map guide

**Status:** ✅ Implemented <!-- status-line: feature-51 -->
**Planned:** 2026-10-24 — requested: keep the view when clicking off a node or closing the editor; importance 1–10 with the same proportions; relation names sized with their line; the map guide hidden after 3 s behind a button
**Implemented:** 2026-10-24

### Implemented
- `GraphView.tsx` — clearing `fitIds` no longer fits the whole map; relation names take `data(fontSize)` (11 px × the line's generality factor × 0.8–1.2 by importance), highlighted sizes and the wrap width scale with it
- `concepts.ts` — `IMPORTANCE_MAX` 10, overview at 8, 1.6 points per doubling (every concept at the same depth); content and fixtures ÷ 5; drafts from before migrated (`parseDraft`)
- `ConceptMapView.tsx` — the guide shows 3 s, then a "How to read this map" button at the top middle (`aria-expanded`)
- Tests: the new depth curve matches the old one at every value; draft migration; smoke: deselect keeps the view, the guide steps aside

### Review
Not run — direct session.

## feature-50: Fluff — a node type for fun mode

**Status:** ✅ Implemented <!-- status-line: feature-50 -->
**Planned:** 2026-10-23 — requested: a fluff/funny category for nodes, disabled by default (scope confirmed: a new type in its own legend group, plus one sample)
**Implemented:** 2026-10-23

### Implemented
- `conceptVocabulary.json` — type `fluff` with a definition; `typeColors.ts` — `#919221` (validated against all 16 colours) and a **Fun** group; `typeIcons.ts` — smiley glyph; `cardSections.ts` — "Pokes fun at"
- `concepts.ts` — `splitFluff()`; GraphView draws fluff as its own layer (placed with `placeNew`, outside the layout cache); fluff proposals hidden while fun mode is off
- Search, concept list, editor types and legend leave fluff out unless fun mode is on; the card leaves out epistemic status and "Show path to this"
- Validator: no fluff in `strict prerequisite for` (tested); the epistemic-status advisory skips fluff
- Sample: `sample_schrodingers_cat` + `e71`

### Review
Not run — direct session. build / lint / test (160) clean; smoke passes with no failures.

## feature-49: Fun mode — speech bubbles on lonely concepts

**Status:** ✅ Implemented <!-- status-line: feature-49 -->
**Planned:** 2026-10-23 — requested: an alternate fun view, off by default, with speech bubbles on nodes without connections
**Implemented:** 2026-10-23

### Implemented
- `App.tsx` — fun-mode state (off on every visit); `ConceptMapView.tsx` — the **Fun mode** control, a status message, the shown graph with or without fluff
- `GraphView.tsx` — lonely concepts (no shown relation) get an HTML speech-bubble button that follows the concept, shows with its importance, hides under side panels and on overlap (more important wins); clicking selects the concept
- `concepts.ts` — `lonelyLine()` (3 lines, stable per concept); `App.css` — the bubble and its tail
- Unit tests for `splitFluff` / `lonelyLine`; smoke: off by default, 5 bubbles + 1 fluff when on, nothing moves, a bubble opens its concept, off again clears it
- Docs: Decision 30, AUTHORING (fluff + fun mode), ACCESSIBILITY

### Review
Not run — direct session.

## feature-48: One hue family per type group

**Status:** ✅ Implemented <!-- status-line: feature-48 -->
**Planned:** 2026-10-22 — requested: each legend group (Learning, Research, Knowledge) in its own colour scheme, types still distinguishable
**Implemented:** 2026-10-22

### Implemented
- `src/graph/typeColors.ts` — 16 new colours generated in OKLCH: Knowledge green → teal → blue, Research violet → pink, Learning red → amber; lightness alternates within a family
- `src/graph/typeColors.test.ts` — every colour ≥ 3:1 on both surfaces, all distinct, every type in one group
- Docs: Decision 29 (measurements), ACCESSIBILITY known gaps (CVD)

### Review
Not run — direct session. build / lint / test (153) clean; smoke passes with no failures; checked by screenshot in both themes.

## feature-47: Tighter layout (spacing 0.84)

**Status:** ✅ Implemented <!-- status-line: feature-47 -->
**Planned:** 2026-10-22 — requested: distance between nodes reduced by around 30%; then +20%, as relation names were hidden under circles
**Implemented:** 2026-10-22

### Implemented
- `src/graph/layoutOptimize.ts` — `SPACING = 0.84` (0.7, then +20%) on every ideal distance (attraction, repulsion, contact push); `removeOverlaps` still keeps names apart
- `src/components/GraphView.tsx` — cluster gaps × `SPACING`; layout cache v8 (smoke and testing guide updated)
- Measured: mean relation length 633 → 540 model px (−15%), overview zoom 0.106 → 0.125; relation names under a circle 2 → 4 (0.7 had 14) (Decision 28)

### Review
Not run — direct session.

## feature-46: Lines stay visible zoomed out

**Status:** ✅ Implemented <!-- status-line: feature-46 -->
**Planned:** 2026-10-22 — requested: connections follow the nodes' attributes to some extent, e.g. the highest attribute of the two nodes
**Implemented:** 2026-10-22

### Implemented
- `src/graph/concepts.ts` — `edgeWeight()`: the larger generality of the two ends sets the narrowest on-screen width (1–4 px), the larger importance the opacity
- `src/components/GraphView.tsx` — widths recomputed with the zoom (`data(width)`, `data(widthEmph)`), opacity by `mapData(strength)`; highlighted lines full opacity
- Unit test for `edgeWeight()`; smoke checks every overview line is ≥ 1 px on screen and lines are weighted (Decision 27)

### Review
Not run — direct session.

## feature-45: Retire the topic layer

**Status:** ✅ Implemented <!-- status-line: feature-45 -->
**Planned:** 2026-10-22 — requested: remove the learning goals tab and all of its contents (scope confirmed: the whole topic layer)
**Implemented:** 2026-10-22

### Implemented
- Removed: GoalView, MapView, TopicPage, SkillsPanel, SubgoalChecklist, PrintSheet, TopicPrintSheet, ContentList, `categoryColors.ts`, `loadGraph.ts`, `topics.json`, `generated-units.json`, `content/goals/`, `compile-content.mjs`, `validate-topics.mjs`, `cytoscape-dagre`; GraphView's topic variant (dagre, compound subtopics, hover zoom); ~1,000 lines of dead CSS
- `src/graph/dag.ts` keeps only `dfsClosure` / `kahnOrder` (the concept learning path)
- `src/App.tsx` — modes home / concepts / community; retired addresses land on the concept map. `Home.tsx` — concept search, "start from a landmark" chips (importance-50 concepts)
- Smoke: the topic sections replaced by home search / landmark / old-address checks; the two feature-20 failures are gone with them
- Docs: Decision 26, README, AUTHORING (concepts only), CLAUDE.md, ACCESSIBILITY, testing guide

### Review
Not run — direct session.

## feature-36: Community review, Phase 3 — sign in with GitHub, submit as a pull request

**Status:** ✅ Implemented <!-- status-line: feature-36 -->
**Planned:** 2026-10-15 — [.claude/plans/epic-community-review.md](.claude/plans/epic-community-review.md) (Phase 3, Decision 25)
**Implemented:** 2026-10-21

### Implemented
- `server/` — `api.ts` (routes: me, sign-in, callback, sign-out, list, submit), `github.ts` (App token, sign-in exchange, branch/tree/commit/PR/labels), `session.ts` (signed cookie), `crypto.ts` (HMAC, RS256, PKCS#1→PKCS#8), `proposalPr.ts` (proposal ↔ PR description, files from the proposal, invite list), `config.ts`
- `worker/index.ts` + `wrangler.jsonc` (a Cloudflare Worker: static assets + the backend, `keep_vars`, logs on); `tsconfig.server.json`
- `src/community/api.ts` — `fetchMe`, sign-in link, `submitProposal`, `GitHubStore`; the Community view uses GitHub when connected, samples otherwise, refreshing every 45 s
- `ConceptMapView.tsx` — account panel (sample notice / sign in / signed in / not invited / submitted #N); `DraftEditor.tsx` — "Submit as a pull request" (held back while a dependency is unsubmitted); `ProposalCard.tsx` — handle and pull-request link; `afterSubmission()` keeps other drafts' relations pointing at the submitted concept
- `community/experts.json` + README; `.github/workflows/checks.yml` replaces the GitHub Pages deploy; `docs/COMMUNITY-BACKEND-SETUP.md`
- Tests: 150 (17 backend tests against a simulated GitHub); smoke: the flow against a simulated backend

### Review
Not run — direct session. validate / build / lint / test clean; smoke passes (only the 2 pre-existing feature-20 failures). Live checks (a PR in physics-atlas, a second browser, CI on the PR) wait for the Worker settings; `wrangler deploy --dry-run` bundles and accepts the Worker.

<!-- impl-marker: feature-36 -->

## feature-44: Community tab

**Status:** ✅ Implemented <!-- status-line: feature-44 -->
**Planned:** 2026-10-17 — requested so the community view can be used before sign-in
**Implemented:** 2026-10-17

### Implemented
- `src/App.tsx` — a `community` view (`?mode=community`, title "Community review") with its own header tab between Concept map and Learning goal; `?mode=concepts&community=1` opens it too; the two tabs share one map, so switching keeps zoom and position
- `src/components/Home.tsx` — "Propose concepts and review" next to "Explore the concept map"
- Smoke: the tab, back to the plain map (no proposals), the home button, the old address
- Docs: testing guide, AUTHORING, CLAUDE.md, fixtures README

### Review
Not run — direct session. build / lint / test clean; smoke passes (only the 2 pre-existing feature-20 failures).

<!-- impl-marker: feature-44 -->

## feature-43: Depth by zoom

**Status:** ✅ Implemented <!-- status-line: feature-43 -->
**Planned:** 2026-10-17 — requested after Phase 2b testing (Decision 24)
**Implemented:** 2026-10-17

### Implemented
- `src/graph/concepts.ts` — `nodeRadius()` geometric 7 … 270; `revealZoom()` 2^((40 − importance) / 8), 50 always; `labelSize(importance, radius)` with names inside circles from radius 50 (`INSIDE_LABEL_RADIUS`)
- `src/graph/layoutOptimize.ts` — `forceLayout()` repulsion: one typical spacing for every pair, plus a contact push using each pair's own sizes
- `GraphView.tsx` — `label-inside` style (name on a plate, glyph above), per-node label widths, `zoom-past` fade for circles wider than the view; layout cache v6
- Editor hints for Generality / Importance describe the new behaviour; `docs/AUTHORING.md` tables
- Tests: 132 (radius, label size, every importance its own depth)

### Review
Not run — direct session. validate / build / lint / test clean; smoke unchanged (only the 2 pre-existing feature-20 failures; proposal anchor ranks 2, 1, 1; 0 confirmed moved). Checked in Chrome: overview names, the zoom sequence into Dark Matter, the fade.

<!-- impl-marker: feature-43 -->

## feature-42: Community review, Phase 2b — several drafts, dependencies, edits

**Status:** ✅ Implemented <!-- status-line: feature-42 -->
**Planned:** 2026-10-16 — [.claude/plans/epic-community-review.md](.claude/plans/epic-community-review.md) (Phase 2b, Decision 23)
**Implemented:** 2026-10-16

### Implemented
- `src/community/types.ts` — `Proposal.edits`, `removals`, `dependsOn`, computed `dropped`
- `src/community/proposals.ts` — validation of edits, removals and dependencies (a relation into another proposal's concept needs `dependsOn`); `resolveDependencies()` (drops relations into proposals that are no longer open, leaves out an emptied proposal, repeats until stable); `nodeChanges()`, `proposalsAbout()`; overlay marks for edits and removals; "✎ Edit proposed" badge
- `src/community/draft.ts` — version 2: several drafts, `editOf`, `removals`; relations into other drafts (`@draft:<suffix>`) and other proposals; `draftDependencies()`, `draftShape()` per draft, `newEditDraft()` (keeps fields the form doesn't show, in the file's key order), `withoutDraft()`; Phase 2 drafts migrate
- `src/community/useDraft.ts` — `useDrafts()`: list + open draft
- `GraphView.tsx` — a ghost per draft (dragging one makes it the open draft), edit previews on the confirmed concept, removal marks, other people's edits and removals marked
- `DraftEditor.tsx` — draft switcher, edit mode ("Its relations now" with "Propose removing"), dependency notes, files to delete; `ProposalCard.tsx` — "What it would change", "Depends on", dropped relations
- `ConceptMapView.tsx` — "✎ Propose an edit" on cards, edit proposals open from "Open proposals about this concept"
- Fixtures: `sample-jeans-mass` (depends on `sample-jeans-scale`), `sample-edit-vlasov` (an edit)
- Tests: 132, incl. the validator accepting an exported edit; smoke: dependent sample, edit marks, two drafts + discard, edit form

### Review
Not run — direct session. validate / build / lint / test clean; smoke passes (only the 2 pre-existing feature-20 failures). Checked in Chrome: dark + light theme, edit card, rejection by removing a fixture. Not done: a real screen-reader pass.

<!-- impl-marker: feature-42 -->

## feature-41: Generality sizes, importance zooms; optional claim

**Status:** ✅ Implemented <!-- status-line: feature-41 -->
**Planned:** 2026-10-16 — requested after Phase 2 testing (Decision 22)
**Implemented:** 2026-10-16

### Implemented
- `src/graph/concepts.ts` — `effectiveGenerality()` (1–10 → radius 7…27) and `effectiveImportance()` (1–50) are independent, each with its own degree fallback; `labelSize()`, `revealZoom()` (interpolated level-of-detail thresholds)
- Content: importance × 10, Sophie's generality × 2, the other 52 concepts got generality from their old importance × 2 (unchanged size); fixtures likewise; layout cache key v5
- Validator, `proposalProblems()` and `draftProblems()` check the new ranges
- Proposal editor: optional Generality and Importance fields with what each does on the map (the ghost resizes live); the claim is optional (no claim → no Claim section in the pull-request text, "The proposal" on the card)
- Legend and map hint: "larger circle = more general · zoom in for less important concepts"
- Tests: 110

### Review
Not run — direct session. validate / build / lint / test clean; smoke unchanged (only the 2 pre-existing feature-20 failures). Checked in Chrome: sizes on the map, ghost resizing, the range message.

<!-- impl-marker: feature-41 -->

## feature-35: Community review, Phase 2 — the proposal editor (local drafts, export)

**Status:** ✅ Implemented <!-- status-line: feature-35 -->
**Planned:** 2026-10-15 — [.claude/plans/epic-community-review.md](.claude/plans/epic-community-review.md) (Phase 2)
**Implemented:** 2026-10-15

### Implemented
- `src/graph/conflicts.ts` — similar names (normalisation + trigram Dice + abbreviations), duplicate / reversed relations (map, draft, other proposals), strict-prerequisite loops with their path
- `src/community/draft.ts` + `useDraft.ts` — the draft model (one per browser, localStorage), ids as slug + random suffix, missing-field checks, export: node + relation files, pull-request text, one proposal file; never a position
- `src/components/DraftEditor.tsx` — lazy form panel: name with "Did you mean …?", kind with its definition, connections (suggestions, search, relations as sentences, assumptions, swap, relations between existing concepts), details, claim with preview, evidence, export, close / discard
- `GraphView.tsx` — `draft` / `onDraftNear` / `draftRecall` props: draggable ghost (dashed, steady glow), draft relations, "＋ Connect?" / "≈ Similar name" marks, placement next to connections until dragged, zoom-in on open; only the ghost is grabbable
- `ConceptMapView.tsx` — "Propose a concept" entry, click-to-connect while drafting, suggestions, focus in / back; `Legend.tsx` draft swatch
- `scripts/validate-concepts.mjs` — `CONCEPTS_DIR` override; `scripts/export-draft.test.mjs` runs it on an exported draft
- Fixed from Phase 1 testing: Show all / Show confirmed / Show proposed keep the view; + / − zoom counts as the user moving the view
- Tests: 102; smoke: keyboard flow (ghost next to its connection), pointer flow (drag → suggestion → duplicate warning, 0 confirmed moved), close / focus, toggles keep the view

### Review
Not run — direct session. validate / build / lint / test clean; smoke passes the new editor section (only the 2 pre-existing feature-20 failures). Checked in Chrome: dark + light theme, keyboard-only flow, real downloads validated in a copy of content/concepts and loaded as a normal node. Not done: a real screen-reader pass.

<!-- impl-marker: feature-35 -->

## feature-34: Community review, Phase 1 — the proposed layer (read-only)

**Status:** ✅ Implemented <!-- status-line: feature-34 -->
**Planned:** 2026-10-15 — [.claude/plans/epic-community-review.md](.claude/plans/epic-community-review.md) (Phase 1)
**Implemented:** 2026-10-15

### Implemented
- `src/community/` — `types.ts` (Proposal, ProposalStore), `proposals.ts` (validation against the confirmed graph, overlay, merge, badges, evidence links), `store.ts` (`FixtureStore`), `richText.ts` (Markdown + LaTeX subset parser)
- `content/proposals-fixtures/` — 3 labelled sample proposals (2 open, 1 contested)
- `src/graph/layoutOptimize.ts` — `forceLayout()` fixed nodes / start / temperature; `removeOverlaps()` movable set; `placeNew()`
- `src/components/GraphView.tsx` — `overlay` / `layers` / `extraControls` props; proposals drawn as dashed (proposed) or double (contested) outlines with a badge line; placed with confirmed nodes fixed; re-placed when the layout improves; layer toggles re-frame the view (changed in feature-35: they keep the view)
- `src/components/ProposalCard.tsx` + `RichText.tsx` — lazy chunk with KaTeX (MathML output)
- `ConceptMapView.tsx` — community mode (`?community=1`, kept across navigation in `App.tsx`), toggles, proposals in the concept list, "Open proposals about this concept"; `Legend.tsx` status row
- Tests: 63 (placement never moves existing nodes, proposal validation, fixtures, rich text); smoke: community section (0 confirmed nodes moved, anchors among the 3 nearest, card, toggles)
- Also fixed: light-theme header contrast; Vitest `fsModuleCache` off (stale globs)

### Review
Not run — direct session. validate / build / lint / test clean; smoke passes the new community section (only the 2 pre-existing feature-20 failures). Checked in Chrome: dark + light theme, keyboard route, Escape focus return. Not done: a real screen-reader pass.

<!-- impl-marker: feature-34 -->

## feature-33: Community review, Phase 0 — groundwork

**Status:** ✅ Implemented <!-- status-line: feature-33 -->
**Planned:** 2026-10-15 — [.claude/plans/epic-community-review.md](.claude/plans/epic-community-review.md) (Phase 0)
**Implemented:** 2026-10-15

### Implemented
- `content/concepts/{graph.json,nodes/*.json,edges/*.json}` — the concept graph, one file per entity (64 + 66 files); `src/data/concepts.json` is now generated and gitignored
- `scripts/lib/concept-files.mjs` — the file format (read, order by id, id = file name, canonical formatting), shared by `scripts/compile-concepts.mjs`, `scripts/validate-concepts.mjs` and the tests
- `src/data/conceptVocabulary.json` → `domains` (controlled, "A / B" for several), checked by the validator; `domainsOf()` in `src/graph/concepts.ts`
- Vitest: `npm test` (in CI too), 32 tests: concept file format and real content, sentences/conditions/importance/domains, layout geometry
- `src/graph/layoutOptimize.ts` — `removeOverlaps()` floating-point fix found by the tests; layout cache key v4
- `vite.config.ts` — the dev server recompiles concepts when a file in `content/concepts/` changes
- `docs/TESTING-COMMUNITY-REVIEW.md` — hands-on test guide, Phase 0 section (commands, validator messages, the failing-test example and the live recompile verified; the by-eye browser steps not yet)
- Concept list and search sorted by label; `docs/AUTHORING.md`, `CLAUDE.md`, Decisions 18 + 19

### Review
Not run — direct session. validate / build / lint / test clean; smoke shows only the 2 pre-existing feature-20 failures (concept map 64 nodes / 66 edges).

<!-- impl-marker: feature-33 -->

## feature-26: Concept click shows direct connections, wide card, direction-free layout

**Status:** ✅ Implemented <!-- status-line: feature-26 -->
**Planned:** — (direct session, no plan)
**Implemented:** 2026-10-14

### Implemented
- `src/graph/concepts.ts` — `neighborsOf()` replaces `upstreamOf()`: the click sub-view is the concept plus its first-degree connections in both directions
- `src/components/GraphView.tsx` — directional select is 1 hop for concepts (silver = into it, gold = out of it), stronger fade for the rest; concept components laid out by `arrangeComponent()` instead of dagre; fit drops the left panel inset before the card's
- `src/graph/layoutOptimize.ts` — force layout, long-axis rotation, name-box overlap removal, position-swap clean-up; edges through names and overlapping names now count as tangles
- `src/components/ConceptMapView.tsx`, `src/App.css` — concept card at least half the screen wide (`cardInset()` mirrors the CSS)
- `docs/DESIGN-DECISIONS.md` — Decision 15

### Review
Not run — direct session.

<!-- impl-marker: feature-26 -->

## feature-25: Concept layout with minimal crossings

**Status:** ✅ Implemented <!-- status-line: feature-25 -->
**Planned:** — (direct session, no plan)
**Implemented:** 2026-10-13

### Implemented
- `src/graph/layoutOptimize.ts` — crossing / edge-through-node counting, rank-swap clean-up, seeded orders, viewport-fit component packing, layout cache key
- `src/components/GraphView.tsx` — per-component dagre (label-inclusive spacing), lone concepts in one row, background search over 24 node orders, glide + cache (memory + localStorage); whole-map fit keeps the legend clear
- `docs/DESIGN-DECISIONS.md` — Decision 14 (44 → 9 crossings; cost: overview zoom 0.57 → 0.37)

### Review
Not run — direct session; validate/build/lint clean, smoke shows only the 2 pre-existing feature-20 failures.

<!-- impl-marker: feature-25 -->

## feature-24: Concept sub-view, type-dependent concept card + type icons

**Status:** ✅ Implemented <!-- status-line: feature-24 -->
**Planned:** — (direct session, no plan)
**Implemented:** 2026-10-13

### Implemented
- `src/graph/concepts.ts` — `upstreamOf()` (click sub-graph: every parent up to the last; replaced by `neighborsOf()` in feature-26)
- `src/graph/cardSections.ts`, `src/components/ConceptCard.tsx` — per-type card sections, Learning goals TBD, collapsed All relations
- `src/graph/typeIcons.ts`, `src/components/TypeBadge.tsx` — Sophie's type glyphs in nodes, legend and card
- `src/components/GraphView.tsx` — `fitIds`/`fitInsets` sub-view fit, icons, highlight/fit survive theme toggle
- `src/data/*`, `scripts/validate-concepts.mjs` — optional `epistemicStatus` + vocabulary, Sophie's card texts

### Review
Not run — direct session; validate/build/lint clean, smoke shows only the 2 pre-existing feature-20 failures.

<!-- impl-marker: feature-24 -->

## feature-23: Wave dark matter cluster (Sophie's sketch)

**Status:** ✅ Implemented <!-- status-line: feature-23 -->
**Planned:** — (direct session, no plan)
**Implemented:** 2026-10-13

### Implemented
- `src/data/concepts.json` — 14 nodes, edges e60–e70 (open `review`s on e61/e62 and PDF)
- `src/data/conceptVocabulary.json` — `approximates`, `assumes`, `is a class of`
- `scripts/smoke-test.mjs` — counts 68 nodes / 70 edges

### Review
Not run — direct session; validate/build/lint clean, smoke shows only the 2 pre-existing feature-20 failures.

<!-- impl-marker: feature-23 -->

## feature-22: Named relation labels on the concept map + 12 new edge types

**Status:** ✅ Implemented <!-- status-line: feature-22 -->
**Planned:** — (direct session, no plan)
**Implemented:** 2026-10-13

### Implemented
- `src/components/GraphView.tsx` — relation-name edge labels (min-zoomed-font-size), larger on highlight; edge hover enlarges the name and pops out both endpoint names
- `src/data/conceptVocabulary.json`, `docs/AUTHORING.md` — 12 relation types + intended source→target type table

### Review
Not run — direct session; validate/build/lint clean, smoke shows only the 2 pre-existing feature-20 failures.

<!-- impl-marker: feature-22 -->

## feature-21: Concepts takes the Full Map's place in navigation

**Status:** ✅ Implemented <!-- status-line: feature-21 -->
**Planned:** 2026-10-01T21:45:50Z
**Plan:** [.claude/plans/feature-21-concepts-replace-full-map-nav.md](.claude/plans/feature-21-concepts-replace-full-map-nav.md)
**Complexity:** low

### Key decisions (why it's planned this way)
- The "Full map" tab is removed rather than repointed. The existing concepts tab moves into the first slot and is relabeled "Concept map". Home's Explore button opens `?mode=concepts` and reads "Explore the concept map". `MapView`, `initialMode()` and `?mode=map`/`?mode=explore` stay untouched, so restoring the old nav is a small revert.
- Topic-scoped deep links (Home hero search topic hits, TopicPage "Show on map") still open MapView, because concept ids can't center a topic id and the backlog names only the tab and the Explore button. Assumption: this is acceptable. Sending Home search topic hits to the topic page is a possible follow-up.
- Assumption: dropping "(pilot)" from the tab label is right now that it's the primary map. The dataset's "pilot" wording in docs stays.

### Reused patterns
- `src/App.tsx:21-28` (`initialMode()`) — already routes `map`/`explore`/`concepts`, so the hidden route needs no new mechanism.
- `src/App.tsx:93-114` (URL sync) — `setMode('concepts')` already yields `?mode=concepts[&goal=…]` with history entries.
- `src/App.tsx:194-204` (header SearchBox keyed on `mode`) — concept search is independent of tab position, so there's no SearchBox change.

**Implemented:** 2026-10-01T21:50:57Z

### Implemented
- `src/App.tsx` — removed "Full map" header tab, moved concept map to first slot and relabeled "Concept map", changed Home onExplore to `setMode('concepts')`
- `src/components/Home.tsx` — relabeled explore button from "Explore the full map" to "Explore the concept map"
- `docs/AUTHORING.md` — updated tab name references from "Concepts (pilot)" to "Concept map"
- `docs/DESIGN-DECISIONS.md` — added current navigation decision row, demoted old decision to reachable pathway
- `scripts/smoke-test.mjs` — added nav entry point verification test (Home explore → concepts mode, tab texts, first tab active)

### Review
**PASS** — validate/build/lint clean. [.claude/reviews/feature-21.md](.claude/reviews/feature-21.md)

<!-- impl-marker: feature-21 -->

## feature-17: Concept learning flow — goal path over strict prerequisites, progress, concept search

**Status:** ✅ Implemented <!-- status-line: feature-17 -->
**Planned:** 2026-09-27T11:35:35Z
**Plan:** [.claude/plans/feature-17-concept-learning-flow.md](.claude/plans/feature-17-concept-learning-flow.md)
**Complexity:** high

### Key decisions (why it's planned this way)
- Paths are computed over `strict prerequisite for` edges only (named constant `CURRICULUM_EDGE_TYPES`); resources join via `helps understand`; every other relation is context. Widening that set is a pedagogy call for Sophie.
- Goal flow lives inside the concept map (goal bar + ordered step panel), not in a new view mode, and the topic views (`GoalView`, `TopicPage`, print, category colours) are deliberately left alone until feature-18.
- Assumption: namespacing concept progress as `concept:<id>` in the existing localStorage store is preferable to a second store.

### Reused patterns
- `src/graph/dag.ts:252,265` (`dfsClosure`, `kahnOrder`) — exported and reused, so concept and topic curricula order by the same rule.
- `src/components/MapView.tsx:121-134` + `src/App.css:522` (`.goal-bar`) and `GraphView.tsx:91-102,529` (`goal-node`) — goal marking and goal bar without new UI primitives.
- `src/components/SearchBox.tsx:28-42` — generalized to caller-supplied entries instead of a second search component.

**Implemented:** 2026-09-27T20:08:20Z

### Implemented
- `src/graph/dag.ts` — `dfsClosure` and `kahnOrder` exported (no logic change; allows concept curriculum to order by the same rule)
- `src/graph/concepts.ts` — `CURRICULUM_EDGE_TYPES` (strict prerequisite for only), `conceptPathFor(goalId, index)` for ordered paths and resources
- `src/components/ConceptMapView.tsx` — goal selection, goal bar ("★ Goal: N steps"), ordered step panel with progress checkboxes and resources per step
- `src/components/SearchBox.tsx` — generalized to accept prebuilt entries; topic search unchanged
- `src/components/GraphView.tsx` — `.goal-node` opacity/text-opacity addition (advisory: verify visually at live-qa)
- `src/App.tsx` — `conceptGoal` state, `?mode=concepts&goal=<id>` URL sync, concept-aware header search
- `src/App.css` — goal bar and step panel styles
- `docs/AUTHORING.md` — "How the concept curriculum is built" paragraph
- `scripts/smoke-test.mjs` — goal-path step

### Review
**PASS** — validate/build/lint clean. [.claude/reviews/feature-17.md](.claude/reviews/feature-17.md)
Advisory: GraphView.tsx:132-133 opacity fix reasoned safe from sizing model but not confirmed live — spot-check at wave-close live-qa.

<!-- impl-marker: feature-17 -->

## feature-16: Concept map view — type colours, generality-sized nodes, sentence edges, zoom-linked fade

**Status:** ✅ Implemented <!-- status-line: feature-16 -->
**Planned:** 2026-09-27T11:35:35Z
**Plan:** [.claude/plans/feature-16-concept-map-rendering.md](.claude/plans/feature-16-concept-map-rendering.md)
**Complexity:** high

### Key decisions (why it's planned this way)
- New mode `?mode=concepts` next to the existing full map, rendered by the same `GraphView` (second input variant, topic element builder extracted unchanged) — GraphView stays the only Cytoscape file.
- dagre BT over all edges (existing `layoutFor`) keeps every strict-prerequisite edge pointing upward; `cose` is a recorded pathway. Selection/hover are 1-hop for concepts, because transitive closure over mixed relation types is meaningless.
- Size = generality through one `nodeRadius()` fallback rule (learning goals always minimal; otherwise the preview's degree heuristic until Sophie authors values). Zoom fade is on-screen-radius-driven, so it follows generality automatically.
- Assumption: the seed's ColorBrewer placeholder hues are adjusted to reach ≥3:1 on both surfaces; 12 hues can't be CVD-safe pairwise, so text labels, legend and the type named in the card carry the meaning.

### Reused patterns
- `src/components/GraphView.tsx:240-247` (`layoutFor`) — no second layout engine.
- `src/components/GraphView.tsx:517-528` (`highlightIds`/`dimmed`) — concept selection feeds a neighbour set instead of new classes.
- `src/components/GraphView.tsx:537-550` (`focus`, `cy.animate({fit})`) — index and relation clicks glide to the node.
- `src/graph/categoryColors.ts:3-17` — measured-palette module format for `typeColors.ts`.

**Implemented:** 2026-09-27T19:56:24Z

### Implemented
- `src/graph/typeColors.ts` — new, validated 12-type colour palette (WCAG contrast ≥3:1)
- `src/graph/concepts.ts` — added `effectiveGenerality()`, `nodeRadius()`, `neighbourIds()`
- `src/components/GraphView.tsx` — second input variant (concepts), concept element builder, concept node/edge styles, 1-hop hover, zoom-linked fade, edge sentence on hover
- `src/components/ConceptMapView.tsx` — new view (graph pane + glass detail card + legend + browse-by-type index)
- `src/components/Legend.tsx` — `variant` prop for type legend rendering
- `src/App.tsx` — `Mode` += `'concepts'`, URL sync, header tab
- `src/App.css` — concept card blocks, `.type-dot`, type-by-type index
- `scripts/smoke-test.mjs` — concept-mode step (node count, edge count, card text assertions)
- `docs/AUTHORING.md` + `docs/DESIGN-DECISIONS.md` — Decision 13 (type colours, generality-sized nodes, zoom fade)

### Review
**PASS** — validate/build/lint clean. [.claude/reviews/feature-16.md](.claude/reviews/feature-16.md)

<!-- impl-marker: feature-16 -->

## feature-15: Concept graph schema foundation (typed nodes + sentence edges, data + validator + docs, no rendering)

**Status:** ✅ Implemented <!-- status-line: feature-15 -->
**Planned:** 2026-09-27T11:35:35Z
**Plan:** [.claude/plans/feature-15-concept-schema-foundation.md](.claude/plans/feature-15-concept-schema-foundation.md)
**Complexity:** medium

### Key decisions (why it's planned this way)
- Coexist, don't replace: `src/data/concepts.json` becomes a second dataset next to `topics.json`. The two are different granularities (course-level topics vs. typed concepts); replacing would delete every curriculum, and converting would mean agents invent type/generality assignments. Retirement is feature-18, blocked on Sophie.
- The 12 node types and the 17 sentence templates live in `src/data/conceptVocabulary.json`, read by both `types.ts` (literal key types) and the validator, so there's no mirrored table to drift. Only authored fields are stored; degree, radius, colour and sentences are derived.
- The brief's data-quality issues are flagged, not resolved: an optional `review` field on e7/e35/e39/e40/e57 plus automatic validator warnings (casing variants, orphans, example.com links). Assumption: `generality` is an optional integer 1–5, and no values are invented.

### Reused patterns
- `scripts/validate-topics.mjs:262-285` (`findCycle`) — extracted to `scripts/lib/find-cycle.mjs`, used by both validators.
- `src/data/loadGraph.ts:1,29` — same typed JSON-loader shape for `loadConcepts.ts`.
- `scripts/validate-topics.mjs:104-108` + `src/graph/categoryColors.ts:33-36` — the "optional field, validated if present, one fallback function" pattern applied to `generality`.

**Implemented:** 2026-09-27T19:40:05Z

### Implemented
- `src/data/concepts.json` — new, migrated concept graph (54 nodes, 59 edges, authored fields only)
- `src/data/conceptVocabulary.json` — new, 12 node types and 17 edge sentence templates
- `src/data/types.ts` — appended `NodeType`, `EdgeType`, `GraphNode`, `GraphEdge`, `ConceptGraph` types
- `src/data/loadConcepts.ts` — new, typed export of the concept graph
- `src/graph/concepts.ts` — new, normalization and indexing functions
- `scripts/validate-concepts.mjs` — new, concept graph validator chained into `npm run validate`
- `scripts/lib/find-cycle.mjs` — new, `findCycle` extracted as shared module
- `docs/AUTHORING.md` — new section "Concept graph (pilot)" with schema and editing guidelines
- `docs/DESIGN-DECISIONS.md` — Decision 12, rationale for coexistence with `topics.json`

### Review
**PASS** — validate/build/lint clean. [.claude/reviews/feature-15.md](.claude/reviews/feature-15.md)

<!-- impl-marker: feature-15 -->

## feature-14: Topic cleanup + subtopics visible by default + hover zoom in the explorer

**Status:** ✅ Implemented <!-- status-line: feature-14 -->
**Planned:** 2026-08-30T16:37:00Z
**Plan:** [.claude/plans/feature-14-topic-cleanup-default-subtopics-hover-zoom.md](.claude/plans/feature-14-topic-cleanup-default-subtopics-hover-zoom.md)
**Complexity:** high

### Key decisions (why it's planned this way)
- Real deletion instead of hiding for the 6 uncategorised topics — no new filter logic needed; search/home/legend/GraphView automatically reflect the shorter list. Deliberately accepted content regression: general-relativity/quantum-field-theory/black-holes-gravitational-waves/cosmology each get one step shorter.
- Default-open instead of collapse-by-default for annotated topics structurally removes the hover-zoom layout risk: the subtopic child nodes already exist in the graph on hover, so it's a pure viewport operation (`cy.animate({fit})`) instead of an `expandedIds` change + expensive re-layout.
- Hover zoom is deliberately not a fisheye/isolate lens (Cytoscape has no such primitive) — a pure viewport fit/revert, reusing exactly the existing `focus` pattern (search jump), gated on `large && !goalId`.
- Assumption: the four shortened curricula aren't a bug but were deliberately accepted by the user.

### Reused patterns
- `GraphView.tsx:456-469` (`focus` effect, `cy.animate({fit})`, `prefers-reduced-motion`) — hover zoom is a second, thematically identical call instead of a new mechanism.
- `MapView.tsx:60-77` (`autoAddedRef`) — the default-expand floor doesn't clash with the existing goal auto-expand, because `goalPathFor().expand` is always a subset of the now default-open annotated topics.
- `GraphView.tsx:374` (350 ms double-tap window) — same timing convention for the hover-zoom dwell.

**Implemented:** 2026-08-30T16:45:51Z

### Implemented
- `src/data/topics.json` — 6 topics removed (lagrangian-mechanics, optics, standard-model, quantum-gravity-frontiers, stellar-astrophysics, galaxies-large-scale-structure), 5 dangling prerequisite refs cleaned up (quantum-mechanics, general-relativity, quantum-field-theory, black-holes-gravitational-waves, cosmology)
- `src/components/MapView.tsx:41` — `expandedIds` default: the lazy initializer changes the default from `Set()` to all topics with subtopics
- `src/components/GraphView.tsx` — hover-zoom mechanism (350 ms dwell → `cy.animate({fit})`, 150–200 ms exit → viewport revert); only when `large && !goalId`; timings reused from the `focus` effect
- `docs/AUTHORING.md` — example topics corrected (lagrangian-mechanics removed), new field-table row for `subtopics` (optional, default-open when present)
- `docs/DESIGN-DECISIONS.md` — reference sentence added to Decision 10 (topics now deleted), new Decision 11 (real deletion instead of hiding, default-open, hover zoom as a pure viewport operation)

### QA outcome
**QA:** Review/QA agent step skipped on explicit user instruction. Developer hard gate PASS: `npm run validate` (35 topics, 0 errors), `npx tsc -b`, `npm run lint`, `npm run build` — all clean at iteration 1/3. No independent QA/code/design review performed.

<!-- impl-marker: feature-14 -->

## feature-13: Category colours + goal highlighting in the explorer

**Status:** ✅ Implemented <!-- status-line: feature-13 -->
**Planned:** 2026-08-30T14:36:10Z
**Plan:** [.claude/plans/feature-13-category-colors-goal-highlight.md](.claude/plans/feature-13-category-colors-goal-highlight.md)
**Complexity:** high

### Key decisions (why it's planned this way)
- `level` is **replaced** by `category` (field/method/math-concept), not supplemented — two parallel classifications are a source of errors for a non-dev author, and the dagre BT layout already shows the "height". Palette measured rather than guessed: `#199e70`/`#e2574c`/`#3987e5` plus neutral `#7a86a0` (= existing `--muted`), contrast ≥3.0 on both surfaces, worst CVD pair ΔE 14.4 (existing palette: 13.4).
- `category` is **optional**, not required: Sophie classifies 34 of the 40 topics, 6 are deliberately left empty and render neutral grey ("Not yet categorized" as a fourth legend entry). A required field would force invented assignments and devalue the colour coding; the validator checks the value only *if* set. `'uncategorized'` exists only as a render fallback (`categoryOf()`), never as a value in topics.json.
- The goal path needs **cross-topic unit edges** in GraphView: today edges are drawn only at topic level, so highlighted areas like `metric`/`la-tensors` would stand as unconnected islands. That is the real architectural change of this feature.
- Pilot content is authored **inline in topics.json** instead of as `content/goals/*.md`: the Markdown compiler creates a new unit for each prerequisite bullet, which (a) collides with hand-written subtopics of the same ID and (b) doesn't allow coarse topic refs. `fluid-dynamics`/`special-relativity` are therefore deliberately left unannotated — annotating them would shrink existing curricula (Cosmology, Black Holes) down to placeholder learning goals.
- The mapping comes from Sophie and is binding — including the surprising assignments (electromagnetism, thermodynamics, classical mechanics as `method`): she separates "tools you master" from "phenomena you study". Don't adjust it during implementation.

### Reused patterns
- `GraphView.tsx:386-395` (`highlightIds`/`dimmed`/`onpath`) — works purely on node IDs, which for expanded topics match the `UnitId`s from dag.ts exactly; no new highlight system is needed, just a better-computed set.
- `dag.ts:300-371` (`expandedCurriculumFor`) — the new `goalPathFor()` is a thin adapter over it instead of a second traversal, so map and curriculum never drift apart.
- `GraphView.tsx:279-299` + `MapView.tsx:40-48` (`expandedIds`/⊕ toggle) — auto-expand feeds the same state, with `autoAddedRef` so manual toggles aren't fought.
- `GraphView.tsx:42-47` + `App.css:684` (gold vocabulary `sel-post`/`.ink-post`) — gold already means "goal" in this project; the goal marker inherits the hex values instead of introducing new ones.
- `GraphView.tsx:371` (`✓` label badge) — the same place provides the `★` badge, so gold doesn't carry meaning alone.

**Implemented:** 2026-08-30T16:00:00Z
**QA report:** Developer hard gate (QA agents skipped)

### Implemented
- `src/data/types.ts` — `TopicLevel` → `TopicCategory` (field/method/math-concept, optional)
- `src/graph/categoryColors.ts` (rename) — 4-entry palette (field green, method red, math-concept blue, uncategorized neutral)
- `src/data/topics.json` — 34 topics get `category`, 6 stay without; new topic `relativistic-hydro` + subtopic `metric/curvilinear-coords`
- `scripts/validate-topics.mjs` — `category` value check (not required)
- `src/graph/dag.ts` — new function `goalPathFor()` (unit closure + highlight set + auto-expand set)
- `src/components/GraphView.tsx` — gold class `goal-node`, cross-topic unit edges, label badges for subtopics
- `src/components/MapView.tsx` — goal bar with CTA, auto-expand, `goalPick` state
- `src/App.css` — `--gold`/`--silver` theme tokens, `.goal-bar` glass panel, `.level-dot` → `.cat-dot`
- `docs/AUTHORING.md` — schema docs (category instead of level)
- `docs/DESIGN-DECISIONS.md` — Decision 10 (colour = category)
- Component updates: Legend, GoalView, TopicPage, SearchBox, Home, TopicPrintSheet

### QA outcome
**QA:** Review/QA agent step skipped on explicit user instruction. Developer hard gate PASS: `npm run validate` (41 topics, 54 subtopics, 35 subgoals, 0 errors), `npx tsc -b`, `npm run lint`, `npm run build` — all clean at iteration 1/3. No independent QA/code/design review performed.

<!-- impl-marker: feature-13 -->
