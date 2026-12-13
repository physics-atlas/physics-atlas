import { memo, useDeferredValue, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { parseInline, parseRichText } from '../community/richText';
import type { Inline } from '../community/richText';

// Typesetting is the slow part of a preview. Each formula is typeset once per
// text (memo), and from a deferred copy of it: while someone types, the field
// they type in updates at once and the preview catches up in the background,
// instead of every keystroke waiting on KaTeX.

/**
 * LaTeX via KaTeX. Its output is built from escaped input (`trust` stays off),
 * and includes MathML, so screen readers read the formula, not the markup.
 */
export const MathText = memo(function MathText({ tex, display = false }: { tex: string; display?: boolean }) {
  const shown = useDeferredValue(tex);
  const html = useMemo(
    () => katex.renderToString(shown, { displayMode: display, throwOnError: false, output: 'htmlAndMathml' }),
    [shown, display],
  );
  return display ? (
    <div className="rich-math-display" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="rich-math" dangerouslySetInnerHTML={{ __html: html }} />
  );
});

function InlineRun({ inline }: { inline: Inline }) {
  switch (inline.kind) {
    case 'strong':
      return <strong>{inline.value}</strong>;
    case 'em':
      return <em>{inline.value}</em>;
    case 'code':
      return <code>{inline.value}</code>;
    case 'math':
      return <MathText tex={inline.value} />;
    default:
      return <>{inline.value}</>;
  }
}

/** One line of Markdown + LaTeX (no paragraphs), e.g. a note. */
export const InlineText = memo(function InlineText({ source }: { source: string }) {
  const shown = useDeferredValue(source);
  const inlines = useMemo(() => parseInline(shown), [shown]);
  return (
    <>
      {inlines.map((inline, i) => (
        <InlineRun key={i} inline={inline} />
      ))}
    </>
  );
});

/** A claim or description in the proposal Markdown subset (src/community/richText.ts). */
const RichText = memo(function RichText({ source }: { source: string }) {
  const shown = useDeferredValue(source);
  const blocks = useMemo(() => parseRichText(shown), [shown]);
  return (
    <div className="rich-text">
      {blocks.map((block, i) =>
        block.kind === 'math' ? (
          <MathText key={i} tex={block.tex} display />
        ) : (
          <p key={i}>
            {block.inlines.map((inline, j) => (
              <InlineRun key={j} inline={inline} />
            ))}
          </p>
        ),
      )}
    </div>
  );
});

export default RichText;
