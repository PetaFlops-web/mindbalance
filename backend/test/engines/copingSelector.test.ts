import { describe, expect, it } from 'vitest';
import type { CopingCatalogEntry } from '../../src/config/coping.js';
import { selectCopingSuggestions } from '../../src/engines/copingSelector.js';

const SAMPLE_CATALOG: readonly CopingCatalogEntry[] = [
  {
    key: 'napas-a',
    title: 'Napas A',
    steps: ['Tarik napas', 'Hembuskan'],
    durationSec: 120,
    type: 'breathing',
    triggers: ['tugas_tenggat', 'ujian_nilai'],
    stress: { min: 6, max: 10 },
    energy: { min: 1, max: 5 },
  },
  {
    key: 'napas-b',
    title: 'Napas B',
    steps: ['Tarik napas pelan'],
    durationSec: 90,
    type: 'breathing',
    triggers: ['tugas_tenggat', 'ujian_nilai'],
    stress: { min: 6, max: 10 },
    energy: { min: 1, max: 5 },
  },
  {
    key: 'grounding-a',
    title: 'Grounding A',
    steps: ['Lihat 5 benda'],
    durationSec: 150,
    type: 'grounding',
    triggers: ['ujian_nilai'],
    stress: { min: 7, max: 10 },
    energy: { min: 1, max: 4 },
  },
  {
    key: 'gerak-a',
    title: 'Gerak A',
    steps: ['Putar bahu'],
    durationSec: 120,
    type: 'movement',
    triggers: ['tidur_kesehatan'],
    stress: { min: 2, max: 6 },
    energy: { min: 3, max: 5 },
  },
  {
    key: 'digital-a',
    title: 'Digital A',
    steps: ['Jeda layar'],
    durationSec: 60,
    type: 'digital',
    triggers: ['distraksi_digital'],
    stress: { min: 3, max: 8 },
    energy: { min: 1, max: 5 },
  },
];

describe('selectCopingSuggestions', () => {
  it('menghitung skor deterministik dan mengutamakan 3 tipe berbeda pada kandidat teratas', () => {
    const selected = selectCopingSuggestions(SAMPLE_CATALOG, {
      stress: 8,
      energy: 2,
      triggers: ['tugas_tenggat', 'ujian_nilai'],
    });

    expect(selected).toHaveLength(3);
    // napas-a & napas-b sama-sama skor 3*2 + 2 + 1 = 9, tetapi tipe sama -> hanya napas-a terpilih.
    expect(selected.map((s) => s.key)).toEqual(['napas-a', 'grounding-a', 'digital-a']);
    expect(new Set(selected.map((s) => s.type)).size).toBe(3);

    expect(selected[0]).toMatchObject({
      key: 'napas-a',
      score: 9,
      matchedTriggers: ['tugas_tenggat', 'ujian_nilai'],
    });
    expect(selected[1]).toMatchObject({
      key: 'grounding-a',
      score: 6,
      matchedTriggers: ['ujian_nilai'],
    });
    expect(selected[2]).toMatchObject({
      key: 'digital-a',
      score: 3,
      matchedTriggers: [],
    });
  });

  it('menerapkan penalti -2 pada key yang baru ditampilkan dalam 24 jam terakhir dan bonus riwayatManfaat', () => {
    const selected = selectCopingSuggestions(SAMPLE_CATALOG, {
      stress: 8,
      energy: 2,
      triggers: ['tugas_tenggat', 'ujian_nilai'],
      recentShownKeys: ['napas-a'],
      benefitScores: { 'grounding-a': 1 },
    });

    // napas-a: 9 - 2 = 7; napas-b: 9; grounding-a: 6 + 2 = 8
    expect(selected.map((s) => s.key)).toEqual(['napas-b', 'grounding-a', 'digital-a']);
    expect(selected[0]?.score).toBe(9);
    expect(selected[1]?.score).toBe(8);
  });

  it('tetap mengembalikan saran beragam ketika belum ada check-in maupun pemicu', () => {
    const selected = selectCopingSuggestions(SAMPLE_CATALOG, {
      stress: null,
      energy: null,
      triggers: [],
    });

    expect(selected).toHaveLength(3);
    expect(selected.map((s) => s.key)).toEqual(['napas-a', 'grounding-a', 'gerak-a']);
    expect(selected.every((s) => s.score === 0 && s.matchedTriggers.length === 0)).toBe(true);
  });

  it('melengkapi hasil dari peringkat berikutnya bila jumlah tipe unik < limit', () => {
    const singleTypeCatalog = SAMPLE_CATALOG.slice(0, 2);
    const selected = selectCopingSuggestions(singleTypeCatalog, {
      stress: 8,
      energy: 2,
      triggers: ['tugas_tenggat'],
      limit: 3,
    });

    expect(selected).toHaveLength(2);
    expect(selected.map((s) => s.key)).toEqual(['napas-a', 'napas-b']);
  });
});
