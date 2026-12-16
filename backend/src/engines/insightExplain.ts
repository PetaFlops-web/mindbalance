import type {
  CopingHelpfulFacts,
  FocusStressFacts,
  InsightType,
  StressTrendFacts,
  TopTriggerFacts,
  WeekdayEnergyFacts,
  WeeklyStressDiffFacts,
} from './insightStats.js';

function formatIdNumber(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '0';
  }
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

/**
 * Merender penjelasan deterministik ("Kenapa muncul ini?") berbasis fakta tersimpan
 * tanpa memakai layanan AI.
 */
export function explainInsightFact(
  type: InsightType,
  rawFacts: Record<string, unknown>,
): string {
  switch (type) {
    case 'weekly_stress_diff': {
      const facts = rawFacts as unknown as WeeklyStressDiffFacts;
      const arah = facts.direction === 'up' ? 'lebih tinggi' : 'lebih rendah';
      return `Rata-rata stres 7 hari terakhir (${formatIdNumber(
        facts.currentWeekAvg,
      )} dari ${facts.currentWeekDays} hari) tampak ${arah} dibanding 7 hari sebelumnya (${formatIdNumber(
        facts.previousWeekAvg,
      )} dari ${facts.previousWeekDays} hari), dengan selisih ${formatIdNumber(facts.diff)} poin.`;
    }
    case 'weekday_energy': {
      const facts = rawFacts as unknown as WeekdayEnergyFacts;
      return `Rata-rata energimu pada hari ${facts.weekdayName} adalah ${formatIdNumber(
        facts.weekdayAvg,
      )} (dari ${facts.observations} hari ${
        facts.weekdayName
      }), sedangkan rata-rata keseluruhan ${formatIdNumber(
        facts.overallAvg,
      )}. Selisihnya ${formatIdNumber(facts.diff)}.`;
    }
    case 'stress_trend': {
      const facts = rawFacts as unknown as StressTrendFacts;
      const arah = facts.direction === 'up' ? 'naik' : 'turun';
      return `Rata-rata stres pada ${facts.firstHalfDays} hari awal adalah ${formatIdNumber(
        facts.firstHalfAvg,
      )}, lalu ${arah} menjadi ${formatIdNumber(facts.secondHalfAvg)} pada ${
        facts.secondHalfDays
      } hari berikutnya. Selisihnya ${formatIdNumber(facts.diff)}.`;
    }
    case 'top_trigger': {
      const facts = rawFacts as unknown as TopTriggerFacts;
      return `Pemicu "${facts.label}" dipilih sebanyak ${facts.count} kali dari ${
        facts.totalCheckins
      } check-in terakhir (${formatIdNumber(facts.sharePct)}%).`;
    }
    case 'focus_stress': {
      const facts = rawFacts as unknown as FocusStressFacts;
      const hubungan = facts.direction === 'positive' ? 'searah' : 'berlawanan arah';
      return `Selama ${facts.days} hari tercatat, stres harian dan menit fokus menunjukkan hubungan ${hubungan} dengan nilai korelasi r = ${formatIdNumber(
        facts.correlation,
      )}.`;
    }
    case 'coping_helpful': {
      const facts = rawFacts as unknown as CopingHelpfulFacts;
      return `Saran "${facts.suggestionTitle}" mencatat rata-rata perubahan mood sebesar +${formatIdNumber(
        facts.avgMoodDelta,
      )} dari ${facts.ratingsCount} kali penilaian.`;
    }
  }
}
