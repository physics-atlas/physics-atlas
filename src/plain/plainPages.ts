// The atlas as plain text, for readers that don't run its JavaScript: AI tools,
// search engines, and anyone the map doesn't load for. Built from the same graph
// and page files as the app, by the plainPages plugin in vite.config.ts:
//   concepts/<id>.html   each concept, served at /concepts/<id>
//   concepts/<id>.md     the same as Markdown, its maths left as LaTeX
//   llms.txt, sitemap.xml
// and the list of concepts index.html carries until the map replaces it.
// A concept is written once, in the atlas pages' own Markdown (lib/pageText.ts);
// both of its files come from that. Fun mode's fluff is left out.
import katex from 'katex';
import { NODE_TYPE_LABELS } from '../data/types';
import type { ConceptGraph, EquationVariable, GraphEdge, GraphNode, NodeType } from '../data/types';
import { TAG_LAYERS } from '../data/tags';
import { resourceMeta } from '../graph/cardSections';
import { assumptionItem, assumptionsOf, buildConceptIndex, sentenceParts, splitFluff } from '../graph/concepts';
import type { ConceptIndex } from '../graph/concepts';
import { pageHref, relationHref } from '../lib/pageLinks';
import { BOX_KINDS, parsePage } from '../lib/pageText';
import type { PageBlock, PageInline } from '../lib/pageText';

const INTRO =
  'The Physics Atlas is an accessible map of physics concepts, organised as a graph: every concept is linked to what it stands on and what it leads to, by relations that read as sentences.';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const oneLine = (s: string) => s.trim().replace(/\s+/g, ' ');
const plainPath = (id: string) => `/concepts/${encodeURIComponent(id)}`;

/** A derivation may be written as a LaTeX document: its sections and \(…\), \[…\] in the pages' Markdown. */
export const fromLatexDocument = (s: string): string =>
  s
    .replace(/\\(?:sub)*section\*?\{([^}]*)\}/g, '\n#### $1\n')
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, tex: string) => `\n$$\n${tex.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, tex: string) => `$${oneLine(tex)}$`);

const variableItems = (variables: EquationVariable[] = []) =>
  variables.map((v) => `- $${v.symbol}$: ${oneLine([v.meaning, v.plain].filter(Boolean).join('. '))}`).join('\n');

const formula = (f: { equation?: string; plain?: string; variables?: EquationVariable[] }) => [
  f.equation && `$$\n${f.equation}\n$$`,
  f.plain,
  variableItems(f.variables),
];

const sentence = (e: GraphEdge, self: string, index: ConceptIndex) =>
  sentenceParts(e, index.byId)
    .map((p) => (typeof p === 'string' ? p : p.id === self ? p.label : `[[${p.id}]]`))
    .join('');

const assumptionItems = (items: ReturnType<typeof assumptionsOf>['assumes']) =>
  items
    .map((a) => {
      const name = a.node ? (a.label === a.node.label ? `[[${a.node.id}]]` : `${a.label} ([[${a.node.id}]])`) : a.label;
      return `- ${name}${a.description ? `: ${oneLine(a.description)}` : ''}`;
    })
    .join('\n');

/** Everything the atlas says about a concept, in the pages' Markdown (without its title). */
export function conceptSource(node: GraphNode, index: ConceptIndex, depths: string[] = []): string {
  const out: (string | undefined | false)[] = [];
  const section = (title: string, ...parts: (string | undefined | false)[]) => {
    if (parts.some(Boolean)) out.push(`## ${title}`, ...parts);
  };
  const domain = 'domain' in node.attrs && node.attrs.domain;
  out.push(`${NODE_TYPE_LABELS[node.type]}${domain ? ` in ${domain}` : ''}`, node.attrs.description);
  if (node.type === 'resource') {
    const { link, accessibility } = node.attrs;
    // Brackets would end the link early.
    const href = link.replace(/\(/g, '%28').replace(/\)/g, '%29');
    out.push(`[Open the resource](${href})`, resourceMeta(node.attrs), accessibility && `Accessibility: ${accessibility}`);
  }
  if (node.type === 'equation') {
    section('Equation', ...formula(node.attrs));
    section('Conditions', node.attrs.conditions.map((c) => `- ${oneLine(c)}`).join('\n'));
    section('Other forms', ...node.attrs.representations.flatMap((r) => [`### ${r.name}`, ...formula(r)]));
  }
  if (node.type === 'formalism')
    section('Formulas', ...(node.attrs.formulas ?? []).flatMap((f) => [f.name && `### ${f.name}`, ...formula(f)]));
  section('How it is written', ...(node.expressions ?? []).flatMap((x) => [x.note, ...formula({ ...x, equation: x.tex })]));

  const { assumes, assumedBy } = assumptionsOf(node.id, index);
  section('Assumes', assumptionItems(assumes));
  section('Assumed by', assumedBy.map((n) => `- [[${n.id}]]`).join('\n'));
  section(
    'Attributes',
    TAG_LAYERS.flatMap(({ key, title }) => (node.tags?.[key]?.length ? [`- ${title}: ${node.tags[key].join(', ')}`] : [])).join('\n'),
  );
  section(
    'Pictures',
    (node.figures ?? [])
      .map((f) => `- ${[f.alt, f.caption, `Credit: ${f.credit}`].flatMap((s) => (s ? [oneLine(s)] : [])).join(' — ')}`)
      .join('\n'),
  );
  depths.forEach((text, i) => section(depths.length > 1 ? `In depth, level ${i + 1}` : 'In depth', text));

  const edges = [...(index.outgoing.get(node.id) ?? []), ...(index.incoming.get(node.id) ?? []).filter((e) => e.source !== node.id)];
  section('Connections', edges.map((e) => `- ${sentence(e, node.id, index)}`).join('\n'));
  for (const e of edges) {
    if (!e.description && !e.derivation && !e.assumes?.length) continue;
    out.push(
      `### More on: ${sentence(e, node.id, index)}`,
      e.description,
      assumptionItems((e.assumes ?? []).map((a) => assumptionItem(a, index.byId))),
      e.derivation && fromLatexDocument(e.derivation),
    );
  }
  return out.flatMap((s) => (s && s.trim() ? [s.trim()] : [])).join('\n\n');
}

/** The pages' Markdown as anyone's: [[links]] become addresses, ::: blocks a bold line. */
export function toMarkdown(source: string, index: ConceptIndex, site: string): string {
  const label = (id: string) => index.byId.get(id)?.label ?? id;
  return source
    .replace(/\[\[(relation:)?([A-Za-z0-9_-]+)(?:\|([^\]\n]+))?\]\]/g, (_, relation, id: string, words?: string) =>
      relation ? `[${words ?? 'this relation'}](${site}/${relationHref(id)})` : `[${words ?? label(id)}](${site}${plainPath(id)}.md)`,
    )
    .replace(/^:::\s*([A-Za-z]+)[ \t]*(.*)$/gm, (_, kind: string, title: string) => {
      const name = BOX_KINDS[kind.toLowerCase() as keyof typeof BOX_KINDS]?.label ?? kind;
      return `**${name}${title ? `: ${title}` : ''}**\n`;
    })
    .replace(/^:::\s*$/gm, '');
}

/** The pages' Markdown as HTML. Maths is MathML, which browsers typeset without a stylesheet and screen readers read. */
export function toHtml(source: string, index: ConceptIndex): string {
  const math = (tex: string, displayMode: boolean) => katex.renderToString(tex, { displayMode, throwOnError: false, output: 'mathml' });
  const inline = (x: PageInline): string => {
    if (x.kind === 'math') return math(x.value, false);
    if (x.kind !== 'link') {
      const tag = { text: '', strong: 'strong', em: 'em', code: 'code' }[x.kind];
      return tag ? `<${tag}>${escapeHtml(x.value)}</${tag}>` : escapeHtml(x.value);
    }
    const [href, text] =
      'url' in x.to
        ? [x.to.url, x.text]
        : 'relation' in x.to
          ? [`/${relationHref(x.to.relation)}`, x.text || 'this relation']
          : [plainPath(x.to.concept), x.text || (index.byId.get(x.to.concept)?.label ?? x.to.concept)];
    return `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;
  };
  const run = (list: PageInline[]) => list.map(inline).join('');
  const block = (b: PageBlock): string => {
    switch (b.kind) {
      case 'heading':
        return `<h${b.level}>${run(b.inlines)}</h${b.level}>`;
      case 'paragraph':
        return `<p>${run(b.inlines)}</p>`;
      case 'math':
        return `<div class="maths">${math(b.tex, true)}</div>`;
      case 'list': {
        const tag = b.ordered ? 'ol' : 'ul';
        return `<${tag}>${b.items.map((i) => `<li>${run(i)}</li>`).join('')}</${tag}>`;
      }
      case 'box':
        return `<section><p><strong>${escapeHtml([BOX_KINDS[b.box].label, b.number].filter(Boolean).join(' ') + (b.title ? `: ${b.title}` : ''))}</strong></p>${b.body.map(block).join('')}</section>`;
    }
  };
  return parsePage(source).blocks.map(block).join('\n');
}

const conceptHtml = (node: GraphNode, body: string, site: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(node.label)} – Physics Atlas</title>
    <meta name="description" content="${escapeHtml(oneLine(node.attrs.description ?? '').slice(0, 300))}" />
    <link rel="canonical" href="${site}${plainPath(node.id)}" />
    <link rel="alternate" type="text/markdown" href="${plainPath(node.id)}.md" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="stylesheet" href="/plain.css" />
  </head>
  <body>
    <header><a href="/">Physics Atlas</a></header>
    <main>
      <h1>${escapeHtml(node.label)}</h1>
      <p><a class="open" href="/${escapeHtml(pageHref(node.id))}">Open in the atlas</a></p>
${body}
    </main>
    <footer><p>A plain version of this concept’s page. Also <a href="${plainPath(node.id)}.md">as Markdown</a>.</p></footer>
  </body>
</html>
`;

export interface PlainSite {
  /** File name in the built site → its text */
  files: Record<string, string>;
  /** What index.html's #root holds until the app replaces it */
  front: string;
}

export function buildPlainSite(graph: ConceptGraph, pages: Record<string, string[]>, site: string): PlainSite {
  const { base } = splitFluff(graph);
  const index = buildConceptIndex(base);
  const kinds = (Object.keys(NODE_TYPE_LABELS) as NodeType[]).flatMap((type) => {
    const nodes = base.nodes.filter((n) => n.type === type).sort((a, b) => a.label.localeCompare(b.label, 'en'));
    return nodes.length ? [{ label: NODE_TYPE_LABELS[type], nodes }] : [];
  });

  const files: Record<string, string> = {};
  for (const node of base.nodes) {
    const source = conceptSource(node, index, pages[node.id]);
    files[`concepts/${node.id}.html`] = conceptHtml(node, toHtml(source, index), site);
    files[`concepts/${node.id}.md`] =
      `# ${node.label}\n\n${toMarkdown(source, index, site)}\n\n---\n\nFrom the [Physics Atlas](${site}/). [Open in the atlas](${site}/${pageHref(node.id)})\n`;
  }
  files['llms.txt'] = [
    '# Physics Atlas',
    `> ${INTRO}`,
    `Each concept below is a Markdown file with its description, equations (LaTeX) and connections. The same address without ".md" is a web page. The interactive map is at ${site}/.`,
    ...kinds.map(
      ({ label, nodes }) =>
        `## ${label}\n\n${nodes
          .map((n) => `- [${n.label}](${site}${plainPath(n.id)}.md)${n.attrs.description?.trim() ? `: ${oneLine(n.attrs.description)}` : ''}`)
          .join('\n')}`,
    ),
  ].join('\n\n') + '\n';
  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...base.nodes.map((n) => plainPath(n.id))].map((path) => `  <url><loc>${escapeHtml(site + path)}</loc></url>`).join('\n')}
</urlset>
`;

  const front = `<main class="before-app">
<h1>Physics Atlas</h1>
<p>${escapeHtml(INTRO)}</p>
<p>The interactive map is loading. If it doesn’t appear, you can read every concept here as a plain page. AI tools can start from <a href="/llms.txt">the text index</a>.</p>
${kinds
  .map(
    ({ label, nodes }) =>
      `<h2>${escapeHtml(label)}</h2>\n<ul>${nodes.map((n) => `<li><a href="${plainPath(n.id)}">${escapeHtml(n.label)}</a></li>`).join('')}</ul>`,
  )
  .join('\n')}
</main>`;
  return { files, front };
}
