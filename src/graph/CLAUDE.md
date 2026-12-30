# Concept map layout

- **Layout convention:** the concept map is direction-free: a force layout scored for
  legibility (`src/graph/layoutOptimize.ts`, Decision 15), every ideal distance scaled by
  `SPACING` (Decision 28), each relation long enough for its own name (Decision 32), big concepts kept apart and small ones
  pulled to their most general neighbour (Decision 34). The layout is computed at build time
  (`src/graph/conceptLayout.ts`, run by `scripts/build-layout.mjs` in `npm run build:content`) and shipped as
  `src/data/conceptLayout.json` (generated, not committed); a change to the layout code re-runs it — no cache key to bump.
  A second arrangement, **Even** (`src/graph/evenLayout.ts`, Decision 47): stress majorization, no gravity, no
  concept on a line; shipped beside the clustered one and chosen in the map's control bar.
  **For now Even is the only one** (`CLUSTERED_LAYOUT = false` in `conceptLayout.ts`): the clustered
  search is skipped at build time and its switch hidden; the code stays. Even's last step takes out
  crossings between relations of the same standing, zoom level by zoom level (Decision 54).
  Learning concepts (goals, resources, misconceptions) are left out of the search and placed
  afterwards around the concept they hang off (`src/graph/satellites.ts`, Decision 62).
  The map is laid out for three fonts, Lexend, OpenDyslexic and Open Sans (Decisions 69, 77): names are measured (concepts in bold, though drawn in regular weight since Decision 78, which leaves room to spare) from per-font glyph
  tables (`src/graph/glyphWidths.json`, `scripts/measure-glyph-widths.mjs`), and the build ships one layout per font.
