import type { EquationVariable } from '../data/types';
import { InlineText, MathText } from './RichText';

// The parts every typeset formula shares — an equation's, a mathematical concept's formulas, a
// concept's mathematical expressions: what it says in plain words, and its variables.

/** What a formula says without symbols; `empty` says so when it isn't written yet. */
export function PlainWords({ text, empty = false }: { text?: string; empty?: boolean }) {
  if (!text?.trim() && !empty) return null;
  return (
    <p className="concept-plain">
      <span className="concept-plain-label">In plain words: </span>
      {text?.trim() ? <InlineText source={text} /> : <span className="concept-empty">not written yet.</span>}
    </p>
  );
}

export function Variables({ variables }: { variables: EquationVariable[] }) {
  return (
    <dl className="concept-variables">
      {variables.map((v, i) => (
        <div key={`${v.symbol}-${i}`} className="concept-variable">
          <dt>
            <MathText tex={v.symbol} />
          </dt>
          <dd>
            {v.meaning}
            {v.plain && <span className="concept-variable-plain">{v.plain}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
