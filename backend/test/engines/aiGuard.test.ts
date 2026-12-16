import { describe, expect, it } from 'vitest';
import {
  buildDeidentifiedInsightInput,
  buildDeidentifiedSolutionContext,
  validateAiInsightBatch,
  validateAiSolutions,
} from '../../src/ai/guard.js';
import { AiError } from '../../src/ai/types.js';
import { loadAiGuardContent } from '../../src/config/aiContent.js';
import type { InsightCandidate } from '../../src/engines/insightStats.js';

describe('ai/guard — minimisasi input & pagar pengaman output AI', () => {
  const guardContent = loadAiGuardContent();

  const sampleCandidates: InsightCandidate[] = [
    {
      id: 'fact_weekday_energy',
      type: 'weekday_energy',
      effectSize: 0.2,
      facts: {
        weekdayName: 'Senin',
        weekdayIndex: 1,
        weekdayAvg: 2.1,
        overallAvg: 2.9,
        diff: 0.8,
        observations: 4,
      },
    },
  ];

  it('buildDeidentifiedInsightInput hanya mengambil whitelist facts tanpa PII atau tanggal mutlak', () => {
    const payload = buildDeidentifiedInsightInput(sampleCandidates);
    expect(payload).toEqual([
      {
        id: 'fact_weekday_energy',
        type: 'weekday_energy',
        facts: {
          weekdayName: 'Senin',
          weekdayAvg: 2.1,
          overallAvg: 2.9,
          diff: 0.8,
          observations: 4,
        },
      },
    ]);
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('weekdayIndex');
    expect(serialized).not.toContain('userId');
    expect(serialized).not.toContain('2026-');
  });

  it('lolos ketika kalimat hati-hati, angka ada di facts, <= 2 kalimat, dan bebas diagnosis', () => {
    const expectedFacts = buildDeidentifiedInsightInput(sampleCandidates);
    const result = validateAiInsightBatch({
      expectedFacts,
      guardContent,
      items: [
        {
          id: 'fact_weekday_energy',
          text: 'Tampaknya rata-rata energimu di hari Senin cenderung lebih rendah (2,1) dibanding rata-rata 2,9.',
        },
      ],
    });
    expect(result).toHaveLength(1);
  });

  it('menolak output yang mengarang angka di luar facts (menjaga FR-9.3 / P1)', () => {
    const expectedFacts = buildDeidentifiedInsightInput(sampleCandidates);
    expect(() =>
      validateAiInsightBatch({
        expectedFacts,
        guardContent,
        items: [
          {
            id: 'fact_weekday_energy',
            text: 'Tampaknya energimu di hari Senin turun hingga 99 persen dari biasanya.',
          },
        ],
      }),
    ).toThrowError(AiError);
  });

  it('menolak istilah diagnosis/medis/prediksi menyakiti diri atau kalimat tanpa penanda kehati-hatian', () => {
    const expectedFacts = buildDeidentifiedInsightInput(sampleCandidates);

    // Diagnosis terlarang
    expect(() =>
      validateAiInsightBatch({
        expectedFacts,
        guardContent,
        items: [
          {
            id: 'fact_weekday_energy',
            text: 'Tampaknya energimu rendah karena gejala depresi yang perlu obat.',
          },
        ],
      }),
    ).toThrowError(/istilah\/pola terlarang/);

    // Tidak ada penanda kehati-hatian
    expect(() =>
      validateAiInsightBatch({
        expectedFacts,
        guardContent,
        items: [
          {
            id: 'fact_weekday_energy',
            text: 'Energimu pada hari Senin pasti berada pada angka 2,1.',
          },
        ],
      }),
    ).toThrowError(/penanda kehati-hatian/);

    // Lebih dari 2 kalimat
    expect(() =>
      validateAiInsightBatch({
        expectedFacts,
        guardContent,
        items: [
          {
            id: 'fact_weekday_energy',
            text: 'Tampaknya energimu lebih pelan di hari Senin. Rata-ratanya 2,1. Itu wajar terjadi.',
          },
        ],
      }),
    ).toThrowError(/2 kalimat/);
  });

  it('buildDeidentifiedSolutionContext menyamarkan PII pada otherContext & refleksi dan memotong <= 200 char', () => {
    const longText = 'A'.repeat(250);
    const context = buildDeidentifiedSolutionContext({
      latestStress: 8,
      latestEnergy: 2,
      topTriggers: ['Tugas & Tenggat'],
      otherContexts: ['Hubungi budi@kampus.ac.id atau +628123456789 soal jadwal lab'],
      recentReflections: [
        {
          hard: `Cek https://example.com/private NIM 2106123456 ${longText}`,
          good: 'Sempat beristirahat cukup.',
        },
      ],
    });

    expect(context.otherContexts[0]).not.toContain('budi@kampus.ac.id');
    expect(context.otherContexts[0]).not.toContain('628123456789');
    expect(context.otherContexts[0]).toContain('[disaring]');
    expect(context.recentReflections[0]!.hard).not.toContain('https://example.com');
    expect(context.recentReflections[0]!.hard).not.toContain('2106123456');
    expect(context.recentReflections[0]!.hard!.length).toBeLessThanOrEqual(200);
  });

  it('validateAiSolutions menerima 2-3 solusi praktis valid dan menolak istilah terlarang', () => {
    const valid = validateAiSolutions({
      guardContent,
      solutions: [
        {
          title: 'Bagi tugas menjadi 15 menit',
          action: 'Pilih satu paragraf saja dan kerjakan selama 15 menit.',
          reason: 'Membantu memulai tanpa beban berlebihan.',
        },
        {
          title: 'Jeda napas sebelum belajar',
          action: 'Ambil napas perlahan 4 hitungan masuk dan 6 hitungan keluar.',
          reason: 'Membantu menenangkan ketegangan.',
        },
      ],
    });
    expect(valid).toHaveLength(2);

    expect(() =>
      validateAiSolutions({
        guardContent,
        solutions: [
          {
            title: 'Diagnosis depresi ringan',
            action: 'Sebaiknya minum obat penenang agar lebih cepat tidur.',
            reason: 'Gejala klinis perlu ditangani segera.',
          },
          {
            title: 'Istirahat sejenak',
            action: 'Jauhkan layar selama sepuluh menit untuk menenangkan pikiran.',
            reason: 'Membantu mata lebih rileks.',
          },
        ],
      }),
    ).toThrowError(AiError);
  });

  it('mengizinkan angka desimal bertitik dan angka yang ada di string facts seperti judul coping', () => {
    const copingAndDecimalFacts = buildDeidentifiedInsightInput([
      {
        id: 'fact_coping_helpful',
        type: 'coping_helpful',
        effectSize: 0.5,
        facts: {
          suggestionKey: 'napas-4-6',
          suggestionTitle: 'Napas pelan 4-6',
          avgMoodDelta: 1.5,
          ratingsCount: 2,
        },
      },
      {
        id: 'fact_weekly_stress_diff',
        type: 'weekly_stress_diff',
        effectSize: 0.3,
        facts: {
          direction: 'up',
          currentWeekAvg: 6.83,
          previousWeekAvg: 4.0,
          diff: 2.83,
          currentWeekDays: 6,
          previousWeekDays: 6,
        },
      },
    ]);

    const out = validateAiInsightBatch({
      expectedFacts: copingAndDecimalFacts,
      guardContent,
      items: [
        {
          id: 'fact_coping_helpful',
          text: 'Latihan Napas pelan 4-6 terlihat membantu suasana hatimu membaik.',
        },
        {
          id: 'fact_weekly_stress_diff',
          text: 'Stres minggu ini cenderung naik ke 6.83 dibanding minggu lalu 4. Langkah kecil bisa dicoba pelan-pelan.',
        },
      ],
    });
    expect(out).toHaveLength(2);
  });
});
