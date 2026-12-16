import { describe, expect, it } from 'vitest';
import {
  buildTrendSeries,
  computeWeeklyComparison,
  resolveTrendWindow,
  type TrendRange,
} from '../../src/engines/trends.js';

describe('trends engine — resolveTrendWindow', () => {
  it.each<{
    label: string;
    endDate: string;
    range: TrendRange;
    expectedLength: number;
    expectedStartDate: string;
  }>([
    {
      label: 'week dalam satu bulan',
      endDate: '2026-11-29',
      range: 'week',
      expectedLength: 7,
      expectedStartDate: '2026-11-23',
    },
    {
      label: 'week melintasi batas Februari non-kabisat 2026',
      endDate: '2026-03-03',
      range: 'week',
      expectedLength: 7,
      expectedStartDate: '2026-02-25',
    },
    {
      label: 'week melintasi tahun kabisat 2024 (ada 29 Feb)',
      endDate: '2024-03-03',
      range: 'week',
      expectedLength: 7,
      expectedStartDate: '2024-02-26',
    },
    {
      label: 'month 30 hari melintasi pergantian tahun',
      endDate: '2026-01-15',
      range: 'month',
      expectedLength: 30,
      expectedStartDate: '2025-12-17',
    },
  ])('$label', ({ endDate, range, expectedLength, expectedStartDate }) => {
    const window = resolveTrendWindow(endDate, range);

    expect(window.startDate).toBe(expectedStartDate);
    expect(window.endDate).toBe(endDate);
    expect(window.dates).toHaveLength(expectedLength);
    expect(window.dates[0]).toBe(expectedStartDate);
    expect(window.dates[window.dates.length - 1]).toBe(endDate);
  });
});

describe('trends engine — buildTrendSeries', () => {
  it('mengembalikan 30 titik null dengan hasAnyData=false saat belum ada check-in', () => {
    const result = buildTrendSeries({
      rows: [],
      endDate: '2026-11-29',
      range: 'month',
    });

    expect(result.range).toBe('month');
    expect(result.startDate).toBe('2026-10-31');
    expect(result.endDate).toBe('2026-11-29');
    expect(result.hasAnyData).toBe(false);
    expect(result.series).toHaveLength(30);
    for (const point of result.series) {
      expect(point.mood).toBeNull();
      expect(point.energy).toBeNull();
      expect(point.stress).toBeNull();
      expect(point.hasCheckin).toBe(false);
    }
    expect(result.weeklyComparison.direction).toBe('insufficient_data');
  });

  it('menghitung rata-rata harian untuk hari terisi dan mengisi celah null pada hari kosong', () => {
    const result = buildTrendSeries({
      rows: [
        { localDate: '2026-11-24', mood: 3, energy: 2, stress: 8, triggers: ['tugas_tenggat'] },
        { localDate: '2026-11-24', mood: 4, energy: 3, stress: 5, triggers: ['tugas_tenggat'] },
        { localDate: '2026-11-29', mood: 5, energy: 5, stress: 2, triggers: ['tidur_kesehatan'] },
        // Di luar jendela series tetapi masuk ke minggu sebelumnya (previousWeek) untuk weeklyComparison
        { localDate: '2026-11-20', mood: 2, energy: 2, stress: 8, triggers: ['keuangan'] },
      ],
      endDate: '2026-11-29',
      range: 'week',
      triggerLabels: {
        tugas_tenggat: 'Tugas & Tenggat',
        tidur_kesehatan: 'Tidur & Kesehatan',
        keuangan: 'Keuangan',
      },
    });

    expect(result.hasAnyData).toBe(true);
    expect(result.series).toEqual([
      { date: '2026-11-23', mood: null, energy: null, stress: null, hasCheckin: false },
      { date: '2026-11-24', mood: 3.5, energy: 2.5, stress: 6.5, hasCheckin: true },
      { date: '2026-11-25', mood: null, energy: null, stress: null, hasCheckin: false },
      { date: '2026-11-26', mood: null, energy: null, stress: null, hasCheckin: false },
      { date: '2026-11-27', mood: null, energy: null, stress: null, hasCheckin: false },
      { date: '2026-11-28', mood: null, energy: null, stress: null, hasCheckin: false },
      { date: '2026-11-29', mood: 5, energy: 5, stress: 2, hasCheckin: true },
    ]);
    expect(result.weeklyComparison.currentWeek.daysLogged).toBe(2);
    expect(result.weeklyComparison.currentWeek.peakDay).toEqual({
      date: '2026-11-24',
      stress: 6.5,
    });
    expect(result.weeklyComparison.previousWeek.daysLogged).toBe(1);
    expect(result.weeklyComparison.direction).toBe('lower');
  });
});

describe('trends engine — computeWeeklyComparison', () => {
  it('membandingkan currentWeek vs previousWeek untuk arah higher, lower, same, dan insufficient_data', () => {
    const empty = computeWeeklyComparison({ rows: [], endDate: '2026-12-04' });
    expect(empty.direction).toBe('insufficient_data');
    expect(empty.stressDelta).toBeNull();

    const higher = computeWeeklyComparison({
      endDate: '2026-12-04',
      rows: [
        { localDate: '2026-11-25', mood: 4, energy: 4, stress: 4, triggers: ['keuangan'] },
        { localDate: '2026-12-03', mood: 2, energy: 2, stress: 8, triggers: ['tugas_tenggat'] },
      ],
      triggerLabels: { tugas_tenggat: 'Tugas & Tenggat', keuangan: 'Keuangan' },
    });
    expect(higher.direction).toBe('higher');
    expect(higher.stressDelta).toBe(4);
    expect(higher.currentWeek.topTriggers[0]).toEqual({
      category: 'tugas_tenggat',
      label: 'Tugas & Tenggat',
      count: 1,
    });

    const same = computeWeeklyComparison({
      endDate: '2026-12-04',
      rows: [
        { localDate: '2026-11-25', mood: 3, energy: 3, stress: 5, triggers: [] },
        { localDate: '2026-12-03', mood: 3, energy: 3, stress: 5, triggers: [] },
      ],
    });
    expect(same.direction).toBe('same');
    expect(same.stressDelta).toBe(0);
  });
});
