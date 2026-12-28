import { describe, expect, it } from 'vitest';
import type { ConceptGraph } from '../data/types';
import { buildPlainSite, fromLatexDocument } from './plainPages';

const graph: ConceptGraph = {
  version: 1,
  nodes: [
    {
      id: 'sample_law',
      label: 'Sample <law>',
      type: 'equation',
      attrs: { description: 'A "sample" & more', equation: 'a<b', variables: [{ symbol: 'a', meaning: 'first' }], conditions: [], representations: [] },
      assumes: [{ label: 'Small a', concept: 'sample_system' }],
    },
    { id: 'sample_system', label: 'Sample system', type: 'physical_system', attrs: { description: '' } },
    { id: 'sample_joke', label: 'Sample joke', type: 'fluff', attrs: { description: 'Ha' } },
  ],
  edges: [
    { id: 'e1', source: 'sample_law', target: 'sample_system', relationship: 'Describes' },
    { id: 'e2', source: 'sample_joke', target: 'sample_law', relationship: 'relates' },
  ],
};
const { files, front } = buildPlainSite(graph, { sample_law: ['See [[sample_system|this]].\n\n::: definition Name\nText.\n:::'] }, 'https://example.org');

describe('buildPlainSite', () => {
  it('writes a page and a Markdown file per concept, without fun mode’s fluff', () => {
    expect(Object.keys(files).sort()).toEqual([
      'concepts/sample_law.html',
      'concepts/sample_law.md',
      'concepts/sample_system.html',
      'concepts/sample_system.md',
      'llms.txt',
      'sitemap.xml',
    ]);
    expect(Object.values(files).join() + front).not.toContain('joke');
  });

  it('says relations as sentences on both ends, linking the other concept', () => {
    expect(files['concepts/sample_law.html']).toContain('<li>Sample &lt;law&gt; describes <a href="/concepts/sample_system">Sample system</a>.</li>');
    expect(files['concepts/sample_system.html']).toContain('<a href="/concepts/sample_law">Sample &lt;law&gt;</a> describes Sample system.');
    expect(files['concepts/sample_law.md']).toContain('describes [Sample system](https://example.org/concepts/sample_system.md).');
  });

  it('escapes text, and opens the concept in the atlas', () => {
    const html = files['concepts/sample_law.html'];
    expect(html).toContain('content="A &quot;sample&quot; &amp; more"');
    expect(html).not.toContain('<law>');
    expect(html).toContain('href="/?mode=page&amp;concept=sample_law"');
  });

  it('keeps LaTeX in the Markdown and typesets it in the page', () => {
    expect(files['concepts/sample_law.md']).toContain('$$\na<b\n$$');
    expect(files['concepts/sample_law.html']).toContain('<math');
  });

  it('includes the written page, with its links and blocks', () => {
    expect(files['concepts/sample_law.md']).toContain('See [this](https://example.org/concepts/sample_system.md).');
    expect(files['concepts/sample_law.md']).toContain('**Definition: Name**');
    expect(files['concepts/sample_law.md']).not.toContain(':::');
    expect(files['concepts/sample_law.html']).toContain('Definition 1: Name');
  });

  it('links every concept from the front page and the indexes', () => {
    for (const id of ['sample_law', 'sample_system']) {
      expect(front).toContain(`href="/concepts/${id}"`);
      expect(files['llms.txt']).toContain(`https://example.org/concepts/${id}.md`);
      expect(files['sitemap.xml']).toContain(`<loc>https://example.org/concepts/${id}</loc>`);
    }
  });
});

describe('fromLatexDocument', () => {
  it('turns sections and LaTeX delimiters into the pages’ Markdown', () => {
    expect(fromLatexDocument('\\section{One}\nLet \\(F\\) be\n\\[\nV=F\n\\]')).toBe('\n#### One\n\nLet $F$ be\n\n$$\nV=F\n$$\n');
  });
});
