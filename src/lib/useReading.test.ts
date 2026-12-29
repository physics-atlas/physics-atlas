import { describe, expect, it } from 'vitest';
import { readingFrom } from './useReading';

describe('readingFrom', () => {
  const from = (stored: Record<string, string>) => readingFrom((k) => stored[k] ?? null);
  it('falls back to the defaults for anything missing or unknown', () => {
    expect(from({})).toEqual({ font: 'lexend', size: 100, spacing: 'standard', paper: 'cream' });
    expect(from({ 'physics-atlas-reading-font': 'default', 'physics-atlas-text-size': '999' })).toMatchObject({ font: 'lexend', size: 200 });
  });
  it("keeps a font chosen for the map before the settings were one", () => {
    expect(from({ 'physics-atlas-map-font': 'opendyslexic' }).font).toBe('opendyslexic');
  });
});
