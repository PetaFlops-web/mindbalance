import { describe, expect, it } from 'vitest';
import { localDate } from '../../src/engines/localDate.js';
import vectors from '../fixtures/local-date.json' with { type: 'json' };

describe('localDate engine', () => {
  it.each(vectors)('$label', ({ iso, timezone, expected }) => {
    expect(localDate(iso, timezone)).toBe(expected);
  });

  it('menerima objek Date dan timestamp numerik', () => {
    const ms = Date.parse('2026-12-03T17:00:00.000Z');
    expect(localDate(new Date(ms))).toBe('2026-12-04');
    expect(localDate(ms)).toBe('2026-12-04');
  });

  it('melempar error pada instan tidak valid', () => {
    expect(() => localDate('not-a-date')).toThrow();
  });
});
