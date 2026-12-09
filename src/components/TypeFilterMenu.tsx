import { useEffect, useId, useRef, useState } from 'react';
import { NODE_TYPE_LABELS } from '../data/types';
import { FILTER_GROUPS, TYPE_COLORS } from '../graph/typeColors';

const DESCRIPTIONS: Record<string, string> = {
  knowledge: 'The physics itself: systems, properties, phenomena, theories, laws',
  research: 'Claims, findings, experiments, data and methods',
  learning: 'Learning goals, educational resources and misconceptions',
};

/**
 * "Filter by": a button that slides open a small menu of the categories. The
 * chosen ones and the relations between them stay clear on the map; the rest fades.
 */
export default function TypeFilterMenu({ value, onChange }: { value: string[]; onChange: (keys: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const chosen = FILTER_GROUPS.filter((g) => value.includes(g.key)).map((g) => g.label);
  const toggle = (key: string) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);

  return (
    <span className="graph-filter" ref={root}>
      <button
        ref={button}
        type="button"
        className="graph-control graph-control-text graph-filter-button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-pressed={chosen.length > 0}
        onClick={() => setOpen((o) => !o)}
      >
        {chosen.length ? `Filter by: ${chosen.join(', ')}` : 'Filter by'}
        <span className="graph-filter-caret" aria-hidden>
          ▾
        </span>
      </button>
      <div id={menuId} className="graph-filter-menu" data-open={open} inert={!open}>
        <fieldset>
          <legend>Filter by category</legend>
          <p className="graph-filter-note">The chosen categories and the relations between them stay clear; the rest fades.</p>
          {FILTER_GROUPS.map((g) => (
            <label key={g.key} className="graph-filter-option">
              <input type="checkbox" checked={value.includes(g.key)} onChange={() => toggle(g.key)} />
              <span className="graph-filter-text">
                <span className="graph-filter-label">
                  {g.label}
                  <span className="graph-filter-dots" aria-hidden>
                    {g.types.map((t) => (
                      <span key={t} style={{ background: TYPE_COLORS[t] }} title={NODE_TYPE_LABELS[t]} />
                    ))}
                  </span>
                </span>
                <span className="graph-filter-description">{DESCRIPTIONS[g.key]}</span>
              </span>
            </label>
          ))}
          {value.length > 0 && (
            <button type="button" className="graph-filter-clear" onClick={() => onChange([])}>
              Clear filter
            </button>
          )}
        </fieldset>
      </div>
    </span>
  );
}
