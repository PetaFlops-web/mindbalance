import { describe, expect, it } from 'vitest';
import { loadCopingCatalog } from '../../src/config/coping.js';
import {
  computeBenefitScores,
  computeCopingStats,
  countTrailingUnhelpfulStreak,
  extractCompletedKeysForDate,
  extractRecentRatedKeys,
  type CopingRatingMetricRow,
} from '../../src/engines/copingStats.js';

describe('copingStats engine', () => {
  const now = new Date('2026-12-04T12:00:00.000Z');
  const catalog = loadCopingCatalog();

  const rows: CopingRatingMetricRow[] = [
    {
      suggestionKey: 'napas-4-6',
      moodBefore: 3,
      moodAfter: 4,
      localDate: '2026-12-04',
      createdAt: new Date('2026-12-04T10:00:00.000Z'),
    },
    {
      suggestionKey: 'napas-4-6',
      moodBefore: 2,
      moodAfter: 4,
      localDate: '2026-12-03',
      createdAt: new Date('2026-12-03T09:00:00.000Z'),
    },
    {
      suggestionKey: 'regang-leher-bahu',
      moodBefore: 3,
      moodAfter: 2,
      localDate: '2026-12-02',
      createdAt: new Date('2026-12-02T09:00:00.000Z'),
    },
  ];

  it('computeBenefitScores dan extractRecentRatedKeys bekerja sesuai jendela 24 jam', () => {
    expect(computeBenefitScores(rows)).toEqual({
      'napas-4-6': 1.5,
      'regang-leher-bahu': -1,
    });
    expect(extractRecentRatedKeys(rows, now, 24)).toEqual(['napas-4-6']);
  });

  it('countTrailingUnhelpfulStreak menghitung streak terbaru delta <= 0 dengan tepat', () => {
    expect(
      countTrailingUnhelpfulStreak([
        { moodBefore: 3, moodAfter: 3 },
        { moodBefore: 4, moodAfter: 3 },
        { moodBefore: 2, moodAfter: 2 },
        { moodBefore: 2, moodAfter: 4 },
      ]),
    ).toBe(3);

    expect(
      countTrailingUnhelpfulStreak([
        { moodBefore: 2, moodAfter: 4 },
        { moodBefore: 3, moodAfter: 3 },
      ]),
    ).toBe(0);
  });

  it('computeCopingStats mengagregasi per saran dan seri harian beserta considerProfessionalHelp', () => {
    const unhelpfulRows: CopingRatingMetricRow[] = [
      {
        suggestionKey: 'napas-4-6',
        moodBefore: 3,
        moodAfter: 3,
        localDate: '2026-12-04',
        createdAt: new Date('2026-12-04T11:00:00.000Z'),
      },
      {
        suggestionKey: 'napas-kotak',
        moodBefore: 3,
        moodAfter: 2,
        localDate: '2026-12-04',
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
      },
      {
        suggestionKey: 'regang-leher-bahu',
        moodBefore: 4,
        moodAfter: 4,
        localDate: '2026-12-03',
        createdAt: new Date('2026-12-03T10:00:00.000Z'),
      },
    ];

    const stats = computeCopingStats(unhelpfulRows, unhelpfulRows, catalog);
    expect(stats.totalRatings).toBe(3);
    expect(stats.helpfulCount).toBe(0);
    expect(stats.unhelpfulStreak).toBe(3);
    expect(stats.considerProfessionalHelp).toBe(true);
    expect(stats.daily).toHaveLength(2);
    expect(stats.bySuggestion).toHaveLength(3);
  });

  it('extractCompletedKeysForDate mengembalikan key unik hanya untuk tanggal lokal target', () => {
    expect(extractCompletedKeysForDate([], '2026-12-16')).toEqual([]);

    expect(
      extractCompletedKeysForDate(
        [
          { suggestionKey: 'napas-4-6', localDate: '2026-12-15' },
          { suggestionKey: 'jalan-ringan', localDate: '2026-12-14' },
        ],
        '2026-12-16',
      ),
    ).toEqual([]);

    expect(
      extractCompletedKeysForDate(
        [
          { suggestionKey: 'napas-4-6', localDate: '2026-12-16' },
          { suggestionKey: 'regang-leher-bahu', localDate: '2026-12-16' },
          { suggestionKey: 'napas-4-6', localDate: '2026-12-16' },
          { suggestionKey: 'jalan-ringan', localDate: '2026-12-15' },
        ],
        '2026-12-16',
      ),
    ).toEqual(['napas-4-6', 'regang-leher-bahu']);
  });
});
