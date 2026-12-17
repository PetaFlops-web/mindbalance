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

export const SHOWCASE_USER_EMAIL = 'farrel_ady_rangga@mhs.teknokrat.ac.id';
export const SHOWCASE_USER_PASSWORD = 'FarrelDemo2026!';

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

interface SeedCopingSpec {
  offsetDays: number;
  suggestionKey: string;
  title: string;
  moodBefore: number;
  moodAfter: number;
  note: string;
}

interface SeedSolutionSpec {
  title: string;
  action: string;
  reason: string;
  source: 'ai' | 'template';
}

interface SeedAssessmentSpec {
  offsetDays: number;
  kind: 'baseline' | 'followup';
  answers: readonly [number, number, number, number, number];
  takenAtHourUtc: number;
}

interface DemoScenarioSpec {
  email: string;
  password: string;
  days: readonly SeedDaySpec[];
  assessments: readonly SeedAssessmentSpec[];
  coping: readonly SeedCopingSpec[];
  solutions: readonly SeedSolutionSpec[];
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

const SHOWCASE_14_DAYS: readonly SeedDaySpec[] = [
  // Minggu 1 (-13..-7): stres tinggi, energi & mood rendah akibat beban tugas/ujian awal
  {
    offsetDays: -13,
    mood: 2,
    energy: 1,
    stress: 9,
    triggers: ['tugas_tenggat', 'tidur_kesehatan'],
    reflection: {
      hard: 'Tugas kuliah menumpuk bersamaan dan tidur kurang dari 5 jam semalam.',
      good: 'Mulai berani mencatat kondisi diri hari ini dan mengisi pengukuran awal.',
    },
  },
  {
    offsetDays: -12,
    mood: 1,
    energy: 2,
    stress: 9,
    triggers: ['ujian_nilai', 'tugas_tenggat'],
  },
  {
    offsetDays: -11,
    mood: 2,
    energy: 1,
    stress: 8,
    triggers: ['tugas_tenggat', 'distraksi_digital'],
    reflection: {
      hard: 'Fokus belajar sering terpecah karena terlalu cemas mengecek pesan.',
      good: 'Mencoba latihan napas 4-6 dan terasa sedikit membantu sebelum tidur.',
    },
  },
  {
    offsetDays: -10,
    mood: 2,
    energy: 2,
    stress: 9,
    triggers: ['ujian_nilai', 'lainnya'],
    otherContext: 'Laporan praktikum dan persiapan kuis bertumpuk di minggu yang sama',
  },
  {
    offsetDays: -9,
    mood: 2,
    energy: 2,
    stress: 8,
    triggers: ['tugas_tenggat', 'tidur_kesehatan'],
    reflection: {
      hard: 'Tubuh terasa lelah setelah kelas sore dan masih banyak revisi.',
      good: 'Berhasil menyelesaikan satu sub-bab setelah memakai teknik grounding.',
    },
  },
  {
    offsetDays: -8,
    mood: 2,
    energy: 2,
    stress: 8,
    triggers: ['tugas_tenggat', 'ujian_nilai'],
  },
  {
    offsetDays: -7,
    mood: 2,
    energy: 2,
    stress: 8,
    triggers: ['organisasi_kegiatan', 'tugas_tenggat'],
  },
  // Minggu 2 (-6..0): pemulihan bertahap — stres turun signifikan, mood & energi membaik
  {
    offsetDays: -6,
    mood: 3,
    energy: 3,
    stress: 6,
    triggers: ['tugas_tenggat', 'tidur_kesehatan'],
    reflection: {
      hard: 'Masih ada beberapa revisi laporan yang harus diselesaikan minggu ini.',
      good: 'Mulai membagi tugas menjadi langkah 5 menit dan jam tidur lebih teratur.',
    },
  },
  {
    offsetDays: -5,
    mood: 3,
    energy: 3,
    stress: 5,
    triggers: ['tugas_tenggat', 'distraksi_digital'],
  },
  {
    offsetDays: -4,
    mood: 4,
    energy: 4,
    stress: 5,
    triggers: ['organisasi_kegiatan', 'tugas_tenggat'],
    reflection: {
      hard: 'Jadwal rapat organisasi sempat padat di siang hari.',
      good: 'Beban pikiran terasa jauh lebih ringan dibanding minggu pertama.',
    },
  },
  {
    offsetDays: -3,
    mood: 4,
    energy: 4,
    stress: 4,
    triggers: ['tugas_tenggat'],
  },
  {
    offsetDays: -2,
    mood: 4,
    energy: 4,
    stress: 4,
    triggers: ['tidur_kesehatan', 'distraksi_digital'],
    reflection: {
      hard: 'Sempat agak mengantuk di kuliah pagi.',
      good: 'Jalan ringan sore hari membuat kepala lebih segar sebelum belajar.',
    },
  },
  {
    offsetDays: -1,
    mood: 5,
    energy: 4,
    stress: 3,
    triggers: ['tugas_tenggat'],
  },
  {
    offsetDays: 0,
    mood: 5,
    energy: 5,
    stress: 3,
    triggers: ['tugas_tenggat', 'lainnya'],
    otherContext: 'Progres tugas utama berjalan lancar dan waktu istirahat terjaga',
    reflection: {
      hard: 'Tinggal merapikan beberapa detail akhir presentasi.',
      good: 'Stres turun drastis dibanding minggu lalu, tidur nyenyak, dan energi penuh hari ini.',
    },
  },
];

const DEMO_SCENARIOS: readonly DemoScenarioSpec[] = [
  {
    email: DEMO_USER_EMAIL,
    password: DEMO_USER_PASSWORD,
    days: DEMO_14_DAYS,
    assessments: [
      { offsetDays: -13, kind: 'baseline', answers: [2, 2, 3, 2, 2], takenAtHourUtc: 2 },
      { offsetDays: 0, kind: 'followup', answers: [3, 3, 4, 3, 3], takenAtHourUtc: 10 },
    ],
    coping: [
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
    ],
    solutions: [
      {
        title: 'Pilih satu bagian presentasi berdurasi 15 menit',
        action: 'Tentukan satu slide yang belum rapi dan kerjakan fokus selama 15 menit tanpa membuka tab lain.',
        reason: 'Tugas dan tenggat terlihat mendominasi minggu ini serta konteks presentasi akhir sudah dekat.',
        source: 'ai',
      },
      {
        title: 'Jeda napas sebelum sesi belajar malam',
        action: 'Lakukan 4 putaran napas kotak sebelum membuka materi presentasi agar pikiran tidak terburu-buru.',
        reason: 'Latihan napas mencatat peningkatan mood paling konsisten pada riwayat coping-mu.',
        source: 'ai',
      },
      {
        title: 'Konfirmasi pembagian jadwal praktikum di grup',
        action: 'Kirim satu pesan singkat memastikan urutan presentasi dan praktikum minggu depan sudah disepakati.',
        reason: 'Membantu meredakan ketidakpastian jadwal praktikum yang sempat muncul minggu ini.',
        source: 'ai',
      },
    ],
  },
  {
    email: SHOWCASE_USER_EMAIL,
    password: SHOWCASE_USER_PASSWORD,
    days: SHOWCASE_14_DAYS,
    assessments: [
      { offsetDays: -13, kind: 'baseline', answers: [1, 1, 2, 1, 2], takenAtHourUtc: 2 },
      { offsetDays: -6, kind: 'followup', answers: [2, 3, 2, 3, 3], takenAtHourUtc: 9 },
      { offsetDays: 0, kind: 'followup', answers: [4, 4, 4, 3, 4], takenAtHourUtc: 10 },
    ],
    coping: [
      {
        offsetDays: -11,
        suggestionKey: 'napas-4-6',
        title: 'Napas pelan 4-6',
        moodBefore: 2,
        moodAfter: 4,
        note: 'Detak jantung lebih tenang sebelum tidur.',
      },
      {
        offsetDays: -9,
        suggestionKey: 'grounding-5-4-3-2-1',
        title: 'Fokus indra 5-4-3-2-1',
        moodBefore: 2,
        moodAfter: 4,
        note: 'Berhasil mengalihkan pikiran yang sempat kewalahan.',
      },
      {
        offsetDays: -6,
        suggestionKey: 'urai-satu-langkah',
        title: 'Tulis 1 langkah terkecil 5 menit',
        moodBefore: 3,
        moodAfter: 4,
        note: 'Tugas berat terasa lebih mudah dimulai dari langkah kecil.',
      },
      {
        offsetDays: -4,
        suggestionKey: 'napas-4-6',
        title: 'Napas pelan 4-6',
        moodBefore: 4,
        moodAfter: 5,
        note: 'Menjaga fokus tetap stabil di tengah jadwal organisasi.',
      },
      {
        offsetDays: -2,
        suggestionKey: 'jalan-ringan',
        title: 'Jalan pelan 3 menit di ruangan',
        moodBefore: 4,
        moodAfter: 5,
        note: 'Mata dan bahu terasa lebih segar setelah meninggalkan layar.',
      },
      {
        offsetDays: 0,
        suggestionKey: 'urai-satu-langkah',
        title: 'Tulis 1 langkah terkecil 5 menit',
        moodBefore: 4,
        moodAfter: 5,
        note: 'Membantu menyelesaikan detail akhir presentasi dengan tenang.',
      },
    ],
    solutions: [
      {
        title: 'Pertahankan blok kerja singkat 20 menit untuk finalisasi',
        action: 'Selesaikan satu daftar cek kecil presentasi hari ini lalu tutup sesi belajar sesuai jadwal istirahat.',
        reason: 'Ritme membagi tugas menjadi langkah kecil terlihat sejalan dengan penurunan stresmu minggu ini.',
        source: 'ai',
      },
      {
        title: 'Jaga jam tidur tetap konsisten di akhir pekan',
        action: 'Pasang pengingat bersiap tidur 30 menit lebih awal dan jauhkan layar sebelum beristirahat.',
        reason: 'Pemicu tidur dan distraksi digital sempat muncul berulang di catatan dua minggu terakhir.',
        source: 'ai',
      },
      {
        title: 'Lanjutkan jeda napas pelan 4-6 di sela kuliah',
        action: 'Ambil 2 menit napas pelan setiap selesai satu sesi kuliah atau sebelum membuka tugas baru.',
        reason: 'Latihan napas pelan konsisten meningkatkan suasana hatimu pada catatan coping.',
        source: 'ai',
      },
    ],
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

export interface SeedDemoBundleResult extends SeedDemoResult {
  accounts: SeedDemoResult[];
}

async function seedSingleScenario(
  scenario: DemoScenarioSpec,
  now: Date,
): Promise<SeedDemoResult> {
  const todayLocalStr = localDate(now, DEMO_TIMEZONE);
  const startDateStr = shiftDate(todayLocalStr, -13);
  const passwordHash = await hashPassword(scenario.password);
  const who5Catalog = loadWho5Catalog();
  const triggerLabels = Object.fromEntries(
    loadTriggersCatalog().map((t) => [t.code, t.label]),
  );

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { email: scenario.email },
      select: { id: true },
    });

    if (existing) {
      await tx.user.delete({ where: { id: existing.id } });
    }

    const user = await tx.user.create({
      data: {
        email: scenario.email,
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

    let baselineAssessmentId: string | null = null;
    for (const assessmentSpec of scenario.assessments) {
      const dateStr = shiftDate(todayLocalStr, assessmentSpec.offsetDays);
      const scored = scoreWho5(assessmentSpec.answers);
      const takenAt =
        assessmentSpec.offsetDays === 0
          ? now
          : new Date(`${dateStr}T${String(assessmentSpec.takenAtHourUtc).padStart(2, '0')}:00:00.000Z`);

      const created = await tx.assessment.create({
        data: {
          userId: user.id,
          instrument: who5Catalog.instrument,
          instrumentVersion: who5Catalog.instrumentVersion,
          kind: assessmentSpec.kind,
          answers: [...assessmentSpec.answers],
          rawScore: scored.rawScore,
          scorePct: scored.scorePct,
          takenAt,
          localDate: toDbDate(dateStr),
        },
        select: { id: true },
      });

      if (assessmentSpec.kind === 'baseline' && !baselineAssessmentId) {
        baselineAssessmentId = created.id;
      }
    }

    await tx.userSetting.create({
      data: {
        userId: user.id,
        timezone: DEMO_TIMEZONE,
        consentVersion: env.POLICY_VERSION,
        consentAt: toDbDate(startDateStr),
        aiReflectionConsent: true,
        baselineAssessmentId,
        onboardingDoneAt: toDbDate(startDateStr),
      },
    });

    const checkinIdByDate = new Map<string, string>();
    let todayUpdatedAt = now;
    let reflectionsCount = 0;

    for (const day of scenario.days) {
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

    for (const item of scenario.coping) {
      const dateStr = shiftDate(todayLocalStr, item.offsetDays);
      const createdAt =
        item.offsetDays === 0
          ? new Date(now.getTime() - 60 * 60 * 1000)
          : new Date(`${dateStr}T13:00:00.000Z`);
      await tx.copingRating.create({
        data: {
          userId: user.id,
          suggestionKey: item.suggestionKey,
          checkinId: checkinIdByDate.get(dateStr) ?? null,
          moodBefore: item.moodBefore,
          moodAfter: item.moodAfter,
          noteEnc: encryptField(item.note),
          localDate: toDbDate(dateStr),
          createdAt,
        },
      });
    }

    const insightRows = scenario.days.map((day) => ({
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
      copingRatings: scenario.coping.map((c) => ({
        suggestionKey: c.suggestionKey,
        suggestionTitle: c.title,
        moodBefore: c.moodBefore,
        moodAfter: c.moodAfter,
      })),
      endDate: todayLocalStr,
      maxItems: INSIGHT_MAX_ITEMS,
    });

    await tx.insightBatch.create({
      data: {
        userId: user.id,
        localDate: toDbDate(todayLocalStr),
        status: 'ready',
        solutions: scenario.solutions as unknown as Prisma.InputJsonValue,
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
      email: scenario.email,
      userId: user.id,
      checkinsCount: scenario.days.length,
      copingRatingsCount: scenario.coping.length,
      reflectionsCount,
      assessmentsCount: scenario.assessments.length,
      insightsCount: candidates.length,
      solutionsCount: scenario.solutions.length,
    };
  });
}

/**
 * Mengisi data contoh realistis 14 hari untuk akun demo (`demo@mindbalance.local` & `farrel_ady_rangga@mhs.teknokrat.ac.id`).
 * Idempoten dan menolak berjalan pada `NODE_ENV=production` kecuali diberi `--allow-production`.
 */
export async function seedDemoData(options: {
  allowProduction?: boolean;
  now?: Date;
} = {}): Promise<SeedDemoBundleResult> {
  if (env.NODE_ENV === 'production' && !options.allowProduction) {
    throw new Error(
      'Penanaman data demo ditolak pada NODE_ENV=production tanpa flag --allow-production.',
    );
  }

  const now = options.now ?? new Date();
  const accounts: SeedDemoResult[] = [];
  for (const scenario of DEMO_SCENARIOS) {
    accounts.push(await seedSingleScenario(scenario, now));
  }

  const primary = accounts[0]!;
  return {
    ...primary,
    accounts,
  };
}

async function runCli(): Promise<void> {
  const allowProduction = process.argv.includes('--allow-production');
  try {
    const summary = await seedDemoData({ allowProduction });
    for (const acc of summary.accounts) {
      console.log(
        `[OK] Seed demo berhasil untuk ${acc.email}: ` +
          `${acc.checkinsCount} check-in, ${acc.copingRatingsCount} rating coping, ` +
          `${acc.reflectionsCount} refleksi, ${acc.assessmentsCount} WHO-5, ` +
          `${acc.insightsCount} insight & ${acc.solutionsCount} solusi.`,
      );
    }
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
