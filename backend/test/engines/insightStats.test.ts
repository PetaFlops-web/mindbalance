import { describe, expect, it } from 'vitest';
import {
  computeInsightCandidates,
  type InsightCheckinRow,
} from '../../src/engines/insightStats.js';

const TRIGGER_LABELS = {
  tugas_tenggat: 'Tugas & Tenggat',
  tidur_kesehatan: 'Tidur & Kesehatan',
  keuangan: 'Keuangan',
};

describe('insightStats engine — ambang batas & pengurutan kandidat', () => {
  it('weekday_energy: memicu tepat pada >= 2 observasi dan selisih >= 0.5 (tidak pada 0.4 / 1 observasi)', () => {
    // 2026-11-23 & 2026-11-30 adalah hari Senin; selisih keseluruhan = 3.5 - 3.0 = 0.5 -> lolos
    const passingRows: InsightCheckinRow[] = [
      { localDate: '2026-11-23', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-24', mood: 3, energy: 4, stress: 5, triggers: [] },
      { localDate: '2026-11-25', mood: 3, energy: 4, stress: 5, triggers: [] },
      { localDate: '2026-11-30', mood: 3, energy: 3, stress: 5, triggers: [] },
    ];
    // Cek rata-rata keseluruhan: (3 + 4 + 4 + 3)/4 = 3.5; Senin avg = 3.0 -> diff = 0.5
    const passing = computeInsightCandidates({
      rows: passingRows,
      triggerLabels: TRIGGER_LABELS,
    });
    const weekday = passing.find((c) => c.type === 'weekday_energy');
    expect(weekday).toBeDefined();
    expect(weekday?.facts).toEqual({
      weekdayName: 'Senin',
      weekdayIndex: 1,
      weekdayAvg: 3,
      overallAvg: 3.5,
      diff: 0.5,
      observations: 2,
    });

    // Jika Selasa energy = 3 (bukan 4), overall = (3+3+4+3)/4 = 3.25 -> diff = 0.25 (< 0.5) -> tidak lolos
    const belowDiffRows: InsightCheckinRow[] = [
      { localDate: '2026-11-23', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-24', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-25', mood: 3, energy: 4, stress: 5, triggers: [] },
      { localDate: '2026-11-30', mood: 3, energy: 3, stress: 5, triggers: [] },
    ];
    expect(
      computeInsightCandidates({
        rows: belowDiffRows,
        triggerLabels: TRIGGER_LABELS,
      }).some((c) => c.type === 'weekday_energy'),
    ).toBe(false);

    // Jika Senin hanya 1 observasi meski energy = 1 -> tidak lolos (< 2 observasi)
    const singleObsRows: InsightCheckinRow[] = [
      { localDate: '2026-11-23', mood: 3, energy: 1, stress: 5, triggers: [] },
      { localDate: '2026-11-24', mood: 3, energy: 4, stress: 5, triggers: [] },
      { localDate: '2026-11-25', mood: 3, energy: 4, stress: 5, triggers: [] },
      { localDate: '2026-11-26', mood: 3, energy: 4, stress: 5, triggers: [] },
    ];
    expect(
      computeInsightCandidates({
        rows: singleObsRows,
        triggerLabels: TRIGGER_LABELS,
      }).some((c) => c.type === 'weekday_energy'),
    ).toBe(false);
  });

  it('weekly_stress_diff: butuh >= 3 hari di tiap minggu dan selisih |current - previous| >= 0.8', () => {
    const passing: InsightCheckinRow[] = [
      { localDate: '2026-11-18', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-19', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-20', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-25', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-26', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-27', mood: 3, energy: 3, stress: 5, triggers: [] },
    ];
    const diffCandidate = computeInsightCandidates({
      rows: passing,
      triggerLabels: TRIGGER_LABELS,
      endDate: '2026-11-29',
    }).find((c) => c.type === 'weekly_stress_diff');
    expect(diffCandidate?.facts).toEqual({
      direction: 'up',
      currentWeekAvg: 5,
      previousWeekAvg: 4,
      diff: 1,
      currentWeekDays: 3,
      previousWeekDays: 3,
    });

    // Selisih 0.67 (< 0.8) -> tidak lolos
    const subThreshold: InsightCheckinRow[] = [
      { localDate: '2026-11-18', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-19', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-20', mood: 4, energy: 4, stress: 4, triggers: [] },
      { localDate: '2026-11-25', mood: 3, energy: 3, stress: 4, triggers: [] },
      { localDate: '2026-11-26', mood: 3, energy: 3, stress: 5, triggers: [] },
      { localDate: '2026-11-27', mood: 3, energy: 3, stress: 5, triggers: [] },
    ];
    expect(
      computeInsightCandidates({
        rows: subThreshold,
        triggerLabels: TRIGGER_LABELS,
        endDate: '2026-11-29',
      }).some((c) => c.type === 'weekly_stress_diff'),
    ).toBe(false);
  });

  it('top_trigger: butuh >= 2 kali DAN >= 35% pada jendela 14 hari terakhir', () => {
    // 2 dari 6 = 33.33% (< 35%) -> tidak lolos
    const belowPct: InsightCheckinRow[] = Array.from({ length: 6 }, (_, idx) => ({
      localDate: `2026-11-${String(20 + idx).padStart(2, '0')}`,
      mood: 3,
      energy: 3,
      stress: 5,
      triggers: idx < 2 ? ['tugas_tenggat'] : [],
    }));
    expect(
      computeInsightCandidates({
        rows: belowPct,
        triggerLabels: TRIGGER_LABELS,
        endDate: '2026-11-25',
      }).some((c) => c.type === 'top_trigger'),
    ).toBe(false);

    // 2 dari 5 = 40% (>= 35%) & >= 2 kali -> lolos
    const passing = belowPct.slice(0, 5);
    const trigger = computeInsightCandidates({
      rows: passing,
      triggerLabels: TRIGGER_LABELS,
      endDate: '2026-11-25',
    }).find((c) => c.type === 'top_trigger');
    expect(trigger?.facts).toEqual({
      category: 'tugas_tenggat',
      label: 'Tugas & Tenggat',
      count: 2,
      totalCheckins: 5,
      sharePct: 40,
    });
  });

  it('coping_helpful: butuh >= 2 penilaian dan rata-rata delta mood >= 1', () => {
    const candidates = computeInsightCandidates({
      rows: [{ localDate: '2026-11-25', mood: 3, energy: 3, stress: 5, triggers: [] }],
      triggerLabels: TRIGGER_LABELS,
      copingRatings: [
        { suggestionKey: 'napas-4-6', suggestionTitle: 'Napas pelan 4-6', moodBefore: 2, moodAfter: 4 },
        { suggestionKey: 'napas-4-6', suggestionTitle: 'Napas pelan 4-6', moodBefore: 3, moodAfter: 4 },
      ],
      endDate: '2026-11-25',
    });
    const coping = candidates.find((c) => c.type === 'coping_helpful');
    expect(coping?.facts).toEqual({
      suggestionKey: 'napas-4-6',
      suggestionTitle: 'Napas pelan 4-6',
      avgMoodDelta: 1.5,
      ratingsCount: 2,
    });
  });

  it('mengembalikan [] untuk pola datar (no_pattern) dan maksimal 3 kandidat terurut menurut besar efek', () => {
    const flat: InsightCheckinRow[] = Array.from({ length: 6 }, (_, idx) => ({
      localDate: `2026-11-${String(10 + idx).padStart(2, '0')}`,
      mood: 3,
      energy: 3,
      stress: 5,
      triggers: [],
    }));
    expect(
      computeInsightCandidates({ rows: flat, triggerLabels: TRIGGER_LABELS }),
    ).toEqual([]);

    // Keempat detektor aktif sekaligus -> dipotong maksimal 3 & terurut effectSize desc
    const rich: InsightCheckinRow[] = [
      { localDate: '2026-11-16', mood: 4, energy: 1, stress: 2, triggers: [] },
      { localDate: '2026-11-17', mood: 4, energy: 4, stress: 2, triggers: [] },
      { localDate: '2026-11-18', mood: 4, energy: 4, stress: 2, triggers: [] },
      { localDate: '2026-11-23', mood: 2, energy: 1, stress: 8, triggers: ['tugas_tenggat'] },
      { localDate: '2026-11-24', mood: 2, energy: 4, stress: 8, triggers: ['tugas_tenggat'] },
      { localDate: '2026-11-25', mood: 2, energy: 4, stress: 8, triggers: ['tugas_tenggat'] },
    ];
    const results = computeInsightCandidates({
      rows: rich,
      triggerLabels: TRIGGER_LABELS,
      copingRatings: [
        { suggestionKey: 'napas-4-6', suggestionTitle: 'Napas pelan 4-6', moodBefore: 2, moodAfter: 4 },
        { suggestionKey: 'napas-4-6', suggestionTitle: 'Napas pelan 4-6', moodBefore: 3, moodAfter: 4 },
      ],
      endDate: '2026-11-25',
    });
    expect(results).toHaveLength(3);
    expect(results[0]!.effectSize).toBeGreaterThanOrEqual(results[1]!.effectSize);
    expect(results[1]!.effectSize).toBeGreaterThanOrEqual(results[2]!.effectSize);
  });
});
