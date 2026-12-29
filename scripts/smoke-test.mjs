#!/usr/bin/env node
// Browser smoke test: drives the running dev server (npm run dev) with
// puppeteer-core + installed Chrome. Walks the front page (the concept map), the map and
// the community view, and collects console errors. Screenshots go to SMOKE_OUT (default /tmp).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { runnerImport } from 'vite';

const OUT = process.env.SMOKE_OUT ?? '/tmp';
const URL = process.env.DEV_URL ?? 'http://localhost:5173';
// The map everyone sees: the compiled graph without fun mode's fluff (and a
// relation only when both its concepts exist).
const compiled = JSON.parse(readFileSync(new globalThis.URL('../src/data/concepts.json', import.meta.url), 'utf8'));
const serious = new Set(compiled.nodes.filter((n) => n.type !== 'fluff').map((n) => n.id));
const seriousEdges = compiled.edges.filter((e) => serious.has(e.source) && serious.has(e.target));
const expected = { nodes: serious.size, edges: seriousEdges.length };
// The learning path the map should show for lg_pt_3, from the same code — the
// content changes (a proposal can rewire prerequisites), so it isn't written here.
const ROOT = fileURLToPath(new globalThis.URL('..', import.meta.url));
const { module: graphLib } = await runnerImport('/src/graph/concepts.ts', { root: ROOT, configFile: false, logLevel: 'error' });
const goalPath = graphLib.conceptPathFor(
  'lg_pt_3',
  graphLib.buildConceptIndex({ ...compiled, nodes: compiled.nodes.filter((n) => serious.has(n.id)), edges: seriousEdges }),
).order;
const CHROME =
  process.env.CHROME_BIN ??
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome');

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--window-size=1440,900'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
// Reading the site contacts no third party (Decision 51 — fonts are served from the site).
const thirdParties = new Set();
page.on('request', (r) => {
  const u = new globalThis.URL(r.url());
  if (/^https?:$/.test(u.protocol) && u.host !== new globalThis.URL(URL).host) thirdParties.add(u.host);
});

const errors = [];
page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
page.on('pageerror', (err) => errors.push(String(err)));

// --- The front page is the concept map (the home page was retired, Decision 48) ---
await page.goto(URL, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cy && window.__cy.nodes().length > 0);
const front = await page.evaluate(() => ({ search: window.location.search, nodes: window.__cy.nodes().length, home: !!document.querySelector('.home') }));
console.log('front page:', front);
if (front.search !== '' || front.home) errors.push(`the front page isn't the concept map: ${JSON.stringify(front)}`);
if (front.nodes !== expected.nodes) errors.push(`expected ${expected.nodes} concept nodes on the front page, got ${front.nodes}`);
await page.click('.search-input');
await page.type('.search-input', 'dark mat');
await page.waitForSelector('.search-result');
await page.keyboard.press('Enter');
await page.waitForSelector('.map-card');
const frontSearch = await page.$eval('.map-card-title', (el) => el.textContent?.trim());
if (frontSearch !== 'Dark Matter') errors.push(`search "dark mat" opened ${frontSearch}`);
if (await page.$('.map-card-goal')) errors.push('a card still offers "Show path to this"');

// The retired topic views' addresses, and the old home, land on the concept map.
for (const old of ['?mode=goal&goal=cosmology', '?mode=topic&id=quantum-mechanics', '?mode=map', '?mode=explore', '?mode=home']) {
  await page.goto(`${URL}/${old}`, { waitUntil: 'networkidle0' });
  const now = await page.evaluate(() => window.location.search);
  if (now !== '') errors.push(`${old} landed on ${now}, not the concept map`);
}

await page.goto(`${URL}/`, { waitUntil: 'networkidle0' });
const tabTexts = await page.$$eval('.mode-tab', (els) => els.map((e) => e.textContent?.trim()));
console.log('mode tabs:', tabTexts);
if (tabTexts.some((t) => t === 'Full map')) errors.push('a "Full map" tab is still in the header nav');

const firstTabActive = await page.$eval('.mode-tab', (el) => el.classList.contains('mode-tab-active'));
if (!firstTabActive) errors.push('first header tab is not active in concepts mode');

// The Community tab: the concept map with proposals and the editor, open to everyone for now.
const clickTab = (name) =>
  page.evaluate((n) => [...document.querySelectorAll('.mode-tab')].find((b) => b.textContent.trim() === n).click(), name);
await clickTab('Community');
await page.waitForFunction(() => window.__cy?.nodes('.overlay').length > 0, { timeout: 10000 });
const communityTab = await page.evaluate(() => ({
  search: window.location.search,
  current: document.querySelector('.mode-tab[aria-current="page"]')?.textContent?.trim(),
  propose: Boolean(document.querySelector('.concept-propose')),
  title: document.title,
}));
await clickTab('Concept map');
await new Promise((r) => setTimeout(r, 600));
const plainAgain = await page.evaluate(() => ({ search: window.location.search, proposals: window.__cy.nodes('.overlay').length }));
console.log('community tab:', communityTab, 'back to concept map:', plainAgain);
if (communityTab.search !== '?mode=community' || communityTab.current !== 'Community' || !communityTab.propose)
  errors.push(`the Community tab didn't open the community view: ${JSON.stringify(communityTab)}`);
if (plainAgain.search !== '' || plainAgain.proposals !== 0)
  errors.push(`the Concept map tab still shows proposals: ${JSON.stringify(plainAgain)}`);

// --- Concept map (pilot): the second GraphView input variant ---
await page.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));
const conceptCounts = await page.evaluate(() => ({
  nodes: window.__cy?.nodes().length ?? 0,
  edges: window.__cy?.edges().length ?? 0,
}));
console.log(`concept map: ${conceptCounts.nodes} nodes, ${conceptCounts.edges} edges`);
if (conceptCounts.nodes !== expected.nodes || conceptCounts.edges !== expected.edges)
  errors.push(`expected ${expected.nodes} concept nodes / ${expected.edges} edges, got ${conceptCounts.nodes}/${conceptCounts.edges}`);
// Zoomed out to the overview, every visible line keeps ≥ 1 px on screen, and
// lines touching a landmark are drawn wider than lines between two details.
const lines = await page.evaluate(() => {
  const cy = window.__cy;
  const shown = cy.edges().filter((e) => !e.hasClass('zoom-hidden'));
  const px = shown.map((e) => parseFloat(e.style('width')) * cy.zoom());
  return { zoom: cy.zoom(), count: px.length, min: Math.min(...px), max: Math.max(...px) };
});
console.log('overview lines (on-screen px):', lines);
if (lines.count === 0 || lines.min < 0.99 || lines.max <= lines.min)
  errors.push(`overview lines aren't weighted as expected: ${JSON.stringify(lines)}`);
// Zoomed in until every relation name shows, no circle covers a shown name: the
// layout gives each relation room for its name, and the safety net hides the rest.
await page.evaluate(() => window.__cy.zoom(1.5));
await new Promise((r) => setTimeout(r, 500));
const coveredNames = await page.evaluate(() => {
  const cy = window.__cy;
  cy.edges().forEach((e) => e.numericStyle('font-size'));
  cy.forceRender();
  return cy
    .edges()
    .filter((e) => {
      const rs = e._private.rscratch, st = e._private.rstyle;
      if (!st.labelWidth || e.hasClass('label-covered')) return false;
      const ux = Math.cos(rs.labelAngle ?? 0), uy = Math.sin(rs.labelAngle ?? 0);
      // A circle zoomed past is only a faint outline: a name inside it reads (as in GraphView's safety net).
      return cy.nodes().not('.zoom-past, .zoom-hidden').some((n) => {
        const dx = n.position().x - rs.labelX, dy = n.position().y - rs.labelY, r = n.width() / 2;
        const along = Math.max(Math.abs(dx * ux + dy * uy) - st.labelWidth / 2, 0);
        const across = Math.max(Math.abs(-dx * uy + dy * ux) - st.labelHeight / 2, 0);
        return along * along + across * across < r * r;
      });
    })
    .map((e) => e.id());
});
console.log('relation names under a circle:', coveredNames.length);
if (coveredNames.length) errors.push(`relation names covered by a circle: ${coveredNames.join(', ')}`);
await page.evaluate(() => window.__cy.$id('einstein_eq').emit('tap'));
await page.waitForSelector('.map-card');
const conceptCard = await page.$eval('.map-card', (el) => el.textContent ?? '');
// One of its relations, from the data (content changes, so it isn't named here): the other end shows in the card's sentences.
const einsteinEdge = seriousEdges.find((e) => e.source === 'einstein_eq' || e.target === 'einstein_eq');
const otherEnd = einsteinEdge && compiled.nodes.find((n) => n.id === (einsteinEdge.source === 'einstein_eq' ? einsteinEdge.target : einsteinEdge.source));
console.log(`concept card names a related concept (${otherEnd?.label}):`, Boolean(otherEnd && conceptCard.includes(otherEnd.label)));
if (!otherEnd || !conceptCard.includes(otherEnd.label))
  errors.push(`concept card is missing the sentence of its relation ${einsteinEdge?.id ?? '(none found)'}`);
await page.screenshot({ path: `${OUT}/concepts.png` });

// The equation is typeset (KaTeX), and clicking off the concept keeps the view.
await page.waitForSelector('.map-card .katex', { timeout: 10000 });
const typeset = await page.$$eval('.map-card .katex', (els) => els.length);
await new Promise((r) => setTimeout(r, 1000));
const viewOn = await page.evaluate(() => ({ zoom: window.__cy.zoom(), pan: { ...window.__cy.pan() } }));
await page.evaluate(() => window.__cy.emit('tap'));
await new Promise((r) => setTimeout(r, 1000));
const viewOff = await page.evaluate(() => ({ zoom: window.__cy.zoom(), pan: { ...window.__cy.pan() } }));
const guide = await page.evaluate(() => ({
  hidden: document.getElementById('map-hint')?.hidden,
  button: document.querySelector('.map-hint-toggle')?.textContent,
}));
console.log('equation typeset:', typeset, '· view kept on deselect:', viewOn.zoom === viewOff.zoom, '· guide:', guide);
if (typeset < 2) errors.push('the Einstein equations card shows no typeset formula');
if (viewOn.zoom !== viewOff.zoom || Math.abs(viewOn.pan.x - viewOff.pan.x) > 0.5)
  errors.push('clicking off a concept moved the view');
if (!guide.hidden || guide.button !== 'Atlas guide') errors.push(`the map guide didn't step aside: ${JSON.stringify(guide)}`);

// --- Filter by: a menu of the three families; the chosen ones and their direct
//     connections stand out, the rest fades, nothing is removed, and clearing
//     leaves nothing marked (Learning on, off, then Knowledge on, off) ---
{
  const before = await page.evaluate(() => window.__cy.nodes().length);
  await page.evaluate(() => document.querySelector('.graph-filter-button')?.click());
  await new Promise((r) => setTimeout(r, 300));
  const opened = await page.evaluate(() => document.querySelector('.graph-filter-button')?.getAttribute('aria-expanded'));
  const menuShown = await page.evaluate(() => getComputedStyle(document.querySelector('.graph-filter-menu')).visibility);
  const choose = (label) =>
    page.evaluate((l) => {
      const box = [...document.querySelectorAll('.graph-filter-option')].find((o) => o.textContent.startsWith(l))?.querySelector('input');
      box?.click();
      return Boolean(box);
    }, label);
  const found = await choose('Learning');
  await page.waitForFunction(() => window.__cy.nodes('.type-match').length > 0, { timeout: 5000 }).catch(() => {});
  const learning = ['learning_goal', 'resource', 'misconception'];
  const filtered = await page.evaluate((learning) => ({
    button: document.querySelector('.graph-filter-button')?.textContent,
    nodes: window.__cy.nodes().length,
    wrongMatch: window.__cy.nodes('.type-match').filter((n) => !learning.includes(n.data('type'))).length,
    matched: window.__cy.nodes('.type-match').length,
    near: window.__cy.nodes('.type-near').length,
    links: window.__cy.edges('.type-link').length,
    strayLinks: window.__cy.edges('.type-link').filter((e) => !e.source().hasClass('type-match') || !e.target().hasClass('type-match')).length,
    missedLinks: window.__cy.edges().filter((e) => e.source().hasClass('type-match') && e.target().hasClass('type-match') && !e.hasClass('type-link')).length,
    faded: window.__cy.nodes('.type-faded').length,
  }), learning);
  await page.screenshot({ path: `${OUT}/concepts-filter.png` });
  await choose('Learning');
  await choose('Knowledge');
  await new Promise((r) => setTimeout(r, 300));
  const knowledge = await page.evaluate((learning) => ({
    matched: window.__cy.nodes('.type-match').length,
    learningMatched: window.__cy.nodes('.type-match').filter((n) => learning.includes(n.data('type'))).length,
  }), learning);
  await choose('Knowledge');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 300));
  const cleared = await page.evaluate(() => ({
    marked: window.__cy.elements('.type-match, .type-near, .type-link, .type-faded').length,
    expanded: document.querySelector('.graph-filter-button')?.getAttribute('aria-expanded'),
    button: document.querySelector('.graph-filter-button')?.textContent,
  }));
  if (
    opened !== 'true' ||
    menuShown !== 'visible' ||
    !found ||
    filtered.button !== 'Filter by: Learning▾' ||
    filtered.nodes !== before ||
    filtered.wrongMatch ||
    !filtered.matched ||
    filtered.near ||
    !filtered.links ||
    filtered.strayLinks ||
    filtered.missedLinks ||
    !filtered.faded ||
    !knowledge.matched ||
    knowledge.learningMatched ||
    cleared.marked ||
    cleared.expanded !== 'false' ||
    cleared.button !== 'Filter by▾'
  )
    errors.push(`the type filter: ${JSON.stringify({ opened, menuShown, found, filtered, knowledge, cleared })}`);
}

// --- The Reading menu (Decision 77): Lexend by default; OpenDyslexic redraws the map in it,
//     on its own layout, and the choice is kept; names wrap to 3 lines at most ---
{
  const fontState = () =>
    page.evaluate(() => {
      const cy = window.__cy;
      return {
        pressed: String(document.querySelector('.reading-font-opendyslexic input')?.checked),
        family: cy.nodes()[0].style('font-family'),
        positions: Object.fromEntries(cy.nodes().map((n) => [n.id(), { ...n.position() }])),
        kept: localStorage.getItem('physics-atlas-reading-font'),
      };
    });
  const pickFont = (key) => page.evaluate((k) => document.querySelector(`.reading-font-${k} input`).click(), key);
  // Zoomed out, every name that's written is readable, and nothing is italic.
  const names = await page.evaluate(() => {
    const cy = window.__cy;
    const z = cy.zoom();
    const off = ['zoom-hidden', 'zoom-past', 'layer-hidden', 'name-hidden', 'name-small', 'label-covered'];
    const written = cy.elements().filter((e) => !off.some((c) => e.hasClass(c)));
    return {
      written: written.nodes().length,
      small: written.filter((e) => e.numericStyle('font-size') * z < 11.9).map((e) => e.id()),
      italic: written.filter((e) => e.style('font-style') !== 'normal').length,
    };
  });
  if (names.written < 10 || names.small.length || names.italic) errors.push(`names on the map: ${JSON.stringify(names)}`);
  // While the map moves nothing is resized (Decision 78), so it stays fluid on a weaker
  // computer: none of its elements is restyled, and a frame stays quick at a quarter of this one's speed.
  const slow = await page.createCDPSession();
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const motion = await page.evaluate(async () => {
    const cy = window.__cy;
    const [zoom, pan] = [cy.zoom(), { ...cy.pan() }];
    const middle = { x: cy.width() / 2, y: cy.height() / 2 };
    const frame = () => new Promise(requestAnimationFrame);
    let resized = 0;
    const count = () => resized++;
    cy.on('data', count);
    const median = async (step) => {
      const times = [];
      let last = await frame();
      for (let i = 1; i <= 20; i++) {
        step(i);
        const now = await frame();
        times.push(now - last);
        last = now;
      }
      return Math.round(times.sort((a, b) => a - b)[10]);
    };
    const zooming = await median((i) => cy.zoom({ level: zoom * (1 + 0.05 * i), renderedPosition: middle }));
    const sliding = await median((i) => cy.panBy({ x: i % 10 < 5 ? 8 : -8, y: 0 }));
    const whileMoving = resized;
    await new Promise((r) => setTimeout(r, 1500));
    const atRest = resized;
    cy.off('data', count);
    cy.viewport({ zoom, pan });
    return { zooming, sliding, whileMoving, atRest };
  });
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await slow.detach();
  await new Promise((r) => setTimeout(r, 600));
  console.log('moving the map at a quarter of the speed (ms per frame):', motion);
  if (motion.whileMoving || !motion.atRest || motion.zooming > 200 || motion.sliding > 150)
    errors.push(`the map isn't fluid while it moves: ${JSON.stringify(motion)}`);
  const lexend = await fontState();
  await pickFont('opendyslexic');
  await new Promise((r) => setTimeout(r, 1200));
  const dyslexic = await fontState();
  // Every name wraps into 3 lines at most (a status line below it aside), as drawn.
  const tallNames = await page.evaluate(() => {
    const cy = window.__cy;
    cy.zoom(1.5);
    cy.edges().forEach((e) => e.numericStyle('font-size'));
    cy.forceRender();
    return cy
      .edges()
      .filter((e) => {
        const st = e._private.rstyle;
        const font = e.numericStyle('font-size');
        const extra = String(e.data('relation')).split('\n').length - 1;
        return st.labelHeight && st.labelHeight > (3 + extra) * font * 1.3;
      })
      .map((e) => e.data('relation'));
  });
  await pickFont('lexend');
  await new Promise((r) => setTimeout(r, 1200));
  const back = await fontState();
  const moved = Object.keys(lexend.positions).filter((id) => {
    const a = lexend.positions[id], b = dyslexic.positions[id];
    return b && Math.hypot(a.x - b.x, a.y - b.y) > 1;
  }).length;
  console.log('map font:', { lexend: lexend.family, dyslexic: dyslexic.family, pressed: dyslexic.pressed, moved, kept: dyslexic.kept, back: back.family, tallNames });
  if (
    !lexend.family.includes('Lexend') ||
    lexend.pressed !== 'false' ||
    !dyslexic.family.includes('OpenDyslexic') ||
    dyslexic.pressed !== 'true' ||
    dyslexic.kept !== 'opendyslexic' ||
    moved === 0 ||
    tallNames.length ||
    !back.family.includes('Lexend') ||
    back.kept !== 'lexend'
  )
    errors.push(`the map font: ${JSON.stringify({ lexend: lexend.family, dyslexic: dyslexic.family, pressed: dyslexic.pressed, moved, kept: dyslexic.kept, back: back.family, tallNames })}`);
}

// --- Fun mode: off by default; lonely concepts get speech bubbles, fluff appears,
//     and nothing on the map moves ---
await page.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));
const funControl = (text) =>
  page.evaluate((t) => [...document.querySelectorAll('.graph-control')].find((b) => b.textContent.trim() === t).click(), text);
const basePositions = () =>
  page.evaluate(() => Object.fromEntries(window.__cy.nodes().not('.fluff-layer').map((n) => [n.id(), { ...n.position() }])));
const funState = () =>
  page.evaluate(() => ({
    fluff: window.__cy.nodes('.fluff-layer').length,
    bubbles: document.querySelectorAll('.graph-bubble').length,
    legendFun: [...document.querySelectorAll('.legend-type-group-name')].some((e) => e.textContent === 'Fun'),
  }));
const funOff = await funState();
const funBefore = await basePositions();
await funControl('Fun mode');
await new Promise((r) => setTimeout(r, 500));
const funOn = await funState();
const funAfter = await basePositions();
const funMoved = Object.keys(funBefore).filter(
  (id) => Math.hypot(funAfter[id].x - funBefore[id].x, funAfter[id].y - funBefore[id].y) > 0.5,
);
await funControl('Show all concepts');
await new Promise((r) => setTimeout(r, 400));
const bubbleClicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.graph-bubble')].find((x) => !x.hidden);
  b?.click();
  return b?.textContent ?? '';
});
await page.waitForSelector('.map-card');
const bubbleCard = await page.$eval('.map-card-title', (el) => el.textContent?.trim());
await page.screenshot({ path: `${OUT}/fun-mode.png` });
await funControl('Show all concepts');
await funControl('Fun mode');
await new Promise((r) => setTimeout(r, 400));
const funOffAgain = await funState();
console.log('fun mode:', { funOff, funOn, moved: funMoved.length, bubbleClicked, bubbleCard, funOffAgain });
if (funOff.fluff || funOff.bubbles || funOff.legendFun) errors.push(`fun mode is not off by default: ${JSON.stringify(funOff)}`);
// As many fluff concepts as the content has (Sophie adds them); the lonely bubbles are the map's own.
const fluffCount = compiled.nodes.filter((n) => n.type === 'fluff').length;
if (funOn.fluff !== fluffCount || funOn.bubbles !== 5 || !funOn.legendFun)
  errors.push(`fun mode should show ${fluffCount} fluff concepts, 5 lonely bubbles and the Fun legend: ${JSON.stringify(funOn)}`);
if (funMoved.length) errors.push(`fun mode moved ${funMoved.length} confirmed concepts`);
if (!bubbleClicked.startsWith(`${bubbleCard}:`)) errors.push(`a bubble ("${bubbleClicked}") opened "${bubbleCard}"`);
if (funOffAgain.fluff || funOffAgain.bubbles) errors.push(`turning fun mode off left ${JSON.stringify(funOffAgain)}`);

// --- Concept learning flow: goal path over strict prerequisites + progress ---
await page.goto(`${URL}/?mode=concepts&goal=lg_pt_3`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.concept-path-step');
const conceptSteps = await page.$$eval('.concept-path-step', (els) => els.length);
const conceptGoalMarked = await page.evaluate(() => window.__cy.$id('lg_pt_3').hasClass('goal-node'));
console.log(`concept path lg_pt_3: ${conceptSteps} steps, goal marked: ${conceptGoalMarked}`);
if (conceptSteps !== goalPath.length) errors.push(`expected ${goalPath.length} concept path steps, got ${conceptSteps}`);
if (!conceptGoalMarked) errors.push('lg_pt_3 is not marked as the goal node');
await page.click('.concept-path-step input[type=checkbox]');
await new Promise((r) => setTimeout(r, 250));
const conceptProgress = await page.evaluate(() => localStorage.getItem('physics-atlas-progress-v1') ?? '');
console.log(`concept progress key stored (concept:${goalPath[0]}):`, conceptProgress.includes(`"concept:${goalPath[0]}"`));
if (!conceptProgress.includes(`"concept:${goalPath[0]}"`))
  errors.push(`ticking the first concept step did not store concept:${goalPath[0]}`);
await page.screenshot({ path: `${OUT}/concepts-goal.png` });

// The map's two arrangements (Decision 47): Even moves the map, Clustered brings it back.
// With the clustered one switched off (CLUSTERED_LAYOUT), there is no switch to try.
await page.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
if (!(await page.$('[aria-label="Arrangement of the map"]'))) {
  console.log('arrangement switch: off (CLUSTERED_LAYOUT) — the map shows Even only');
} else {
  const where = () => page.evaluate(() => Object.fromEntries(window.__cy.nodes().map((n) => [n.id(), { ...n.position() }])));
  const pick = (label) =>
    page.evaluate((l) => [...document.querySelectorAll('.graph-control')].find((b) => b.textContent.trim() === l)?.click(), label);
  const pressed = (label) =>
    page.evaluate((l) => [...document.querySelectorAll('.graph-control')].find((b) => b.textContent.trim() === l)?.getAttribute('aria-pressed'), label);
  const before = await where();
  await pick('Even');
  await new Promise((r) => setTimeout(r, 1200));
  const even = await where();
  const moved = Object.keys(before).filter((id) => Math.hypot(before[id].x - even[id].x, before[id].y - even[id].y) > 1).length;
  console.log(`arrangement Even: ${moved} concepts moved, pressed ${await pressed('Even')}`);
  if (moved === 0 || (await pressed('Even')) !== 'true') errors.push('"Even" did not change the arrangement');
  await pick('Clustered');
  await new Promise((r) => setTimeout(r, 1200));
  const back = await where();
  const off = Object.keys(before).filter((id) => Math.hypot(before[id].x - back[id].x, before[id].y - back[id].y) > 1).length;
  if (off > 0) errors.push(`"Clustered" left ${off} concepts away from the clustered arrangement`);
  await page.evaluate(() => localStorage.removeItem('physics-atlas-arrangement-v1'));
}

// A goal's path (`?goal=`) for a goal that is "a learning goal of" a concept:
// the concept is on its path (read backwards), so the path is more than the goal.
const goalOf = compiled.edges.find((e) => e.relationship.trim().toLowerCase() === 'is a learning goal of' && serious.has(e.source));
if (goalOf) {
  await page.goto(`${URL}/?mode=concepts&goal=${goalOf.source}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.concept-path-step');
  const steps = await page.$$eval('.concept-path-step', (els) => els.length);
  const onPath = await page.evaluate((id) => window.__cy.$id(id).hasClass('path-node'), goalOf.target);
  console.log(`show path to ${goalOf.source}: ${steps} steps, ${goalOf.target} on it: ${onPath}`);
  if (steps < 2 || !onPath) errors.push(`the path to ${goalOf.source} left out ${goalOf.target}`);
}

// --- Community preview, Phase 1: proposed layer from the sample fixtures ---
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const confirmedPositions = () =>
  page.evaluate(() =>
    Object.fromEntries(window.__cy.nodes().not('.overlay').map((n) => [n.id(), { ...n.position() }])),
  );
// Clicks a map control by its text; returns its aria-pressed once React has re-rendered.
const clickControl = (text) =>
  page.evaluate(async (t) => {
    const find = () => [...document.querySelectorAll('.graph-control')].find((el) => el.textContent.trim() === t);
    find()?.click();
    await new Promise((r) => setTimeout(r, 100));
    return find()?.getAttribute('aria-pressed');
  }, text);

// The confirmed layout ships with the build: it's in place at once and no
// search runs in the browser. Then the same map with proposals.
await page.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
const layoutAtLoad = await confirmedPositions();
await wait(1500);
const layoutBefore = await confirmedPositions();
const searched = Object.keys(layoutAtLoad).filter(
  (id) => Math.hypot(layoutAtLoad[id].x - layoutBefore[id].x, layoutAtLoad[id].y - layoutBefore[id].y) > 0.5,
);
if (searched.length)
  errors.push(`the shipped layout wasn't used — ${searched.length} concepts moved after load (npm run build:content?)`);
await page.goto(`${URL}/?mode=concepts&community=1`, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cy?.nodes('.overlay').length > 0, { timeout: 10000 });
await wait(500);
const layoutAfter = await confirmedPositions();
const moved = Object.keys(layoutBefore).filter(
  (id) => !layoutAfter[id] || Math.hypot(layoutAfter[id].x - layoutBefore[id].x, layoutAfter[id].y - layoutBefore[id].y) > 0.5,
);
const layer = await page.evaluate(() => {
  const cy = window.__cy;
  return {
    nodes: cy.nodes('.overlay').map((n) => n.id()),
    edges: cy.edges('.overlay').length,
    changes: cy.nodes('.status-changes').map((n) => n.id()),
    jeansLabel: cy.$id('jeans_scale_s1').data('label'),
    url: window.location.search,
    // A proposal that depends on another one relates to its proposed concept.
    dependent: cy.edges('.overlay').some((e) => e.source().id() === 'jeans_mass_s4' && e.target().id() === 'jeans_scale_s1'),
    // An edit is drawn on the confirmed concept; its removal on the confirmed relation.
    editLabel: cy.$id('vlasov_equation').data('label'),
    removal: cy.$id('e62').hasClass('removal-proposed') && cy.$id('e62').data('relation').includes('(removal proposed)'),
    // Each proposal sits next to a confirmed concept it connects to (beside the
    // biggest, Decision 65): one of them ranks among the nearest confirmed ones (1 = the nearest).
    anchorRanks: [
      ['jeans_scale_s1', ['structure_formation']],
      ['nonlinear_growth_s2', ['zeldovich_approximation', 'structure_formation']],
      ['ultralight_bound_s3', ['wave_dark_matter']],
    ].map(([a, anchors]) => {
      const p = cy.$id(a).position();
      const d = (n) => Math.hypot(n.position().x - p.x, n.position().y - p.y);
      const nearest = cy.nodes().not('.overlay').sort((m, n) => d(m) - d(n)).map((n) => n.id());
      return Math.min(...anchors.map((b) => nearest.indexOf(b) + 1 || Infinity));
    }),
  };
});
console.log('rank of each proposal\'s anchor among the nearest confirmed concepts:', layer.anchorRanks);
if (layer.anchorRanks.some((r) => r < 1 || r > 3))
  errors.push(`a proposal was placed away from its connection (anchor ranks ${layer.anchorRanks})`);
console.log(
  `proposed layer: ${layer.nodes.length} concepts, ${layer.edges} relations, changes requested on ${layer.changes}; confirmed nodes moved: ${moved.length}`,
);
console.log('dependent proposal and edit:', { dependent: layer.dependent, editLabel: layer.editLabel, removal: layer.removal });
if (layer.nodes.length !== 4 || layer.edges !== 7)
  errors.push(`expected 4 proposed concepts / 7 relations, got ${layer.nodes.length}/${layer.edges}`);
if (!layer.dependent) errors.push('the dependent sample lost its relation to the proposal it depends on');
if (!layer.editLabel?.includes('✎ Edit proposed') || !layer.removal)
  errors.push(`the edit sample isn't marked on the map: ${layer.editLabel}, removal ${layer.removal}`);
if (layer.changes.join() !== 'ultralight_bound_s3') errors.push(`expected one proposal with changes requested, got ${layer.changes}`);
if (moved.length) errors.push(`proposals moved confirmed concepts: ${moved.slice(0, 5).join(', ')}`);
if (!layer.jeansLabel?.includes('Proposed · 1 comment')) errors.push(`proposal badge missing its GitHub review: ${layer.jeansLabel}`);
if (layer.url !== '?mode=community') errors.push(`the old community address didn't open the community view: ${layer.url}`);
await page.screenshot({ path: `${OUT}/community-layer.png` });

await page.evaluate(() => window.__cy.$id('jeans_scale_s1').emit('tap'));
await page.waitForSelector('.map-card .proposal-claim .katex', { timeout: 10000 });
const proposalCard = await page.$eval('.map-card', (el) => el.textContent ?? '');
const cardChecks = {
  proposedBy: proposalCard.includes('Proposed by Sample contributor A'),
  sentence: proposalCard.includes('Jeans scale is a condition of Structure Formation'),
  review: proposalCard.includes('Review on GitHub'),
};
console.log('proposal card:', cardChecks);
if (!Object.values(cardChecks).every(Boolean)) errors.push(`proposal card incomplete: ${JSON.stringify(cardChecks)}`);
await page.screenshot({ path: `${OUT}/community-card.png` });
await page.keyboard.press('Escape');

// The toggles change what's drawn, never the view: zoom in, then flip them all.
const viewport = () => page.evaluate(() => ({ zoom: window.__cy.zoom(), ...window.__cy.pan() }));
await wait(1000);
await page.evaluate(() => [...document.querySelectorAll('.graph-control')].find((el) => el.getAttribute('aria-label') === 'Zoom in').click());
await wait(500);
const viewBefore = await viewport();
const proposedOff = await clickControl('Show proposed');
await wait(200);
const overlayHidden = await page.evaluate(() =>
  window.__cy.elements('.overlay').every((el) => el.style('display') === 'none'),
);
await clickControl('Show proposed');
const confirmedOff = await clickControl('Show confirmed');
await wait(200);
const context = await page.evaluate(() => ({
  hiddenConfirmed: window.__cy.nodes().not('.overlay').filter((n) => n.style('display') === 'none').length,
  anchorShown: window.__cy.$id('structure_formation').style('display') !== 'none',
}));
await clickControl('Show confirmed');
await clickControl('Show all concepts');
await clickControl('Show all concepts');
await wait(800);
const viewAfter = await viewport();
const viewKept =
  Math.abs(viewAfter.zoom - viewBefore.zoom) < 1e-6 && Math.hypot(viewAfter.x - viewBefore.x, viewAfter.y - viewBefore.y) < 0.5;
console.log('view kept through the toggles:', viewKept);
if (!viewKept) errors.push(`a display toggle moved the view: ${JSON.stringify(viewBefore)} → ${JSON.stringify(viewAfter)}`);
console.log('layer toggles:', { proposedOff, overlayHidden, confirmedOff, ...context });
if (proposedOff !== 'false' || !overlayHidden) errors.push('"Show proposed" did not hide the proposed layer');
if (confirmedOff !== 'false' || context.hiddenConfirmed < 50 || !context.anchorShown)
  errors.push('"Show confirmed" did not hide confirmed concepts while keeping the ones proposals attach to');

// --- Community preview, Phase 2: the proposal editor ---
// Keyboard first (form + search alone), then the pointer (drag the ghost).
await page.evaluate(() => localStorage.removeItem('physics-atlas-proposal-drafts-v2'));
await page.goto(`${URL}/?mode=concepts&community=1`, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__cy?.nodes('.overlay').length > 0, { timeout: 10000 });
await wait(500);
const beforeDraft = await confirmedPositions();
await page.focus('.concept-propose');
await page.keyboard.press('Enter');
await page.waitForSelector('.draft-editor', { timeout: 10000 });
await wait(300);
const editorFocused = await page.evaluate(() => document.activeElement?.classList.contains('draft-card'));
await page.focus('.draft-editor input.draft-input');
await page.keyboard.type('Smoke test concept');
await page.focus('.draft-search input');
await page.keyboard.type("Zel'dovich");
await wait(150);
await page.keyboard.press('Enter');
// The ghost glides next to its connection (0.4 s), then the view frames both (0.7 s).
await wait(1600);
const keyboardDraft = await page.evaluate(() => {
  const cy = window.__cy;
  const g = cy.nodes('.draft.draft-active').first();
  const p = g.position();
  const d = (n) => Math.hypot(n.position().x - p.x, n.position().y - p.y);
  const nearest = cy.nodes().not('.overlay, .draft').sort((a, b) => d(a) - d(b)).map((n) => n.id());
  return {
    rank: nearest.indexOf('zeldovich_approximation') + 1,
    draftEdges: cy.edges('.draft').length,
    suggestions: document.querySelector('.draft-suggestions')?.textContent ?? '',
  };
});
console.log('editor, keyboard:', { editorFocused, ...keyboardDraft });
if (!editorFocused) errors.push('opening the proposal editor did not move focus into it');
if (keyboardDraft.draftEdges !== 1 || keyboardDraft.rank < 1 || keyboardDraft.rank > 3)
  errors.push(`keyboard connection did not place the draft next to it: ${JSON.stringify(keyboardDraft)}`);
if (!keyboardDraft.suggestions.includes('Near what you connected'))
  errors.push('no suggestions from what the draft is connected to');

// Pointer: bring Structure Formation into view, drag the ghost next to it.
await page.evaluate(() => {
  const cy = window.__cy;
  const p = cy.$id('structure_formation').position();
  cy.pan({ x: 250 - p.x * cy.zoom(), y: 380 - p.y * cy.zoom() });
});
await wait(200);
const drag = await page.evaluate(() => {
  const r = document.querySelector('.graph-canvas').getBoundingClientRect();
  const g = window.__cy.nodes('.draft.draft-active').first().renderedPosition();
  return { x: r.x + g.x, y: r.y + g.y, tx: r.x + 330, ty: r.y + 470 };
});
await page.mouse.move(drag.x, drag.y);
await page.mouse.down();
for (let i = 1; i <= 15; i++) {
  await page.mouse.move(drag.x + ((drag.tx - drag.x) * i) / 15, drag.y + ((drag.ty - drag.y) * i) / 15);
  await wait(16);
}
await page.mouse.up();
await wait(400);
const offered = await page.$$eval('.draft-suggestion', (b) => b.map((x) => x.textContent.trim()));
await page.evaluate(() => [...document.querySelectorAll('.draft-suggestion')].find((b) => b.textContent.includes('Structure Formation'))?.click());
await wait(200);
await page.evaluate(() => window.__cy.$id('structure_formation').emit('tap'));
await wait(300);
const pointerDraft = await page.evaluate(() => ({
  relations: document.querySelectorAll('.draft-relation .draft-sentence').length,
  duplicate: [...document.querySelectorAll('.draft-warning')].some((w) => w.textContent.includes('already added this relation')),
  ghostLabel: window.__cy.nodes('.draft.draft-active').first().data('label'),
}));
const afterDraft = await confirmedPositions();
const movedByDraft = Object.keys(beforeDraft).filter(
  (id) => Math.hypot(afterDraft[id].x - beforeDraft[id].x, afterDraft[id].y - beforeDraft[id].y) > 0.5,
);
console.log('editor, pointer:', { offered, ...pointerDraft, confirmedMoved: movedByDraft.length });
if (!offered.some((o) => o.includes('Structure Formation'))) errors.push('dragging the draft next to Structure Formation did not offer it');
if (pointerDraft.relations !== 3 || !pointerDraft.duplicate) errors.push(`expected 3 relations and a duplicate warning: ${JSON.stringify(pointerDraft)}`);
if (movedByDraft.length) errors.push(`drafting moved confirmed concepts: ${movedByDraft.slice(0, 5).join(', ')}`);
await page.screenshot({ path: `${OUT}/community-draft.png` });

await page.evaluate(() => [...document.querySelectorAll('.draft-footer .draft-button')].find((b) => b.textContent.startsWith('Close')).click());
await wait(300);
const closed = await page.evaluate(() => ({
  ghostGone: window.__cy.nodes('.draft.draft-active').first().empty(),
  focusOnButton: document.activeElement?.classList.contains('concept-propose'),
  button: document.querySelector('.concept-propose')?.textContent,
}));
console.log('editor closed:', closed);
if (!closed.ghostGone || !closed.focusOnButton || !closed.button?.includes('Continue'))
  errors.push(`closing the editor: ${JSON.stringify(closed)}`);

// Several drafts: a second concept that relates to the first depends on it,
// and discarding the first removes that relation.
await page.click('.concept-propose');
await page.waitForSelector('.draft-editor');
await wait(300);
const firstGhost = await page.evaluate(() => window.__cy.nodes('.draft').map((n) => n.id())[0]);
await page.evaluate(() => [...document.querySelectorAll('.draft-chip-add')][0].click());
await wait(400);
await page.focus('.draft-editor input.draft-input');
await page.keyboard.type('Smoke dependent');
await page.evaluate((id) => window.__cy.$id(id).emit('tap'), firstGhost);
await wait(1600);
const dependent = await page.evaluate(() => ({
  ghosts: window.__cy.nodes('.draft').length,
  between: window.__cy.edges('.draft').filter((e) => e.source().hasClass('draft') && e.target().hasClass('draft')).length,
  deps: document.querySelector('.draft-deps')?.textContent ?? '',
}));
await page.evaluate(() => [...document.querySelectorAll('.draft-chip')].find((b) => b.textContent.includes('Smoke test concept')).click());
await wait(300);
await page.evaluate(() => [...document.querySelectorAll('.draft-footer .draft-button')].find((b) => b.textContent.startsWith('Discard')).click());
await wait(100);
await page.click('.draft-button-danger');
await wait(600);
const afterDiscard = await page.evaluate(() => ({
  ghosts: window.__cy.nodes('.draft').length,
  draftEdges: window.__cy.edges('.draft').length,
  status: document.querySelector('.draft-status')?.textContent ?? '',
}));
console.log('two drafts:', dependent, 'after discarding the first:', afterDiscard);
if (dependent.ghosts !== 2 || dependent.between !== 1 || !dependent.deps.includes('Add Smoke test concept'))
  errors.push(`a relation between two drafts didn't make a dependency: ${JSON.stringify(dependent)}`);
if (afterDiscard.ghosts !== 1 || afterDiscard.draftEdges !== 0 || !afterDiscard.status.includes('Removed 1 relation'))
  errors.push(`discarding a draft didn't remove the relation into it: ${JSON.stringify(afterDiscard)}`);

// Editing a confirmed concept: the same form, filled in; the concept previews the edit.
await page.evaluate(() => [...document.querySelectorAll('.draft-footer .draft-button')].find((b) => b.textContent.startsWith('Close')).click());
await wait(300);
await page.evaluate(() => window.__cy.$id('kinetic_theory').emit('tap'));
await page.waitForSelector('.map-card-edit', { timeout: 10000 });
await page.click('.map-card-edit');
await page.waitForSelector('.draft-editor');
await wait(400);
const editForm = await page.evaluate(() => ({
  title: document.querySelector('.draft-editor .map-card-title')?.textContent ?? '',
  name: document.querySelector('.draft-editor input.draft-input')?.value ?? '',
  subject: window.__cy.$id('kinetic_theory').hasClass('draft-subject'),
  existing: document.querySelectorAll('.draft-existing-list li').length,
}));
console.log('edit form:', editForm);
if (!editForm.title.includes('Propose an edit: Kinetic theory') || editForm.name !== 'Kinetic theory' || !editForm.subject)
  errors.push(`editing a concept: ${JSON.stringify(editForm)}`);
await page.evaluate(() => [...document.querySelectorAll('.draft-footer .draft-button')].find((b) => b.textContent.startsWith('Close')).click());
await page.evaluate(() => localStorage.removeItem('physics-atlas-proposal-drafts-v2'));

// --- Community, Phase 3: sign in and submit, against a simulated backend ---
// The dev server has no /api (that runs on Cloudflare), so the page answers
// it here; server/api.test.ts covers the backend itself.
const noBackend = await page.evaluate(async () => {
  await new Promise((r) => setTimeout(r, 300));
  return document.querySelector('.community-account')?.textContent ?? '';
});
const p3 = await browser.newPage();
await p3.setViewport({ width: 1440, height: 900 });
const sim = { user: null, proposals: [], submitted: null };
await p3.setRequestInterception(true);
p3.on('request', (req) => {
  const u = new globalThis.URL(req.url());
  if (!u.pathname.startsWith('/api/')) return req.continue();
  const reply = (data, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(data) });
  if (u.pathname === '/api/me') return reply({ configured: true, user: sim.user, invited: true });
  if (u.pathname === '/api/proposals' && req.method() === 'GET') return reply({ proposals: sim.proposals });
  if (u.pathname === '/api/proposals' && req.method() === 'POST') {
    sim.submitted = JSON.parse(req.postData());
    const pr = { number: 12, url: 'https://github.com/example/atlas-test/pull/12' };
    sim.proposals = [{ ...sim.submitted.proposal, author: { name: 'Ada L', handle: 'ada' }, pr }];
    return reply(pr, 201);
  }
  return reply({ error: 'Not found' }, 404);
});
await p3.evaluateOnNewDocument(() => localStorage.removeItem('physics-atlas-proposal-drafts-v2'));
await p3.goto(`${URL}/?mode=community`, { waitUntil: 'networkidle0' });
await p3.waitForSelector('.community-signin', { timeout: 10000 });
const signInHref = await p3.$eval('.community-signin', (a) => a.getAttribute('href'));
sim.user = { login: 'ada', id: 42, name: 'Ada L' };
await p3.reload({ waitUntil: 'networkidle0' });
await p3.waitForSelector('.community-account');
await p3.click('.concept-propose');
await p3.waitForSelector('.draft-editor');
const p3ids = await p3.$$eval('.draft-editor [id]', (els) => els.map((e) => e.id));
const p3field = (end) => p3ids.find((i) => i.endsWith('-' + end) && !i.endsWith('h-' + end));
await p3.type(`[id="${p3field('label')}"]`, 'Smoke submitted concept');
await p3.select(`[id="${p3field('type')}"]`, 'property');
await p3.type(`[id="${p3field('description')}"]`, 'Sample: a smoke-test concept.');
await p3.focus('.draft-search input');
await p3.keyboard.type('Structure Form');
await wait(150);
await p3.keyboard.press('Enter');
await wait(1600);
await p3.evaluate(() => [...document.querySelectorAll('.draft-footer button')].find((b) => b.textContent.includes('Submit as a pull request'))?.click());
await wait(1500);
const submitted = await p3.evaluate(() => ({
  editorOpen: Boolean(document.querySelector('.draft-editor')),
  proposals: window.__cy.nodes('.overlay').map((n) => n.data('label')),
  account: document.querySelector('.community-account')?.textContent ?? '',
}));
console.log('phase 3 (simulated backend):', {
  noBackend: noBackend.includes('sample'),
  signInHref,
  sent: sim.submitted?.proposal.title,
  ...submitted,
});
if (!noBackend.includes('sample')) errors.push('without a backend the community view should say it shows sample proposals');
if (signInHref !== '/api/auth/login?return=%2F%3Fmode%3Dcommunity') errors.push(`sign-in link: ${signInHref}`);
if (sim.submitted?.proposal.title !== 'Add Smoke submitted concept') errors.push('the submitted proposal did not reach the backend');
if (submitted.editorOpen || !submitted.proposals.some((l) => l.startsWith('Smoke submitted concept')) || !submitted.account.includes('#12'))
  errors.push(`after submitting: ${JSON.stringify(submitted)}`);
await p3.close();

// --- Atlas pages: a page per concept, reached from the card, read in order ---
const p4 = await browser.newPage();
p4.on('pageerror', (e) => errors.push(`atlas pages: ${e.message}`));
await p4.setViewport({ width: 1440, height: 900 });
await p4.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
await p4.evaluate(() => window.__cy.$id('einstein_eq').emit('tap'));
await wait(800);
await p4.click('.map-card-page');
await p4.waitForSelector('.atlas-page h1');
await wait(300);
const pageState = () =>
  p4.evaluate(() => ({
    url: location.search,
    title: document.title,
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
    focused: document.activeElement?.id,
    current: document.querySelector('.atlas-sidebar [aria-current="page"]')?.textContent.trim(),
  }));
const fromCard = await pageState();
await p4.click('.atlas-pagenav a[rel="next"]');
await wait(300);
const afterNext = await pageState();
await p4.click('input[name="atlas-view"][value="neighbours"]');
await wait(150);
const neighbourLinks = await p4.$$eval('.atlas-neighbours a', (as) => as.length);
console.log('atlas pages:', { fromCard, afterNext: afterNext.url, neighbourLinks });
if (fromCard.url !== '?mode=page&concept=einstein_eq' || fromCard.h1.length !== 1 || fromCard.h1[0] !== 'Einstein Field Equations')
  errors.push(`the card's page link: ${JSON.stringify(fromCard)}`);
if (!fromCard.title.startsWith('Einstein Field Equations —') || !fromCard.current?.endsWith('Einstein Field Equations'))
  errors.push(`the page's title or contents marker: ${JSON.stringify(fromCard)}`);
if (afterNext.url === fromCard.url || afterNext.focused !== 'atlas-page-title')
  errors.push(`Next didn't move to a new page with focus on its heading: ${JSON.stringify(afterNext)}`);

// Writing a page happens on the page (Decision 49): "Edit this page" opens its depths in an
// edit draft, and "Review and submit" opens that draft in the Community view's editor.
{
  await page.evaluate(() => localStorage.removeItem('physics-atlas-proposal-drafts-v2'));
  await page.goto(`${URL}/?mode=page&concept=einstein_eq`, { waitUntil: 'networkidle0' });
  const press = (scope, label) =>
    page.evaluate((s, l) => [...document.querySelectorAll(`${s} .draft-button`)].find((b) => b.textContent.includes(l))?.click(), scope, label);
  await press('.atlas-page', 'Edit this page');
  await page.waitForSelector('.atlas-page-editor textarea');
  await page.type('.atlas-page-editor textarea', 'Smoke: a sentence on the page.');
  await press('.atlas-page-editor', 'Review and submit');
  await page.waitForSelector('.draft-editor', { timeout: 10000 });
  const reviewed = await page.evaluate(() => ({
    search: window.location.search,
    title: document.querySelector('.draft-editor .map-card-title')?.textContent,
    pageNote: document.querySelector('.draft-page-note')?.textContent ?? '',
    claim: [...document.querySelectorAll('.draft-editor .block-heading')].some((h) => /claim/i.test(h.textContent)),
  }));
  console.log('page editing → review:', reviewed);
  if (reviewed.search !== '?mode=community' || reviewed.title !== 'Propose an edit: Einstein Field Equations' || !reviewed.pageNote.includes('one depth'))
    errors.push(`the page's "Review and submit" didn't open its draft: ${JSON.stringify(reviewed)}`);
  if (reviewed.claim) errors.push('the editor still has a claim section');
  await page.evaluate(() => localStorage.removeItem('physics-atlas-proposal-drafts-v2'));
}

// Other tabs were opened above: a background tab draws no frames, and a click waits for one.
await page.bringToFront();

// The atlas guide (Decision 53), linked from the header in place of the map guide's button.
await page.goto(`${URL}/?mode=concepts`, { waitUntil: 'networkidle0' });
await page.click('.map-hint-toggle');
await page.waitForSelector('.atlas-guide h1');
const guidePage = await page.evaluate(() => ({ search: location.search, sections: document.querySelectorAll('.atlas-guide h2').length }));
if (guidePage.search !== '?mode=guide' || guidePage.sections < 2) errors.push(`the atlas guide didn't open: ${JSON.stringify(guidePage)}`);

// The privacy notice (Decision 51), in English and German, linked from the header.
{
  await page.goto(`${URL}/`, { waitUntil: 'networkidle0' });
  await page.click('.header-privacy');
  await page.waitForSelector('.privacy-notice h1');
  const en = await page.evaluate(() => ({ search: location.search, h1: document.querySelector('.privacy-notice h1')?.textContent, lang: document.querySelector('.privacy-notice')?.lang }));
  await page.click('.privacy-lang a');
  await page.waitForFunction(() => document.querySelector('.privacy-notice')?.lang === 'de');
  const de = await page.evaluate(() => ({ search: location.search, h1: document.querySelector('.privacy-notice h1')?.textContent, focused: document.activeElement?.id }));
  console.log('privacy:', { en, de });
  if (en.search !== '?mode=privacy' || en.h1 !== 'Privacy' || en.lang !== 'en') errors.push(`the privacy notice: ${JSON.stringify(en)}`);
  if (de.search !== '?mode=privacy&lang=de' || de.h1 !== 'Datenschutzerklärung' || de.focused !== 'privacy-title')
    errors.push(`the German privacy notice: ${JSON.stringify(de)}`);
}

// A saved personal map (Decision 50, Phase 2), served by a stand-in for the maps
// backend: its map and pages, its panel (add an atlas concept, members), My maps.
{
  const pm = await browser.newPage();
  await pm.setViewport({ width: 1440, height: 900 });
  const sample = {
    id: 'sample-map',
    title: 'Sample course map',
    refs: ['diff_geometry', 'tangent_space', 'tangent_vector', 'parallel_transport', 'lg_pt_3'],
    nodes: [{ id: 'sample_week_1_goal', type: 'learning_goal', label: 'Sample week 1 goal', importance: 6, generality: 3, tags: { semantic: ['Kinematic'] }, attrs: { description: 'Sample.' } }],
    edges: [{ id: 'sample_course_e1', source: 'sample_week_1_goal', target: 'tangent_vector', relationship: 'is a learning goal of' }],
    pages: { sample_week_1_goal: ['Sample page.\n\n## Before the session\n\nSample: read the page on [[tangent_vector]].'] },
  };
  const comment = (id, anchor, body) => ({ id, threadId: null, anchor, author: 'sample-editor', body, createdAt: new Date().toISOString(), editedAt: null, resolvedAt: null, resolvedBy: null });
  const sim = {
    saved: { map: sample, revision: 0, role: 'owner', link: 'sample-share-token-0001', members: [{ login: 'sample-owner', role: 'owner' }, { login: 'sample-editor', role: 'editor' }] },
    saves: [],
    comments: [comment('c1', 'node:tangent_vector', 'Sample question about $v^\\mu$?')],
    posts: [],
  };
  await pm.setRequestInterception(true);
  pm.on('request', (req) => {
    const u = new globalThis.URL(req.url());
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const reply = (data, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (u.pathname === '/api/me') return reply({ configured: true, user: { login: 'sample-owner', id: 1, name: 'Sample owner' }, invited: false, maps: true, canMakeMaps: true });
    if (u.pathname === '/api/maps')
      return reply({
        maps: [
          { id: 'sample-map', title: sample.title, role: 'owner', updatedAt: '2026-11-21T10:00:00Z', owner: 'sample-owner', concepts: 6, members: 2 },
          { id: 'sample-shared-map', title: 'Sample shared map', role: 'editor', updatedAt: new Date().toISOString(), owner: 'sample-editor', concepts: 1, members: 3 },
        ],
      });
    if (u.pathname === '/api/maps/sample-map') return reply(sim.saved);
    if (u.pathname === '/api/maps/sample-map/save' && req.method() === 'POST') {
      const body = JSON.parse(req.postData());
      sim.saves.push(body);
      // Each change written whole or removed, as the server does (src/maps/items.ts).
      const m = structuredClone(sim.saved.map);
      const list = { node: 'nodes', edge: 'edges', goal: 'courseGoals' };
      for (const c of body.changes) {
        if (c.kind === 'ref') m.refs = c.body ? [...new Set([...m.refs, c.id])] : m.refs.filter((x) => x !== c.id);
        else if (c.kind === 'page') {
          m.pages = { ...m.pages };
          if (c.body) m.pages[c.id] = c.body;
          else delete m.pages[c.id];
        } else {
          const key = list[c.kind];
          m[key] = [...(m[key] ?? []).filter((x) => x.id !== c.id), ...(c.body ? [c.body] : [])];
        }
      }
      sim.saved = { ...sim.saved, revision: sim.saved.revision + 1, map: m };
      return reply(sim.saved);
    }
    // Comments (Phase 3): a thread to start with; new ones and replies kept here.
    if (u.pathname === '/api/maps/sample-map/comments') {
      if (req.method() === 'POST') {
        const body = JSON.parse(req.postData());
        sim.posts.push(body);
        const thread = body.thread ? sim.comments.find((c) => c.id === body.thread) : null;
        if (thread) thread.resolvedAt = null;
        sim.comments.push({ ...comment(`c${sim.comments.length + 1}`, thread ? thread.anchor : body.anchor, body.body), threadId: body.thread ?? null, author: 'sample-owner' });
      }
      return reply({ comments: sim.comments });
    }
    if (u.pathname === '/api/maps/sample-map/link') {
      sim.saved = { ...sim.saved, link: req.method() === 'POST' ? 'sample-share-token-0001' : null };
      return reply(sim.saved);
    }
    const resolving = /^\/api\/maps\/sample-map\/comments\/(\w+)\/resolve$/.exec(u.pathname);
    if (resolving) {
      const resolved = JSON.parse(req.postData()).resolved;
      Object.assign(sim.comments.find((c) => c.id === resolving[1]), { resolvedAt: resolved ? new Date().toISOString() : null, resolvedBy: resolved ? 'sample-owner' : null });
      return reply({ comments: sim.comments });
    }
    return reply({ error: 'Not found' }, 404);
  });
  await pm.goto(`${URL}/?mode=map&map=sample-map`, { waitUntil: 'networkidle0' });
  await pm.waitForFunction(() => window.__cy && window.__cy.nodes().length > 0);
  await pm.evaluate(() => window.__cy.$id('tangent_vector').emit('tap'));
  await pm.waitForSelector('.map-card .concept-from-atlas');
  const onMap = await pm.evaluate(() => ({
    nodes: window.__cy.nodes().length,
    h1: document.querySelector('h1')?.textContent,
    pageLink: document.querySelector('.map-card-page')?.getAttribute('href'),
  }));
  await pm.click('.map-card-page');
  await pm.waitForSelector('.atlas-page .concept-from-atlas');
  const onPage = await pm.evaluate(() => ({
    links: [...document.querySelectorAll('.atlas-page a[href^="?"]')].map((a) => a.getAttribute('href')),
  }));
  await pm.goto(`${URL}/?mode=map&map=sample-map&view=pages&concept=sample_week_1_goal`, { waitUntil: 'networkidle0' });
  await pm.waitForSelector('.atlas-page h1');
  const ownPage = await pm.evaluate(() => ({
    written: [...document.querySelectorAll('.atlas-page h2')].some((h) => h.textContent === 'Before the session'),
  }));
  // Where the map leaves off (Decision 60): stubs to the atlas's other relations; one opens its concept there.
  await pm.goto(`${URL}/?mode=map&map=sample-map`, { waitUntil: 'networkidle0' });
  await pm.waitForFunction(() => window.__cy && window.__cy.nodes().length === 6);
  await pm.waitForFunction(() => document.querySelectorAll('.graph-exit:not([hidden])').length > 0, { timeout: 5000 }).catch(() => {});
  const exitsShown = await pm.evaluate(() => ({
    total: document.querySelectorAll('.graph-exit').length,
    shown: document.querySelectorAll('.graph-exit:not([hidden])').length,
    toggle: [...document.querySelectorAll('.graph-controls button')].find((b) => b.textContent === 'Atlas connections')?.getAttribute('aria-pressed'),
    first: document.querySelector('.graph-exit:not([hidden]):not(.graph-exit-more)')?.getAttribute('aria-label'),
  }));
  await pm.screenshot({ path: `${OUT}/map-exits.png` });
  await pm.evaluate(() => document.querySelector('.graph-exit:not([hidden]):not(.graph-exit-more)')?.click());
  await pm.waitForFunction(() => !location.search.includes('mode=map'), { timeout: 5000 }).catch(() => {});
  await pm.waitForSelector('.map-card-title', { timeout: 5000 }).catch(() => {});
  const exitOpened = await pm.evaluate(() => ({ search: location.search, card: document.querySelector('.map-card-title')?.textContent?.trim() }));
  if (!exitsShown.total || !exitsShown.shown || exitsShown.toggle !== 'true' || !exitOpened.card || !exitsShown.first?.startsWith(`${exitOpened.card}, related to`) || exitOpened.search.includes('mode=map'))
    errors.push(`stubs to the atlas: ${JSON.stringify({ exitsShown, exitOpened })}`);

  // The panel: add an atlas concept by search; it's saved against the revision the map was opened at.
  await pm.goto(`${URL}/?mode=map&map=sample-map`, { waitUntil: 'networkidle0' });
  await pm.waitForFunction(() => window.__cy && window.__cy.nodes().length === 6);
  await pm.click('.map-bar-panel');
  await pm.waitForSelector('.map-panel [role="combobox"]');
  const panel = await pm.evaluate(() => ({
    expanded: document.querySelector('.map-bar-panel')?.getAttribute('aria-expanded'),
    refs: document.querySelectorAll('.map-panel-part:nth-child(2) .map-panel-list li').length,
    members: [...document.querySelectorAll('.map-panel-part:nth-child(3) .map-panel-list li')].map((li) => li.textContent),
    removable: document.querySelectorAll('[aria-label^="Remove "]').length,
  }));
  await pm.screenshot({ path: `${OUT}/map-panel.png` });
  await pm.type('.map-panel [role="combobox"]', 'Four-velocity');
  await pm.keyboard.press('Enter');
  await pm.waitForFunction(() => window.__cy.nodes().length === 7, { timeout: 10000 });
  const added = await pm.evaluate(() => ({ status: document.querySelector('.map-panel [role="status"]')?.textContent, onMap: Boolean(window.__cy.$id('four_velocity').length) }));
  // Comments: comment mode — marks on the map; a click on a concept points a new comment at it, here at one
  // of its parts; a reply and resolve, by keyboard, right in the panel beside the map.
  await pm.focus('.map-bar-comments');
  await pm.keyboard.press('Enter');
  await pm.waitForSelector('.comments-side .comments-thread');
  await pm.waitForSelector('.graph-mark:not([hidden])', { timeout: 10000 }).catch(() => {});
  const comments0 = await pm.evaluate(() => ({
    button: document.querySelector('.map-bar-comments')?.textContent,
    pressed: document.querySelector('.map-bar-comments')?.getAttribute('aria-pressed'),
    about: document.querySelector('.comments-about')?.textContent,
    maths: Boolean(document.querySelector('.comments-entry .katex')),
    live: Boolean(document.querySelector('.map-bar [role="status"]')),
    marks: [...document.querySelectorAll('.graph-mark')].map((m) => m.getAttribute('aria-label')),
  }));
  await pm.evaluate(() => window.__cy.$id('tangent_space').emit('tap'));
  await pm.waitForFunction(() => document.querySelector('.comments-form select')?.value === 'node:tangent_space', { timeout: 5000 }).catch(() => {});
  const picked = await pm.evaluate(() => ({
    on: document.querySelector('.comments-form select')?.value,
    heading: document.querySelector('.comments-form-heading')?.textContent,
    cardOpened: Boolean(document.querySelector('.map-card .map-card-title')),
  }));
  await pm.select('.comments-form select:nth-of-type(2)', 'description');
  await pm.type('.comments-form textarea', 'Sample: a note on its description.');
  await pm.focus('.comments-form button[type="submit"]');
  await pm.keyboard.press('Enter');
  await pm.waitForFunction(() => document.querySelectorAll('.graph-mark').length === 2, { timeout: 10000 }).catch(() => {});
  const marksAfter = await pm.evaluate(() => document.querySelectorAll('.graph-mark').length);
  await pm.type('.comments-thread .comments-reply textarea', 'Sample reply.');
  await pm.focus('.comments-thread .comments-reply button[type="submit"]');
  await pm.keyboard.press('Enter');
  await pm.waitForFunction(() => document.querySelectorAll('.comments-thread .comments-entry').length === 2);
  const resolveButton = await pm.waitForSelector('.comments-thread .comments-reply button[type="button"]');
  await resolveButton.focus();
  await pm.keyboard.press('Enter');
  await pm.waitForFunction(() => document.querySelector('.comments-side [role="status"]')?.textContent === 'Resolved the thread.');
  await pm.click('.comments-filter input[type="checkbox"]');
  const comments1 = await pm.evaluate(() => ({
    status: document.querySelector('.comments-side [role="status"]')?.textContent,
    heading: document.querySelector('.comments-side h2')?.textContent,
    shown: document.querySelectorAll('.comments-side .comments-thread').length,
    marks: document.querySelectorAll('.graph-mark').length,
  }));
  await pm.screenshot({ path: `${OUT}/map-comments.png` });
  await pm.click('.comments-side-close');
  if (
    !comments0.button?.startsWith('Comments (1 open') ||
    comments0.pressed !== 'true' ||
    comments0.about !== 'Tangent vector (open)' ||
    !comments0.maths ||
    !comments0.live ||
    comments0.marks.length !== 1 ||
    !comments0.marks[0]?.startsWith('1 open comment on Tangent') ||
    picked.on !== 'node:tangent_space' ||
    picked.cardOpened ||
    marksAfter !== 2 ||
    JSON.stringify(sim.posts.map((p) => (p.thread ? `reply:${p.thread}` : p.anchor))) !== JSON.stringify(['node:tangent_space:description', 'reply:c2']) ||
    comments1.status !== 'Resolved the thread.' ||
    !comments1.heading?.includes('1 open') ||
    comments1.shown !== 1 ||
    comments1.marks !== 1
  )
    errors.push(`comments: ${JSON.stringify({ comments0, picked, marksAfter, comments1, posts: sim.posts })}`);

  // Course goals: make one, add a learning goal, pick it — on the map, then on the pages.
  await pm.click('.map-bar-goals');
  await pm.waitForSelector('.goals-panel');
  await pm.type('.goals-main > form textarea', 'Sample week 1');
  await pm.keyboard.press('Enter');
  // Adding learning goals: the list of all of them offers a tick each, added together.
  await pm.waitForSelector('.goals-edit button[aria-pressed]');
  await pm.click('.goals-edit button[aria-pressed]');
  await pm.waitForSelector('.goals-picking input[aria-label="Add Sample week 1 goal"]');
  await pm.click('.goals-picking input[aria-label="Add Sample week 1 goal"]');
  await pm.evaluate(() => [...document.querySelectorAll('.goals-picking-actions button')].find((b) => b.textContent === 'Add 1 learning goal')?.click());
  await pm.waitForSelector('.goals-topics button.draft-link');
  // The owner and editors don't tick goals as completed: that's for students (the shared map, below).
  await pm.click('.goals-topics button.draft-link');
  await pm.waitForFunction(() => document.querySelector('.map-card .map-card-title')?.textContent?.includes('Sample week 1 goal'), { timeout: 10000 });
  const goalsOnMap = await pm.evaluate(() => ({
    button: document.querySelector('.map-bar-goals')?.textContent,
    heading: document.querySelector('.goals-name')?.textContent,
    all: document.querySelectorAll('.goals-all li').length,
    cardTags: [...document.querySelectorAll('.map-card .concept-character')].map((s) => s.textContent).join(' | '),
    ticks: document.querySelectorAll('.goals-panel input[type="checkbox"], .goal-completed-toggle').length,
  }));
  await pm.click('.map-bar-views li:nth-child(2) a');
  await pm.waitForSelector('.atlas-page h1');
  await pm.click('.goals-topics button.draft-link');
  await pm.waitForFunction(() => document.querySelector('.atlas-page h1')?.textContent?.includes('Sample week 1 goal'), { timeout: 10000 });
  const goalSaves = sim.saves.slice(1).map((s) => s.changes.map((c) => `${c.kind}:${c.body?.goals?.join(',') ?? ''}`).join(' '));
  if (!goalsOnMap.button?.startsWith('Course goals (1)') || !goalsOnMap.heading?.startsWith('Sample week 1') || goalsOnMap.all !== 2 || goalsOnMap.cardTags !== 'Physical roleKinematic' || goalsOnMap.heading?.includes('completed') || goalsOnMap.ticks !== 0 || sim.saves.some((s) => JSON.stringify(s).includes('completed')) || JSON.stringify(goalSaves) !== JSON.stringify(['goal:', 'goal:sample_week_1_goal']))
    errors.push(`course goals: ${JSON.stringify({ goalsOnMap, goalSaves })}`);
  // Renaming a course goal: "Edit name" beside it turns the name into a wrapping field; Enter saves.
  await pm.click('.goals-rename');
  await pm.waitForSelector('.goals-item .goals-name-input');
  await pm.click('.goals-item .goals-name-input', { count: 3 });
  await pm.type('.goals-item .goals-name-input', 'Sample week 1 (kinematics)');
  await pm.keyboard.press('Enter');
  await pm.waitForFunction(() => document.querySelector('.goals-name')?.textContent?.startsWith('Sample week 1 (kinematics)'), { timeout: 10000 }).catch(() => {});
  const renamed = await pm.evaluate(() => ({
    heading: document.querySelector('.goals-name')?.textContent,
    field: Boolean(document.querySelector('.goals-item .goals-name-input')),
    newField: document.querySelector('.goals-main > form textarea')?.getAttribute('maxlength'),
  }));
  if (!renamed.heading?.startsWith('Sample week 1 (kinematics)') || renamed.field || renamed.newField !== '200')
    errors.push(`course goal rename: ${JSON.stringify(renamed)}`);
  // Signed in: the header shows who, and signing out, on every view.
  const header = await pm.evaluate(() => ({
    who: document.querySelector('.app-header .header-account-name')?.textContent,
    out: [...document.querySelectorAll('.app-header .header-account button')].map((b) => b.textContent).join(),
    signIn: Boolean(document.querySelector('.app-header .header-signin')),
  }));
  if (header.who !== '@sample-owner' || header.out !== 'Sign out' || header.signIn) errors.push(`header account: ${JSON.stringify(header)}`);

  // The editor saves a new concept into the map (Phase 2, part 2).
  await pm.click('.map-bar-goals');
  await pm.click('.map-bar-views li:nth-child(1) a');
  await pm.waitForSelector('.concept-propose');
  const proposeLabel = await pm.$eval('.concept-propose', (b) => b.textContent);
  await pm.click('.concept-propose');
  await pm.waitForSelector('.draft-editor input');
  await pm.type('.draft-editor input', 'Sample week 2 goal');
  await pm.select('.draft-editor select', 'learning_goal');
  await pm.type('.draft-editor textarea', 'Sample.');
  // Clicking a concept on the map while drafting connects it.
  await pm.evaluate(() => window.__cy.$id('tangent_vector').emit('tap'));
  const saveButton = await pm.waitForFunction(() => [...document.querySelectorAll('.draft-editor button')].find((b) => b.textContent === 'Save to the map'), { timeout: 5000 }).catch(() => null);
  const editorProblems = await pm.evaluate(() => [...document.querySelectorAll('.draft-problems li')].map((li) => li.textContent));
  if (saveButton) await saveButton.click();
  await pm.waitForFunction(() => !document.querySelector('.draft-editor'), { timeout: 10000 }).catch(() => {});
  const editorSave = sim.saves.at(-1)?.changes.map((c) => `${c.kind}:${c.body?.label ?? c.body?.target ?? ''}`);
  const afterEditor = await pm.evaluate(() => ({ nodes: window.__cy.nodes().length, editorOpen: Boolean(document.querySelector('.draft-editor')) }));
  if (proposeLabel !== '＋ Create a new concept' || !saveButton || JSON.stringify(editorSave) !== JSON.stringify(['node:Sample week 2 goal', 'edge:tangent_vector']) || afterEditor.nodes !== 8 || afterEditor.editorOpen)
    errors.push(`the map's editor: ${JSON.stringify({ proposeLabel, editorProblems, editorSave, afterEditor })}`);

  // Tags (two layers): one picked from the suggestions, a new one typed in; the draft is then discarded.
  await pm.click('.concept-propose');
  await pm.waitForSelector('.draft-editor select');
  await pm.select('.draft-editor select', 'property');
  await pm.waitForSelector('.tag-input .tag-suggestion');
  const firstSuggestion = await pm.$eval('.tag-input .tag-suggestion', (b) => b.textContent.replace('+ ', ''));
  await pm.click('.tag-input .tag-suggestion');
  await pm.type('.tag-input input', 'Sample new tag');
  await pm.keyboard.press('Enter');
  const tagged = await pm.evaluate(() => ({
    chips: [...document.querySelectorAll('.tag-input:first-of-type .tag-chip')].map((c) => c.firstChild.textContent),
    layers: [...document.querySelectorAll('.tag-input legend strong')].map((l) => l.textContent),
    suggestsUsed: [...document.querySelectorAll('.tag-input:first-of-type .tag-suggestion')].some((b) => b.textContent === '+ Kinematic'),
  }));
  await pm.evaluate(() => [...document.querySelectorAll('.draft-editor button')].find((b) => b.textContent.startsWith('Discard this draft'))?.click());
  await pm.evaluate(() => [...document.querySelectorAll('.draft-confirm button')].find((b) => b.textContent === 'Discard')?.click());
  if (
    firstSuggestion !== 'Conserved' ||
    JSON.stringify(tagged.chips) !== JSON.stringify(['Conserved', 'Sample new tag']) ||
    JSON.stringify(tagged.layers) !== JSON.stringify(['Semantic attributes', 'Mathematical and representational attributes']) ||
    !tagged.suggestsUsed
  )
    errors.push(`tags in the editor: ${JSON.stringify({ firstSuggestion, tagged })}`);

  // A page of the map's own concept is written on the page and saved through the editor; an atlas concept's isn't editable.
  const editButton = () => [...document.querySelectorAll('.atlas-page button')].find((b) => b.textContent.includes('Edit this page'));
  await pm.goto(`${URL}/?mode=map&map=sample-map&view=pages&concept=tangent_vector`, { waitUntil: 'networkidle0' });
  await pm.waitForSelector('.atlas-page h1');
  const atlasEditable = await pm.evaluate((f) => Boolean(new Function(`return (${f})()`)()), editButton.toString());
  await pm.goto(`${URL}/?mode=map&map=sample-map&view=pages&concept=sample_week_1_goal`, { waitUntil: 'networkidle0' });
  await pm.waitForSelector('.atlas-page h1');
  await pm.evaluate((f) => new Function(`return (${f})()`)()?.click(), editButton.toString());
  await pm.waitForSelector('.atlas-page-editor textarea');
  await pm.type('.atlas-page-editor textarea', ' Sample addition.');
  await pm.evaluate(() => [...document.querySelectorAll('.atlas-page-editor button')].find((b) => b.textContent === 'Review and save')?.click());
  const saveChanges = await pm.waitForFunction(() => [...document.querySelectorAll('.draft-editor button')].find((b) => b.textContent === 'Save the changes'), { timeout: 10000 }).catch(() => null);
  if (saveChanges) await saveChanges.click();
  await pm.waitForFunction(() => !document.querySelector('.draft-editor'), { timeout: 10000 }).catch(() => {});
  const pageSave = sim.saves.at(-1)?.changes.map((c) => `${c.kind}:${Array.isArray(c.body) ? c.body.join('|') : (c.body?.id ?? '')}`);
  if (atlasEditable || !saveChanges || !pageSave?.some((c) => c.startsWith('page:') && c.includes('Sample addition.')))
    errors.push(`a map page: ${JSON.stringify({ atlasEditable, saveChanges: Boolean(saveChanges), pageSave })}`);
  // Adding several from the atlas (Decision 58): the atlas takes the map's place and a click picks; a pick no
  // relation connects to the map is marked, with what would connect it, and the review offers to add that too.
  await pm.goto(`${URL}/?mode=map&map=sample-map`, { waitUntil: 'networkidle0' });
  // Under "Create a new concept": the second way to add.
  const severalButton = await pm.waitForSelector('.concept-side .concept-pick-several');
  const inMapIds = [...sim.saved.map.refs, ...sim.saved.map.nodes.map((n) => n.id)];
  await severalButton.click();
  await pm.waitForSelector('.pick-panel');
  await pm.waitForFunction((n) => window.__cy && window.__cy.nodes().length > n, {}, inMapIds.length + 10);
  const pickIds = await pm.evaluate((inMap) => {
    const cy = window.__cy;
    const has = new Set(inMap);
    const out = (n) => !has.has(n.id());
    const near = cy.$id('tangent_vector').neighborhood('node').filter(out)[0]?.id();
    const far = cy
      .nodes()
      .filter((n) => out(n) && n.id() !== near && n.neighborhood('node').every((m) => out(m) && m.id() !== near))
      .filter((n) => n.neighborhood('node').some((m) => m.neighborhood('node').some((k) => has.has(k.id()))))[0]
      ?.id();
    return { near, far };
  }, inMapIds);
  await pm.evaluate((ids) => {
    for (const id of [ids.near, ids.far, 'tangent_vector']) window.__cy.$id(id).emit('tap');
  }, pickIds);
  await pm.waitForFunction(() => document.querySelectorAll('.pick-panel .map-panel-list li').length === 2, { timeout: 5000 }).catch(() => {});
  const picking = await pm.evaluate((ids) => {
    const label = (id) => window.__cy.$id(id).data('label') ?? '';
    return {
      h1: document.querySelector('h1')?.textContent,
      news: document.querySelector('.pick-panel [role="status"]')?.textContent,
      listed: [...document.querySelectorAll('.pick-panel .map-panel-list li > span')].map((s) => s.textContent),
      near: label(ids.near).includes('✓ Picked') && !label(ids.near).includes('not connected'),
      far: label(ids.far).includes('✓ Picked · not connected'),
      inMap: label('tangent_vector').includes('In your map'),
      wouldConnect: window.__cy.nodes().some((n) => (n.data('label') ?? '').includes('Would connect')),
    };
  }, pickIds);
  await pm.screenshot({ path: `${OUT}/map-picking.png` });
  await pm.evaluate(() => [...document.querySelectorAll('.pick-panel button')].find((b) => b.textContent.startsWith('Review and add'))?.click());
  await pm.waitForSelector('.pick-fieldset');
  await pm.screenshot({ path: `${OUT}/map-picking-review.png` });
  const review = await pm.evaluate(() => ({
    legends: [...document.querySelectorAll('.pick-fieldset legend')].map((l) => l.textContent),
    checked: document.querySelector('.pick-fieldset input:checked')?.value,
    options: document.querySelectorAll('.pick-fieldset input').length,
  }));
  const savesBefore = sim.saves.length;
  await pm.evaluate(() => [...document.querySelectorAll('.pick-panel button')].find((b) => /^Add \d+ concepts$/.test(b.textContent))?.click());
  await pm.waitForFunction(() => !document.querySelector('.pick-panel'), { timeout: 10000 }).catch(() => {});
  const pickSave = sim.saves.length > savesBefore ? sim.saves.at(-1).changes.map((c) => `${c.kind}:${c.id}`) : [];
  const afterPick = await pm.evaluate(() => ({
    done: [...document.querySelectorAll('.map-bar-note')].map((p) => p.textContent).join(' '),
    nodes: window.__cy?.nodes().length,
  }));
  if (
    !pickIds.near ||
    !pickIds.far ||
    !picking.h1?.startsWith('The atlas, to pick concepts for') ||
    !picking.news?.includes('in your map already') ||
    picking.listed.length !== 2 ||
    !picking.listed[1].includes('(not connected)') ||
    !picking.near ||
    !picking.far ||
    !picking.inMap ||
    !picking.wouldConnect ||
    review.legends.length !== 1 ||
    review.checked !== 'link' ||
    review.options !== 3 ||
    pickSave.length !== 3 ||
    !pickSave.includes(`ref:${pickIds.near}`) ||
    !pickSave.includes(`ref:${pickIds.far}`) ||
    !afterPick.done.includes('Added 3 concepts') ||
    afterPick.nodes !== inMapIds.length + 3
  )
    errors.push(`adding several from the atlas: ${JSON.stringify({ pickIds, picking, review, pickSave, afterPick })}`);
  console.log('several from the atlas:', { pickIds, pickSave });

  // The share link (Phase 4): a map has one from the start; the owner and editors see it, only the owner replaces it.
  const shareView = async () => {
    await pm.goto(`${URL}/?mode=map&map=sample-map`, { waitUntil: 'networkidle0' });
    await pm.click('.map-bar-panel');
    await pm.waitForSelector('.map-panel-share input');
    return pm.evaluate(() => ({
      url: document.querySelector('.map-panel-share input').value,
      buttons: [...document.querySelectorAll('.map-panel-share button')].map((b) => b.textContent),
    }));
  };
  const ownerShare = await shareView();
  sim.saved = { ...sim.saved, role: 'editor' };
  const editorShare = await shareView();
  sim.saved = { ...sim.saved, role: 'owner' };
  if (
    !ownerShare.url.endsWith('/?mode=map#share=sample-share-token-0001') ||
    JSON.stringify(ownerShare.buttons) !== JSON.stringify(['Copy the link', 'Make a new link', 'Turn the link off']) ||
    editorShare.url !== ownerShare.url ||
    JSON.stringify(editorShare.buttons) !== JSON.stringify(['Copy the link'])
  )
    errors.push(`the share link: ${JSON.stringify({ ownerShare, editorShare })}`);
  sim.sharedMap = sim.saved.map;
  await pm.goto(`${URL}/?mode=maps`, { waitUntil: 'networkidle0' });
  await pm.waitForSelector('.maps-list a');
  const myMaps = await pm.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent,
    maps: [...document.querySelectorAll('.maps-list a')].map((a) => a.getAttribute('href')),
    create: Boolean(document.querySelector('.maps-view form')),
    header: [...document.querySelectorAll('.header-feedback')].some((a) => a.textContent === 'My maps'),
    groups: [...document.querySelectorAll('.maps-group h2')].map((h) => h.textContent),
    sharedMeta: document.querySelectorAll('.maps-group')[1]?.querySelector('.maps-row-meta')?.textContent,
  }));
  await pm.screenshot({ path: `${OUT}/my-maps.png` });
  console.log('personal map:', { onMap, onPage, ownPage, panel, saves: sim.saves, added, myMaps });
  if (onMap.nodes !== 6 || onMap.h1 !== 'Sample course map, personal map' || onMap.pageLink !== '?mode=map&map=sample-map&view=pages&concept=tangent_vector')
    errors.push(`the saved map: ${JSON.stringify(onMap)}`);
  if (onPage.links.some((h) => !h.startsWith('?mode=map&map=sample-map') && !h.startsWith('?mode=page&concept=tangent_vector')))
    errors.push(`a map page links out of the map: ${onPage.links.filter((h) => !h.startsWith('?mode=map')).join(', ')}`);
  if (!ownPage.written) errors.push(`the map's own page: ${JSON.stringify(ownPage)}`);
  if (panel.expanded !== 'true' || panel.refs !== 5 || panel.members.length !== 2 || panel.removable !== 6) errors.push(`the map's panel: ${JSON.stringify(panel)}`);
  if (JSON.stringify(sim.saves[0]) !== JSON.stringify({ base: 0, changes: [{ kind: 'ref', id: 'four_velocity', body: {} }] }) || !added.onMap || !added.status?.includes('Four-velocity'))
    errors.push(`adding an atlas concept: ${JSON.stringify({ saves: sim.saves, added })}`);
  if (
    myMaps.h1 !== 'My maps' ||
    myMaps.maps[0] !== '?mode=map&map=sample-map' ||
    !myMaps.create ||
    !myMaps.header ||
    JSON.stringify(myMaps.groups) !== JSON.stringify(['Your maps (1)', 'Shared with you (1)']) ||
    myMaps.sharedMeta !== 'Editorby @sample-editor1 concept3 membersupdated today'
  )
    errors.push(`My maps: ${JSON.stringify(myMaps)}`);
  await pm.close();

  // A student opens the share link on a phone, signed out: the map, its pages and course goals; ticks stay in the browser.
  const ps = await browser.newPage();
  await ps.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  // A fresh student: no ticks from the pages above (they share this browser's storage).
  await ps.evaluateOnNewDocument(() => localStorage.removeItem('physics-atlas-progress-v1'));
  await ps.setRequestInterception(true);
  const seen = [];
  ps.on('request', (req) => {
    // What goes over the wire: an address without its "#…", which browsers never send.
    seen.push(req.url().split('#')[0]);
    const u = new globalThis.URL(req.url());
    if (!u.pathname.startsWith('/api/')) return req.continue();
    const reply = (data, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (u.pathname === '/api/me') return reply({ configured: true, user: null, invited: false, maps: true });
    if (u.pathname === '/api/shared' && req.method() === 'POST' && JSON.parse(req.postData()).token === 'sample-share-token-0001')
      return reply({ map: sim.sharedMap, revision: 9, role: 'viewer', members: [], shared: true });
    return reply({ error: 'Not found' }, 404);
  });
  await ps.goto(`${URL}/?mode=map#share=sample-share-token-0001`, { waitUntil: 'networkidle0' });
  await ps.waitForFunction(() => window.__cy && window.__cy.nodes().length > 0, { timeout: 15000 });
  const student = await ps.evaluate(() => ({
    kind: document.querySelector('.map-bar-kind')?.textContent,
    edit: Boolean(document.querySelector('.map-bar-panel, .map-bar-comments, .concept-propose')),
    goals: document.querySelector('.map-bar-goals')?.textContent,
    wide: document.documentElement.scrollWidth,
  }));
  await ps.click('.map-bar-goals');
  await ps.waitForSelector('.goals-topics input[type="checkbox"]');
  await ps.click('.goals-topics input[type="checkbox"]');
  await ps.click('.map-bar-views li:nth-child(2) a');
  await ps.waitForSelector('.atlas-page h1');
  await ps.click('.goals-topics button.draft-link');
  await ps.waitForFunction(() => document.querySelector('.atlas-page h1')?.textContent?.includes('Sample week 1 goal'), { timeout: 10000 });
  const studentPages = await ps.evaluate(() => ({
    address: location.search + location.hash,
    links: [...document.querySelectorAll('.atlas-page a[href^="?"]')].map((a) => a.getAttribute('href')),
    ticked: localStorage.getItem('physics-atlas-progress-v1'),
  }));
  await ps.screenshot({ path: `${OUT}/shared-map-phone.png` });
  console.log('shared map:', { student, studentPages });
  if (student.kind !== 'Shared map' || student.edit || !student.goals?.startsWith('Course goals (1)') || student.wide > 390)
    errors.push(`the shared map: ${JSON.stringify(student)}`);
  // Signed out: the header offers signing in, from any view, and comes back here.
  const signIn = await ps.$eval('.app-header .header-signin', (a) => ({ text: a.textContent, href: a.getAttribute('href') })).catch(() => null);
  if (signIn?.text !== 'Sign in' || !signIn.href?.includes('mode%3Dmap')) errors.push(`header sign in: ${JSON.stringify(signIn)}`);
  if (
    studentPages.address !== '?mode=map&view=pages&concept=sample_week_1_goal#share=sample-share-token-0001' ||
    studentPages.links.some((h) => h.startsWith('?mode=map') && !h.endsWith('#share=sample-share-token-0001')) ||
    !studentPages.ticked?.includes('map:sample-map:sample_week_1_goal')
  )
    errors.push(`the shared map's pages: ${JSON.stringify(studentPages)}`);
  if (seen.some((x) => x.includes('sample-share-token'))) errors.push(`the share token reached a request address: ${seen.filter((x) => x.includes('sample-share-token')).join(', ')}`);
  await ps.close();
}
console.log('third parties contacted:', [...thirdParties]);
if (thirdParties.size) errors.push(`the site contacted third parties: ${[...thirdParties].join(', ')}`);
if (neighbourLinks === 0) errors.push("the Neighbours view lists nothing for a page that's connected");
await p4.screenshot({ path: `${OUT}/atlas-page.png` });
await p4.close();

console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(errors.length ? 1 : 0);
