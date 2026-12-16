import { describe, expect, it } from 'vitest';
import { loadSolutionTemplatesCatalog } from '../../src/config/solutionTemplates.js';
import { selectFallbackSolutions } from '../../src/engines/solutionFallback.js';

describe('solutionFallback engine', () => {
  const catalog = loadSolutionTemplatesCatalog();

  it('memilih 2-3 solusi praktis termasuk highStressFallback & lowEnergyFallback saat kondisi terpenuhi', () => {
    const selected = selectFallbackSolutions({
      catalog,
      triggers: ['tugas_tenggat', 'lainnya'],
      stress: 9,
      energy: 1,
    });

    expect(selected.length).toBeGreaterThanOrEqual(2);
    expect(selected.length).toBeLessThanOrEqual(3);
    expect(selected.every((item) => item.source === 'template')).toBe(true);
    expect(selected.some((item) => item.title === catalog.highStressFallback.title)).toBe(true);
    expect(selected.some((item) => item.title === catalog.lowEnergyFallback.title)).toBe(true);
  });

  it('tetap mengembalikan minimal 2 solusi cadangan saat belum ada check-in atau pemicu', () => {
    const selected = selectFallbackSolutions({
      catalog,
      triggers: [],
      stress: null,
      energy: null,
      limit: 3,
    });

    expect(selected.length).toBeGreaterThanOrEqual(2);
    expect(new Set(selected.map((s) => s.title)).size).toBe(selected.length);
  });
});
