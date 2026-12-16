import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import type { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { loadTriggersCatalog } from '../config/triggers.js';
import { loadWho5Catalog } from '../config/who5.js';
import { prisma } from '../db/prisma.js';
import { computeDailyAverages } from '../engines/checkinStats.js';
import { computeInsightCandidates, INSIGHT_MAX_ITEMS } from '../engines/insightStats.js';
import { localDate } from '../engines/localDate.js';
import { scoreWho5 } from '../engines/who5.js';
import { encryptField } from '../lib/crypto.js';
import { hashPassword } from '../lib/password.js';

export const DEMO_USER_EMAIL = 'demo@mindbalance.local';
export const DEMO_USER_PASSWORD = 'DemoJuri2026!';

const DEMO_TIMEZONE = 'Asia/Jakarta';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface SeedDaySpec {
  offsetDays: number;
  mood: number;
  energy: number;
  stress: number;
  triggers: readonly string[];
  otherContext?: string;
  reflection?: { hard: string; good: string };
}

const DEMO_14_DAYS: readonly SeedDaySpec[] = [
  // Minggu lalu (-13..-7): lebih ringan, Senin energi lebih rendah
  { offsetDays: -13, mood: 4, energy: 2, stress: 4, triggers: ['tidur_kesehatan'] },
  { offsetDays: -12, mood: 4, energy: 4, stress: 4, triggers: ['tugas_tenggat'] },
  { offsetDays: -11, mood: 4, energy: 4, stress: 5, triggers: ['organisasi_kegiatan'] },
  { offsetDays: -10, mood: 3, energy: 3, stress: 5, triggers: ['tugas_tenggat', 'distraksi_digital'] },
  { offsetDays: -9, mood: 4, energy: 4, stress: 4, triggers: ['keuangan'] },
  { offsetDays: -8, mood: 4, energy: 4, stress: 5, triggers: ['relasi'] },
  { offsetDays: -7, mood: 4, energy: 3, stress: 5, triggers: ['tidur_kesehatan'] },
  // Minggu ini (-6..0): tenggat menumpuk, stres lebih tinggi, ada refleksi & konteks Lainnya
  {
    offsetDays: -6,
    mood: 3,
    energy: 2,
    stress: 7,
    triggers: ['tugas_tenggat', 'tidur_kesehatan'],
    reflection: {
      hard: 'Banyak revisi laporan kelompok berdekatan dengan jadwal kuis.',
      good: 'Berhasil menyelesaikan draf bab metode sebelum malam.',
    },
  },
  {
    offsetDays: -5,
    mood: 3,
    energy: 3,
    stress: 7,
    triggers: ['tugas_tenggat', 'ujian_nilai'],
  },
  {
    offsetDays: -4,
    mood: 2,
    energy: 3,
    stress: 8,
    triggers: ['tugas_tenggat', 'lainnya'],
    otherContext: 'Menyesuaikan jadwal praktikum laboratorium yang baru diumumkan',
    reflection: {
      hard: 'Jadwal praktikum berubah mendadak dan bentrok dengan rapat kelompok.',
      good: 'Teman sekelompok bersedia bertukar giliran presentasi.',
    },
  },
  {
    offsetDays: -3,
    mood: 3,
    energy: 3,
    stress: 7,
    triggers: ['tugas_tenggat', 'distraksi_digital'],
  },
  {
    offsetDays: -2,
    mood: 3,
    energy: 4,
    stress: 6,
    triggers: ['ujian_nilai', 'tugas_tenggat'],
    reflection: {
      hard: 'Materi ujian cukup padat sehingga sulit fokus di sore hari.',
      good: 'Latihan napas membantu pikiran lebih tenang sebelum belajar ulang.',
    },
  },
  {
    offsetDays: -1,
    mood: 3,
    energy: 3,
    stress: 7,
    triggers: ['tugas_tenggat', 'tidur_kesehatan'],
  },
  {
    offsetDays: 0,
    mood: 3,
    energy: 3,
    stress: 6,
    triggers: ['tugas_tenggat', 'lainnya'],
    otherContext: 'Persiapan presentasi akhir mata kuliah wajib minggu depan',
    reflection: {
      hard: 'Masih ada satu bagian slide yang perlu dirapikan.',
      good: 'Sudah beristirahat cukup tadi malam dan mencicil kerangka presentasi.',
    },
  },
];

function shiftDate(dateStr: string, offsetDays: number): string {
  return new Date(Date.parse(`${dateStr}T00:00:00.000Z`) + offsetDays * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

function toDbDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function buildInsightTextFromCandidate(candidate: ReturnType<typeof computeInsightCandidates>[number]): string {
  switch (candidate.type) {
    case 'weekly_stress_diff': {
      const f = candidate.facts as {
        direction: 'up' | 'down';
        currentWeekAvg: number;
        previousWeekAvg: number;
        diff: number;
      };
      const arah = f.direction === 'up' ? 'cenderung meningkat' : 'tampaknya lebih ringan';
      return `Selama 7 hari terakhir, tingkat stresmu ${arah} (${f.currentWeekAvg}) dibanding minggu sebelumnya (${f.previousWeekAvg}) dengan selisih ${f.diff} poin.`;
    }
    case 'top_trigger': {
      const f = candidate.facts as { label: string; count: number; totalCheckins: number };
      return `Pemicu "${f.label}" terlihat paling sering muncul pada ${f.count} dari ${f.totalCheckins} check-in terakhirmu.`;
    }
    case 'coping_helpful': {
      const f = candidate.facts as { suggestionTitle: string; avgMoodDelta: number };
      return `Aktivitas "${f.suggestionTitle}" tampaknya membantu suasana hatimu membaik dengan rata-rata selisih +${f.avgMoodDelta} poin.`;
    }
    case 'weekday_energy': {
      const f = candidate.facts as { weekdayName: string; weekdayAvg: number };
      return `Energi pada hari ${f.weekdayName} cenderung sedikit lebih rendah dengan rata-rata ${f.weekdayAvg}.`;
    }
    default:
      return 'Pola mingguanmu terlihat mulai terbentuk dari catatan beberapa hari terakhir.';
  }
}

export interface SeedDemoResult {
  email: string;
  userId: string;
  checkinsCount: number;
  copingRatingsCount: number;
  reflectionsCount: number;
  assessmentsCount: number;
  insightsCount: number;
  solutionsCount: number;
}

/**
 * Mengisi data contoh realistis 14 hari untuk akun demo juri.
 * Idempoten dan menolak berjalan pada `NODE_ENV=production` kecuali diberi `--allow-production`.
 */
export async function seedDemoData(options: {
  allowProduction?: boolean;
  now?: Date;
} = {}): Promise<SeedDemoResult> {
  if (env.NODE_ENV === 'production' && !options.allowProduction) {
    throw new Error(
      'Penanaman data demo ditolak pada NODE_ENV=production tanpa flag --allow-production.',
    );
  }

  const now = options.now ?? new Date();
  const todayLocalStr = localDate(now, DEMO_TIMEZONE);
  const startDateStr = shiftDate(todayLocalStr, -13);
  const passwordHash = await hashPassword(DEMO_USER_PASSWORD);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { email: DEMO_USER_EMAIL },
      select: { id: true },
    });

    if (existing) {
      await tx.user.delete({ where: { id: existing.id } });
    }

    const user = await tx.user.create({
      data: {
        email: DEMO_USER_EMAIL,
        password: passwordHash,
        isSample: true,
        adultConfirmedAt: toDbDate(startDateStr),
      },
      select: { id: true },
    });

    await tx.consent.create({
      data: {
        userId: user.id,
        policyVersion: env.POLICY_VERSION,
        aiReflectionConsent: true,
        acceptedAt: toDbDate(startDateStr),
      },
    });

    const who5Catalog = loadWho5Catalog();
    const baselineAnswers = [2, 2, 3, 2, 2] as const;
    const baselineScored = scoreWho5(baselineAnswers);
    const baseline = await tx.assessment.create({
      data: {
        userId: user.id,
        instrument: who5Catalog.instrument,
        instrumentVersion: who5Catalog.instrumentVersion,
        kind: 'baseline',
        answers: [...baselineAnswers],
        rawScore: baselineScored.rawScore,
        scorePct: baselineScored.scorePct,
        takenAt: new Date(`${startDateStr}T02:00:00.000Z`),
        localDate: toDbDate(startDateStr),
      },
      select: { id: true },
    });

    const followupAnswers = [3, 3, 4, 3, 3] as const;
    const followupScored = scoreWho5(followupAnswers);
    await tx.assessment.create({
      data: {
        userId: user.id,
        instrument: who5Catalog.instrument,
        instrumentVersion: who5Catalog.instrumentVersion,
        kind: 'followup',
        answers: [...followupAnswers],
        rawScore: followupScored.rawScore,
        scorePct: followupScored.scorePct,
        takenAt: now,
        localDate: toDbDate(todayLocalStr),
      },
    });

    await tx.userSetting.create({
      data: {
        userId: user.id,
        timezone: DEMO_TIMEZONE,
        consentVersion: env.POLICY_VERSION,
        consentAt: toDbDate(startDateStr),
        aiReflectionConsent: true,
        baselineAssessmentId: baseline.id,
        onboardingDoneAt: toDbDate(startDateStr),
      },
    });

    const checkinIdByDate = new Map<string, string>();
    let todayUpdatedAt = now;
    let reflectionsCount = 0;

    for (const day of DEMO_14_DAYS) {
      const dateStr = shiftDate(todayLocalStr, day.offsetDays);
      const dbDate = toDbDate(dateStr);
      const createdAt =
        day.offsetDays === 0
          ? new Date(now.getTime() - 2 * 60 * 60 * 1000)
          : new Date(`${dateStr}T12:00:00.000Z`);

      if (day.offsetDays === 0) {
        todayUpdatedAt = createdAt;
      }

      const checkin = await tx.checkin.create({
        data: {
          userId: user.id,
          clientId: randomUUID(),
          mood: day.mood,
          energy: day.energy,
          stress: day.stress,
          otherContextEnc: day.otherContext ? encryptField(day.otherContext) : null,
          localDate: dbDate,
          seq: 1,
          createdAt,
          updatedAt: createdAt,
          triggers: {
            create: day.triggers.map((category) => ({ category })),
          },
        },
        select: { id: true },
      });
      checkinIdByDate.set(dateStr, checkin.id);

      if (day.reflection) {
        reflectionsCount += 1;
        await tx.reflection.create({
          data: {
            userId: user.id,
            localDate: dbDate,
            hardEnc: encryptField(day.reflection.hard),
            goodEnc: encryptField(day.reflection.good),
            createdAt,
            updatedAt: createdAt,
          },
        });
      }
    }

    const copingSeeds = [
      {
        offsetDays: -6,
        suggestionKey: 'napas-kotak',
        title: 'Napas persegi 4 hitungan',
        moodBefore: 3,
        moodAfter: 4,
        note: 'Bahu terasa sedikit lebih ringan.',
      },
      {
        offsetDays: -4,
        suggestionKey: 'urai-satu-langkah',
        title: 'Tulis 1 langkah terkecil 5 menit',
        moodBefore: 2,
        moodAfter: 4,
        note: 'Lebih mudah mulai mengerjakan bagian pembuka.',
      },
      {
        offsetDays: -2,
        suggestionKey: 'napas-kotak',
        title: 'Napas persegi 4 hitungan',
        moodBefore: 3,
        moodAfter: 5,
        note: 'Pikiran lebih tenang sebelum belajar ulang.',
      },
      {
        offsetDays: -1,
        suggestionKey: 'urai-satu-langkah',
        title: 'Tulis 1 langkah terkecil 5 menit',
        moodBefore: 3,
        moodAfter: 4,
        note: 'Terbantu memecah daftar tugas besar.',
      },
    ];

    for (const item of copingSeeds) {
      const dateStr = shiftDate(todayLocalStr, item.offsetDays);
      await tx.copingRating.create({
        data: {
          userId: user.id,
          suggestionKey: item.suggestionKey,
          checkinId: checkinIdByDate.get(dateStr) ?? null,
          moodBefore: item.moodBefore,
          moodAfter: item.moodAfter,
          noteEnc: encryptField(item.note),
          localDate: toDbDate(dateStr),
          createdAt: new Date(`${dateStr}T13:00:00.000Z`),
        },
      });
    }

    const triggerLabels = Object.fromEntries(
      loadTriggersCatalog().map((t) => [t.code, t.label]),
    );
    const insightRows = DEMO_14_DAYS.map((day) => ({
      localDate: shiftDate(todayLocalStr, day.offsetDays),
      mood: day.mood,
      energy: day.energy,
      stress: day.stress,
      triggers: day.triggers,
    }));
    computeDailyAverages(insightRows);

    const candidates = computeInsightCandidates({
      rows: insightRows,
      triggerLabels,
      copingRatings: copingSeeds.map((c) => ({
        suggestionKey: c.suggestionKey,
        suggestionTitle: c.title,
        moodBefore: c.moodBefore,
        moodAfter: c.moodAfter,
      })),
      endDate: todayLocalStr,
      maxItems: INSIGHT_MAX_ITEMS,
    });

    const solutions = [
      {
        title: 'Pilih satu bagian presentasi berdurasi 15 menit',
        action: 'Tentukan satu slide yang belum rapi dan kerjakan fokus selama 15 menit tanpa membuka tab lain.',
        reason: 'Tugas dan tenggat terlihat mendominasi minggu ini serta konteks presentasi akhir sudah dekat.',
        source: 'ai' as const,
      },
      {
        title: 'Jeda napas sebelum sesi belajar malam',
        action: 'Lakukan 4 putaran napas kotak sebelum membuka materi presentasi agar pikiran tidak terburu-buru.',
        reason: 'Latihan napas mencatat peningkatan mood paling konsisten pada riwayat coping-mu.',
        source: 'ai' as const,
      },
      {
        title: 'Konfirmasi pembagian jadwal praktikum di grup',
        action: 'Kirim satu pesan singkat memastikan urutan presentasi dan praktikum minggu depan sudah disepakati.',
        reason: 'Membantu meredakan ketidakpastian jadwal praktikum yang sempat muncul minggu ini.',
        source: 'ai' as const,
      },
    ];

    await tx.insightBatch.create({
      data: {
        userId: user.id,
        localDate: toDbDate(todayLocalStr),
        status: 'ready',
        solutions: solutions as unknown as Prisma.InputJsonValue,
        checkinUpdatedAt: todayUpdatedAt,
        createdAt: todayUpdatedAt,
        insights: {
          create: candidates.map((candidate, index) => ({
            userId: user.id,
            type: candidate.type,
            text: buildInsightTextFromCandidate(candidate),
            facts: candidate.facts as unknown as Prisma.InputJsonValue,
            position: index + 1,
          })),
        },
      },
    });

    return {
      email: DEMO_USER_EMAIL,
      userId: user.id,
      checkinsCount: DEMO_14_DAYS.length,
      copingRatingsCount: copingSeeds.length,
      reflectionsCount,
      assessmentsCount: 2,
      insightsCount: candidates.length,
      solutionsCount: solutions.length,
    };
  });
}

async function runCli(): Promise<void> {
  const allowProduction = process.argv.includes('--allow-production');
  try {
    const summary = await seedDemoData({ allowProduction });
    console.log(
      `[OK] Seed demo berhasil untuk ${summary.email}: ` +
        `${summary.checkinsCount} check-in, ${summary.copingRatingsCount} rating coping, ` +
        `${summary.reflectionsCount} refleksi, ${summary.assessmentsCount} WHO-5, ` +
        `${summary.insightsCount} insight & ${summary.solutionsCount} solusi.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  runCli().catch((err) => {
    console.error('[ERR]', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
