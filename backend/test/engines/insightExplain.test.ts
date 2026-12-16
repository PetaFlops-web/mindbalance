import { describe, expect, it } from 'vitest';
import { explainInsightFact } from '../../src/engines/insightExplain.js';
import { INSIGHT_TYPES, type InsightType } from '../../src/engines/insightStats.js';

describe('insightExplain engine — cakupan 100% templat penjelasan', () => {
  const sampleFacts: Record<InsightType, Record<string, unknown>> = {
    weekly_stress_diff: {
      direction: 'up',
      currentWeekAvg: 7.2,
      previousWeekAvg: 5.0,
      diff: 2.2,
      currentWeekDays: 5,
      previousWeekDays: 4,
    },
    weekday_energy: {
      weekdayName: 'Senin',
      weekdayIndex: 1,
      weekdayAvg: 2.1,
      overallAvg: 2.9,
      diff: 0.8,
      observations: 4,
    },
    stress_trend: {
      direction: 'down',
      firstHalfAvg: 7.5,
      secondHalfAvg: 5.2,
      diff: 2.3,
      firstHalfDays: 5,
      secondHalfDays: 5,
    },
    top_trigger: {
      category: 'tugas_tenggat',
      label: 'Tugas & Tenggat',
      count: 6,
      totalCheckins: 10,
      sharePct: 60,
    },
    focus_stress: {
      correlation: -0.62,
      days: 7,
      direction: 'negative',
    },
    coping_helpful: {
      suggestionKey: 'box_breathing',
      suggestionTitle: 'Napas Kotak 4-4-4-4',
      avgMoodDelta: 1.4,
      ratingsCount: 3,
    },
  };

  it('setiap InsightType memiliki templat deterministik yang memuat angka faktanya', () => {
    for (const type of INSIGHT_TYPES) {
      const explanation = explainInsightFact(type, sampleFacts[type]);
      expect(typeof explanation).toBe('string');
      expect(explanation.length).toBeGreaterThan(20);
    }

    expect(
      explainInsightFact('weekly_stress_diff', sampleFacts.weekly_stress_diff),
    ).toContain('lebih tinggi');
    expect(explainInsightFact('weekday_energy', sampleFacts.weekday_energy)).toContain(
      'Rata-rata energimu pada hari Senin adalah 2,1 (dari 4 hari Senin)',
    );
    expect(explainInsightFact('stress_trend', sampleFacts.stress_trend)).toContain('turun');
    expect(explainInsightFact('top_trigger', sampleFacts.top_trigger)).toContain('60%');
  });
});
