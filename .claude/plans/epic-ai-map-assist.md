# Epic: map assist — Claude proposes changes to a personal map

**Status:** Phase 1 done (2026-12-08). Next: Phase 2 (the panel). Decision 65.

## Context

A personal map (Decision 50) is a way to organise one's own knowledge on top of the atlas.
Map assist lets its owner or an editor ask Claude, in words, for a change ("add what I need
before the Friedmann equations", "group these by what they describe") and get back a
**proposal**: changes they review and save themselves.

**Pilot:** one user, gdaudt, using his own Anthropic API key. Nobody else sees the feature.

## Shape

- Server only: `server/assist.ts`, called from `POST /api/maps/<id>/assist` in `server/maps.ts`
  after the usual membership check. The browser never sees the key.
- **Nothing is saved by the assist route.** Claude's answer becomes the map's own `MapChange`
  list; the browser saves what the person keeps through `POST /api/maps/<id>/save`, so the
  revision check, conflicts and history stay the save route's.
- **No GitHub:** the handler gets no GitHub client. Sign-in is still GitHub (that's who the
  person is); nothing about them — GitHub id or username — is sent to Anthropic.
- Model `claude-opus-5-5`, effort `medium`, adaptive thinking, streamed (`finalMessage()`),
  server-side refusal fallback (`fallbacks: "default"`), structured output (a strict JSON
  schema, `PROPOSAL_SCHEMA`). The instructions and the atlas index (148 concepts, 207
  relations) are the cached system prompt; the map and the request are the message.
- Claude answers in a flat shape (refs, concepts, relations, removals); `proposalToChanges()`
  turns it into map changes, keeping what Claude doesn't set on a rewritten concept (tags,
  expressions, assumptions) and taking a removed concept's page and relations with it, as the
  panel does. Concept types are those described by a description alone: not equation,
  resource or fluff.
- The save route's own checks (`changeProblem`, `mapProblems`) run on the result. Problems
  the proposal adds (not ones the map already had) go back to Claude once; what still
  doesn't fit is returned in `problems`.

## Phases

### Phase 1 — The route *(no visible change)* — ✅ done 2026-12-08
- `server/assist.ts`, the route, `ANTHROPIC_API_KEY` and `ASSIST_USERS` (`server/config.ts`),
  `canAssist` in `/api/me`. Tests: `server/assist.test.ts`, "map assist" in `server/api.test.ts`
  (a fake Claude API streaming SSE).
- Setup: `docs/PERSONAL-MAPS-SETUP.md` §7.

### Phase 2 — The panel
- "Ask Claude" in `MapPanel` for editors with `canAssist`: a labelled text box, an `aria-live`
  status while Claude works (it can take a minute), and the summary.
- The proposal as a list — added, rewritten, removed; relations as sentences
  (`RelationSentence`) — each with a checkbox; **Save selected** → `saveMap(id, base, chosen)`.
  A 409 conflict is handled as the panel handles it today.
- A preview on the map: proposed concepts and relations marked (a class on `GraphView`,
  as proposals are), never by colour alone.

### Phase 3 — Limits and follow-ups
- A daily limit per person and a usage table (migration `0004`), counts only, never prompts.
- Progress streamed to the browser (SSE) instead of one wait.
- Follow-up turns on the same proposal ("now without the equations").

## Deferred (BACKLOG)
- feature-96: privacy notice — Anthropic as a processor, before anyone but the pilot user.
- feature-97: marking what Claude made (history `source`, or on the concept).
- feature-98: each person's own key, so the operator doesn't pay for everyone.

## Not possible
- A claude.ai Pro/Max subscription can't power this: the API needs a Claude Console account
  (an API key). "Their own subscription" means their own Console key (feature-98).
