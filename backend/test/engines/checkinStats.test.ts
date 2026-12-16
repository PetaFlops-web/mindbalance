import { describe, expect, it } from 'vitest';
import {
  computeDailyAverages,
  deriveCheckinContext,
} from '../../src/engines/checkinStats.js';

describe('checkinStats engine', () => {
  it.each([
    { energy: 1, stress: 1, expected: { energyLow: true, stressHigh: false } },
    { energy: 2, stress: 7, expected: { energyLow: true, stressHigh: false } },
    { energy: 3, stress: 7, expected: { energyLow: false, stressHigh: false } },
    { energy: 3, stress: 8, expected: { energyLow: false, stressHigh: true } },
    { energy: 2, stress: 8, expected: { energyLow: true, stressHigh: true } },
    { energy: 5, stress: 10, expected: { energyLow: false, stressHigh: true } },
  ])(
    'deriveCheckinContext batas energy=$energy stress=$stress',
    ({ energy, stress, expected }) => {
      expect(deriveCheckinContext({ energy, stress })).toEqual(expected);
    },
  );

  it('computeDailyAverages mengembalikan array kosong saat tidak ada data', () => {
    expect(computeDailyAverages([])).toEqual([]);
  });

  it('computeDailyAverages menghitung rata-rata harian terurut menaik per localDate', () => {
    const averages = computeDailyAverages([
      { localDate: '2026-12-04', mood: 4, energy: 4, stress: 3 },
      { localDate: '2026-12-03', mood: 2, energy: 2, stress: 8 },
      { localDate: '2026-12-03', mood: 3, energy: 3, stress: 6 },
      { localDate: '2026-12-03', mood: 5, energy: 2, stress: 7 },
    ]);

    expect(averages).toEqual([
      {
        localDate: '2026-12-03',
        moodAvg: 3.33,
        energyAvg: 2.33,
        stressAvg: 7,
        count: 3,
      },
      {
        localDate: '2026-12-04',
        moodAvg: 4,
        energyAvg: 4,
        stressAvg: 3,
        count: 1,
      },
    ]);
  });
});
