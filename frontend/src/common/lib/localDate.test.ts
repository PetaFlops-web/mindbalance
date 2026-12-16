import { describe, expect, it } from 'vitest';
import fixtures from './__fixtures__/local-date.json';
import { localDate } from './date';

describe('localDate (sinkron dengan fixture backend)', () => {
  it.each(fixtures)('$label', ({ iso, timezone, expected }) => {
    expect(localDate(iso, timezone)).toBe(expected);
  });

  it('melempar error bila instan tidak valid', () => {
    expect(() => localDate('bukan-tanggal')).toThrow();
  });
});
