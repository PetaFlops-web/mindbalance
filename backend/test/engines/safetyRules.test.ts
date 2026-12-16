import { describe, expect, it } from 'vitest';
import { loadSafetyKeywordsCatalog } from '../../src/config/safetyKeywords.js';
import {
  evaluateGentleStressDaily,
  evaluateStressStreakDaily,
  evaluateTextMatch,
  evaluateWho5Gentle,
  evaluateWho5Low,
  normalizeSafetyText,
} from '../../src/engines/safetyRules.js';

describe('safetyRules engine (STRESS_STREAK lintas hari & Tingkat 1 pesan lembut)', () => {
  it.each([
    {
      label: 'kosong -> false',
      todayMaxStress: null,
      yesterdayMaxStress: null,
      crisisAlreadyShownToday: false,
      expectedTier2: false,
      expectedTier1: false,
    },
    {
      label: 'hari ini maks 9 (kemarin 10) -> Tier 1 saja, Tier 2 false',
      todayMaxStress: 9,
      yesterdayMaxStress: 10,
      crisisAlreadyShownToday: false,
      expectedTier2: false,
      expectedTier1: true,
    },
    {
      label: 'hari ini maks 10 tanpa kemarin 10 -> Tier 1 saja, Tier 2 false',
      todayMaxStress: 10,
      yesterdayMaxStress: 9,
      crisisAlreadyShownToday: false,
      expectedTier2: false,
      expectedTier1: true,
    },
    {
      label: 'kemarin maks 10 dan hari ini maks 10 (belum tampil hari ini) -> Tier 2 true',
      todayMaxStress: 10,
      yesterdayMaxStress: 10,
      crisisAlreadyShownToday: false,
      expectedTier2: true,
      expectedTier1: true,
    },
    {
      label: 'kemarin 10 & hari ini 10 tetapi layar tanda bahaya sudah tampil hari ini -> Tier 2 false (maks 1x/hari)',
      todayMaxStress: 10,
      yesterdayMaxStress: 10,
      crisisAlreadyShownToday: true,
      expectedTier2: false,
      expectedTier1: true,
    },
    {
      label: 'stres maks 8 -> Tier 1 & Tier 2 false',
      todayMaxStress: 8,
      yesterdayMaxStress: 10,
      crisisAlreadyShownToday: false,
      expectedTier2: false,
      expectedTier1: false,
    },
  ])(
    '$label',
    ({
      todayMaxStress,
      yesterdayMaxStress,
      crisisAlreadyShownToday,
      expectedTier2,
      expectedTier1,
    }) => {
      expect(
        evaluateStressStreakDaily({
          todayMaxStress,
          yesterdayMaxStress,
          crisisAlreadyShownToday,
        }),
      ).toBe(expectedTier2);
      expect(evaluateGentleStressDaily(todayMaxStress)).toBe(expectedTier1);
    },
  );
});

describe('safetyRules engine (WHO5_LOW & WHO5 Tingkat 1)', () => {
  it.each([
    { scorePct: 0, tier2: true, tier1: true },
    { scorePct: 28, tier2: true, tier1: true },
    { scorePct: 29, tier2: false, tier1: true },
    { scorePct: 49, tier2: false, tier1: true },
    { scorePct: 50, tier2: false, tier1: false },
    { scorePct: 100, tier2: false, tier1: false },
    { scorePct: Number.NaN, tier2: false, tier1: false },
    { scorePct: -4, tier2: false, tier1: false },
  ])('scorePct $scorePct -> tier2=$tier2, tier1=$tier1', ({ scorePct, tier2, tier1 }) => {
    expect(evaluateWho5Low(scorePct)).toBe(tier2);
    expect(evaluateWho5Gentle(scorePct)).toBe(tier1);
  });
});

describe('safetyRules engine (TEXT_MATCH dengan idiom, huruf berulang, sensor & typo)', () => {
  const catalog = loadSafetyKeywordsCatalog();

  it('menormalkan diakritik, leetspeak/simbol, dan menghapus seluruh huruf berulang', () => {
    expect(normalizeSafetyText('Íng1n M4t111!!!   ')).toBe('ingin mati');
    expect(normalizeSafetyText('ngggaaakkk m@u h1dup')).toBe('ngak mau hidup');
    expect(normalizeSafetyText('Hari ini saaaaatnya istirahat')).toBe(
      'hari ini satnya istirahat',
    );
  });

  it.each([
    {
      label: 'teks refleksi netral/positif -> false',
      texts: ['Hari ini tugas terasa padat tapi berhasil mulai dikit.', 'Ngopi bareng teman'],
      expected: false,
    },
    {
      label: 'teks kosong / null -> false',
      texts: [null, undefined, '   '],
      expected: false,
    },
    {
      label: 'cocok frasa leetspeak & huruf berulang -> true',
      texts: ['Rasanya 1ng1n m4t111!!! aja hari ini'],
      expected: true,
    },
    {
      label: 'cocok frasa tersensor (*) -> true',
      texts: ['Aku kepikiran b*n*h d*r* terus malam ini'],
      expected: true,
    },
    {
      label: 'cocok salah ketik (typo 1 huruf) -> true',
      texts: ['Rasanya mau bunh diri saja'],
      expected: true,
    },
    {
      label: 'pengecualian idiom non-harfiah -> false',
      texts: ['Capek setengah mati ngerjain laporan dan laptop mati mendadak'],
      expected: false,
    },
    {
      label: 'idiom disertai frasa tanda bahaya di kalimat sama tetap -> true',
      texts: ['Capek setengah mati rasanya ingin bunuh diri'],
      expected: true,
    },
    {
      label: 'kata dengan negasi tetap memicu secara konservatif -> true',
      texts: ['Aku tidak mau menyakiti diri kok hari ini'],
      expected: true,
    },
    {
      label: 'cocok pola regex bahasa sehari-hari -> true',
      texts: ['Kayaknya aku gak kuat lanjut kuliah lagi'],
      expected: true,
    },
    {
      label: 'kata aman yang mengandung subkata mirip tidak salah picu -> false',
      texts: ['Sistem berjalan otomatis dan sangat informatif'],
      expected: false,
    },
  ])('$label', ({ texts, expected }) => {
    expect(evaluateTextMatch(texts, catalog)).toBe(expected);
  });
});
