import { useEffect, useRef, useState } from 'react';
import {
  PAPERS,
  READING_FONTS,
  setReading,
  SPACINGS,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  TEXT_SIZE_STEP,
  useReading,
} from '../lib/useReading';
import type { Theme } from '../lib/useTheme';

function Choices<K extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <fieldset className="reading-group">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.key} className={`reading-choice reading-${name}-${o.key}`}>
          <input type="radio" name={`reading-${name}`} value={o.key} checked={o.key === value} onChange={() => onChange(o.key)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

const DARK = { key: 'dark', label: 'Dark' } as const;

/** The header's Reading menu: how the whole site reads, map included (Decision 77). */
export default function ReadingMenu({ theme, onTheme }: { theme: Theme; onTheme: (theme: Theme) => void }) {
  const reading = useReading();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <div
      className="reading-menu"
      ref={rootRef}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <button
        type="button"
        ref={buttonRef}
        className="theme-toggle"
        aria-expanded={open}
        aria-controls="reading-panel"
        onClick={() => setOpen((o) => !o)}
      >
        Reading
      </button>
      <div id="reading-panel" className="reading-panel" role="group" aria-label="Reading settings" hidden={!open}>
        <Choices
          legend="Background"
          name="paper"
          options={[...PAPERS, DARK]}
          value={theme === 'dark' ? 'dark' : reading.paper}
          onChange={(key) => {
            if (key !== 'dark') setReading({ paper: key });
            onTheme(key === 'dark' ? 'dark' : 'light');
          }}
        />
        <Choices legend="Font" name="font" options={READING_FONTS} value={reading.font} onChange={(font) => setReading({ font })} />
        <Choices
          legend="Spacing"
          name="spacing"
          options={SPACINGS}
          value={reading.spacing}
          onChange={(spacing) => setReading({ spacing })}
        />
        <label className="reading-group reading-size">
          <span>Text size: {reading.size}%</span>
          <input
            type="range"
            min={TEXT_SIZE_MIN}
            max={TEXT_SIZE_MAX}
            step={TEXT_SIZE_STEP}
            value={reading.size}
            onChange={(e) => setReading({ size: Number(e.target.value) })}
            aria-valuetext={`${reading.size}%`}
          />
        </label>
        <p className="reading-note">Spacing and text size change pages and cards. On the map, zoom in for larger names.</p>
      </div>
    </div>
  );
}
