import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAiGateway } from '../../src/ai/gateway.js';
import { createGeminiProvider } from '../../src/ai/providers/gemini.js';
import type { DeidentifiedInsightFact } from '../../src/ai/types.js';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { localDate } from '../../src/engines/localDate.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

function addDays(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

async function createConsentedUser(
  app: ReturnType<typeof createApp>,
  email: string,
  password = 'PasswordKuat123',
  aiReflectionConsent = false,
) {
  const regRes = await request(app)
    .post('/api/auth/register')
    .set(CSRF_HEADERS)
    .send({ email, password, isAdultConfirmed: true });
  expect(regRes.status).toBe(201);
  const cookie = regRes.headers['set-cookie'] as unknown as string[];

  const consentRes = await request(app)
    .post('/api/me/consent')
    .set(CSRF_HEADERS)
    .set('Cookie', cookie)
    .send({ policyVersion: '1.0.0', aiReflectionConsent });
  expect(consentRes.status).toBe(200);

  return {
    userId: regRes.body.data.user.id as string,
    cookie,
    password,
  };
}

describe('F9 Integration: Insight AI, Kenapa Muncul Ini?, & Fallback Tanpa AI', () => {
  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f9test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f9test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('kurang dari 5 hari berbeda mengembalikan insufficient_data tanpa memakai kuota AI', async () => {
    const providerSpy = vi.fn();
    const app = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: {
          name: 'spy',
          isConfigured: () => true,
          generateJson: providerSpy,
        },
      }),
    });

    const user = await createConsentedUser(
      app,
      `insufficient-${Date.now()}@f9test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    // Hanya 2 hari berbeda (< 5 hari berbeda)
    await prisma.checkin.createMany({
      data: [
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: user.userId,
          localDate: new Date(`${todayWib}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 2,
          stress: 8,
        },
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: user.userId,
          localDate: new Date(`${addDays(todayWib, -1)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 4,
          stress: 4,
        },
      ],
    });

    const res = await request(app).get('/api/insights').set('Cookie', user.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'insufficient_data',
      daysWithCheckin: 2,
      required: 5,
      items: [],
    });
    expect(res.body.data.solutions.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.solutions.every((s: { source: string }) => s.source === 'template')).toBe(
      true,
    );
    expect(providerSpy).not.toHaveBeenCalled();
    expect(await prisma.aiUsage.count({ where: { userId: user.userId } })).toBe(0);
    expect(await prisma.insightBatch.count({ where: { userId: user.userId } })).toBe(0);
  });

  it('>= 5 hari tanpa pola signifikan mengembalikan no_pattern + solusi templat dan disimpan tanpa AI', async () => {
    const providerSpy = vi.fn();
    const app = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: {
          name: 'spy',
          isConfigured: () => true,
          generateJson: providerSpy,
        },
      }),
    });

    const user = await createConsentedUser(
      app,
      `nopattern-${Date.now()}@f9test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    for (let i = 0; i < 5; i += 1) {
      await prisma.checkin.create({
        data: {
          userId: user.userId,
          clientId: randomUUID(),
          localDate: new Date(`${addDays(todayWib, -i)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 3,
          stress: 5,
        },
      });
    }

    const res = await request(app).get('/api/insights').set('Cookie', user.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('no_pattern');
    expect(res.body.data.daysWithCheckin).toBe(5);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.solutions.length).toBeGreaterThanOrEqual(2);
    expect(providerSpy).not.toHaveBeenCalled();
    expect(await prisma.insightBatch.count({ where: { userId: user.userId } })).toBe(1);
    expect(await prisma.aiUsage.count({ where: { userId: user.userId } })).toBe(0);
  });

  it('alur normal: AI 2 peran (items + solutions), refleksi PII-scrubbed, regenerasi saat edit check-in, cache DB, Kenapa Muncul Ini, IDOR, ekspor & kaskade', async () => {
    const capturedInputs: unknown[] = [];
    const providerSpy = vi.fn(
      async (req: { input: unknown; schema: { parse: (d: unknown) => unknown } }) => {
        capturedInputs.push(req.input);
        const input = req.input as { candidates: DeidentifiedInsightFact[] };
        return req.schema.parse({
          items: input.candidates.map((item) => ({
            id: item.id,
            text:
              item.type === 'top_trigger'
                ? `Tampaknya pemicu ${item.facts.label} muncul ${item.facts.count} kali dari ${item.facts.totalCheckins} catatan.`
                : `Tampaknya pola ${item.type} terlihat dengan selisih ${item.facts.diff}.`,
          })),
          solutions: [
            {
              title: 'Bagi tugas menjadi 15 menit',
              action: 'Pilih satu paragraf paling ringan dan kerjakan selama 15 menit.',
              reason: 'Pemicu tugas terlihat dominan dalam catatan dua minggu terakhir.',
            },
            {
              title: 'Jeda napas sebelum belajar',
              action: 'Lakukan napas pelan 4-6 sebanyak empat putaran sebelum membuka materi.',
              reason: 'Membantu menenangkan ketegangan ketika tingkat stres meningkat.',
            },
          ],
        });
      },
    );

    const app = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: {
          name: 'deterministic-spy',
          isConfigured: () => true,
          generateJson: providerSpy,
        },
      }),
    });

    const userA = await createConsentedUser(
      app,
      `ready-a-${Date.now()}@f9test.mindbalance.local`,
      'PasswordKuat123',
      true,
    );
    const userB = await createConsentedUser(
      app,
      `ready-b-${Date.now()}@f9test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    // Refleksi mengandung PII email & nomor telepon (wajib di-scrub sebelum dikirim ke AI!)
    await request(app)
      .put(`/api/reflections/${todayWib}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({
        hard: 'Kesulitan presentasi lab, hubungi rahasia@kampus.ac.id atau 081234567890.',
        good: 'Masih sempat beristirahat di malam hari.',
      });

    // 7 hari historis (i=1..7; minggu lalu stress 2, minggu ini stress 8) + catatan coping pribadi
    for (let i = 1; i <= 7; i += 1) {
      const ci = await prisma.checkin.create({
        data: {
          userId: userA.userId,
          clientId: randomUUID(),
          localDate: new Date(`${addDays(todayWib, -i)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 3,
          stress: i >= 4 ? 2 : 8,
          triggers: { create: [{ category: 'tugas_tenggat' }] },
        },
      });
      if (i === 1) {
        await request(app)
          .post('/api/coping/ratings')
          .set(CSRF_HEADERS)
          .set('Cookie', userA.cookie)
          .send({
            suggestionKey: 'napas-4-6',
            moodAfter: 4,
            checkinId: ci.id,
            note: 'CATATAN_COPING_RAHASIA_TIDAK_KE_AI',
          });
      }
    }

    // Panggilan ke-1 -> panggil AI sekali, simpan batch + solutions + ai_usage=1
    const firstRes = await request(app).get('/api/insights').set('Cookie', userA.cookie);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.data.status).toBe('ready');
    expect(firstRes.body.data.disclaimer).toBe('Ini gambaran dari catatanmu, bukan diagnosis.');
    expect(firstRes.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(firstRes.body.data.items.length).toBeLessThanOrEqual(3);
    expect(firstRes.body.data.solutions).toHaveLength(2);
    expect(firstRes.body.data.solutions[0].source).toBe('ai');
    expect(providerSpy).toHaveBeenCalledTimes(1);

    // Pastikan muatan AI menyamarkan PII, menyertakan refleksi tersaring, dan TIDAK pernah kirim userId/email/catatan coping
    const serializedInput = JSON.stringify(capturedInputs[0]);
    expect(serializedInput).toContain('[disaring]');
    expect(serializedInput).not.toContain('rahasia@kampus.ac.id');
    expect(serializedInput).not.toContain('081234567890');
    expect(serializedInput).not.toContain('CATATAN_COPING_RAHASIA_TIDAK_KE_AI');
    expect(serializedInput).not.toContain(userA.userId);
    expect(serializedInput).not.toContain('f9test.mindbalance.local');

    // Panggilan ke-2 hari yang sama tanpa check-in baru -> pakai cache DB tanpa panggil AI lagi
    const secondRes = await request(app).get('/api/insights').set('Cookie', userA.cookie);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data).toEqual(firstRes.body.data);
    expect(providerSpy).toHaveBeenCalledTimes(1);

    // Pengguna mengisi check-in 1x/hari untuk hari ini -> mengizinkan regenerasi dalam batas kuota harian
    const todayCheckinRes = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ clientId: randomUUID(), mood: 4, energy: 4, stress: 5 });
    expect(todayCheckinRes.status).toBe(201);

    const regenRes = await request(app).get('/api/insights').set('Cookie', userA.cookie);
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.status).toBe('ready');
    expect(providerSpy).toHaveBeenCalledTimes(2);

    const usageRow = await prisma.aiUsage.findUnique({
      where: {
        userId_localDate: {
          userId: userA.userId,
          localDate: new Date(`${todayWib}T00:00:00.000Z`),
        },
      },
    });
    expect(usageRow?.count).toBe(2);

    // GET /api/insights/:id/explanation -> templat deterministik berbasis facts terbaru pasca-regenerasi
    const targetInsightId = regenRes.body.data.items[0].id as string;
    expect(targetInsightId).not.toBe(firstRes.body.data.items[0].id);
    const explainRes = await request(app)
      .get(`/api/insights/${targetInsightId}/explanation`)
      .set('Cookie', userA.cookie);
    expect(explainRes.status).toBe(200);
    expect(explainRes.body.data).toMatchObject({
      insightId: targetInsightId,
      disclaimer: 'Ini gambaran dari catatanmu, bukan diagnosis.',
    });
    expect(explainRes.body.data.explanation.length).toBeGreaterThan(15);

    // Isolasi IDOR: userB mengakses insight milik userA -> 404 NOT_FOUND
    const idorRes = await request(app)
      .get(`/api/insights/${targetInsightId}/explanation`)
      .set('Cookie', userB.cookie);
    expect(idorRes.status).toBe(404);
    expect(idorRes.body.error.code).toBe('NOT_FOUND');

    // UUID tidak valid -> 422
    const badUuidRes = await request(app)
      .get('/api/insights/bukan-uuid/explanation')
      .set('Cookie', userA.cookie);
    expect(badUuidRes.status).toBe(422);

    // Ekspor & Kaskade Delete
    const exportRes = await request(app).get('/api/me/export').set('Cookie', userA.cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.insightBatches).toHaveLength(1);
    expect(exported.aiUsage).toHaveLength(1);

    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ password: userA.password });
    expect(delRes.status).toBe(204);
    expect(await prisma.insightBatch.count({ where: { userId: userA.userId } })).toBe(0);
    expect(await prisma.insight.count({ where: { userId: userA.userId } })).toBe(0);
    expect(await prisma.aiUsage.count({ where: { userId: userA.userId } })).toBe(0);
  });

  it('fallback netral (status=unavailable 200) bila Gemini gagal/belum disetel atau output ditolak guard, sedangkan GET /trends tetap berjalan', async () => {
    // Kasus 1: Gemini tanpa API key (belum dikonfigurasi -> fallback netral tanpa kuota terbakar)
    const appNoKey = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: createGeminiProvider({ apiKey: undefined, model: 'gemini-2.5-flash' }),
      }),
    });

    const user = await createConsentedUser(
      appNoKey,
      `fallback-${Date.now()}@f9test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    for (let i = 0; i < 6; i += 1) {
      await prisma.checkin.create({
        data: {
          userId: user.userId,
          clientId: randomUUID(),
          localDate: new Date(`${addDays(todayWib, -i)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 3,
          stress: i >= 3 ? 2 : 8,
          triggers: { create: [{ category: 'tugas_tenggat' }] },
        },
      });
    }

    const noKeyRes = await request(appNoKey).get('/api/insights').set('Cookie', user.cookie);
    expect(noKeyRes.status).toBe(200);
    expect(noKeyRes.body.data.status).toBe('unavailable');
    expect(noKeyRes.body.data.items).toEqual([]);
    expect(noKeyRes.body.data.solutions.length).toBeGreaterThanOrEqual(2);
    expect(noKeyRes.body.data.solutions.every((s: { source: string }) => s.source === 'template')).toBe(
      true,
    );
    expect(await prisma.insightBatch.count({ where: { userId: user.userId } })).toBe(0);

    // Kasus 2: Provider mengembalikan teks diagnosis terlarang -> ditolak guard & jatuh ke unavailable + solusi templat
    const appGuardReject = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: {
          name: 'bad-medical-output',
          isConfigured: () => true,
          async generateJson(req) {
            const input = req.input as { candidates: DeidentifiedInsightFact[] };
            return req.schema.parse({
              items: input.candidates.map((item) => ({
                id: item.id,
                text: 'Tampaknya kamu menderita gangguan kecemasan berat dan butuh obat.',
              })),
              solutions: [
                {
                  title: 'Istirahat terarah',
                  action: 'Berhenti sejenak selama sepuluh menit untuk menenangkan napas.',
                  reason: 'Membantu meredakan ketegangan ringan.',
                },
                {
                  title: 'Langkah kecil',
                  action: 'Pilih satu tugas paling kecil dan kerjakan lima menit saja.',
                  reason: 'Mengurangi rasa kewalahan menghadapi tugas.',
                },
              ],
            });
          },
        },
      }),
    });

    const guardRes = await request(appGuardReject).get('/api/insights').set('Cookie', user.cookie);
    expect(guardRes.status).toBe(200);
    expect(guardRes.body.data.status).toBe('unavailable');
    expect(guardRes.body.data.solutions.length).toBeGreaterThanOrEqual(2);
    expect(await prisma.insightBatch.count({ where: { userId: user.userId } })).toBe(0);

    // Layanan tren F8 tetap berfungsi normal walau AI gagal (FR-9.5, NFR-REL-01)
    const trendsRes = await request(appGuardReject).get('/api/trends').set('Cookie', user.cookie);
    expect(trendsRes.status).toBe(200);
    expect(trendsRes.body.data.hasAnyData).toBe(true);
  });

  it('menolak permintaan tanpa sesi (401) dan tanpa consent (403)', async () => {
    const app = createApp({ enableRateLimit: false });
    const unauth = await request(app).get('/api/insights');
    expect(unauth.status).toBe(401);

    const regRes = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: `noconsent-${Date.now()}@f9test.mindbalance.local`,
        password: 'PasswordKuat123',
        isAdultConfirmed: true,
      });
    expect(regRes.status).toBe(201);
    const cookie = regRes.headers['set-cookie'] as unknown as string[];

    const noConsent = await request(app).get('/api/insights').set('Cookie', cookie);
    expect(noConsent.status).toBe(403);
    expect(noConsent.body.error.code).toBe('CONSENT_REQUIRED');
  });

  it('aiReflectionConsent=false mengosongkan recentReflections ke Gemini; mengubahnya ke true via PATCH /api/me/settings mengaktifkan kembali pengiriman refleksi tersaring', async () => {
    const capturedInputs: Array<{
      candidates: DeidentifiedInsightFact[];
      solutionContext?: { recentReflections?: unknown[] };
    }> = [];
    const providerSpy = vi.fn(
      async (req: { input: unknown; schema: { parse: (d: unknown) => unknown } }) => {
        const input = req.input as {
          candidates: DeidentifiedInsightFact[];
          solutionContext?: { recentReflections?: unknown[] };
        };
        capturedInputs.push(input);
        return req.schema.parse({
          items: input.candidates.map((item) => ({
            id: item.id,
            text:
              item.type === 'top_trigger'
                ? `Tampaknya pemicu ${item.facts.label} muncul ${item.facts.count} kali dari ${item.facts.totalCheckins} catatan.`
                : `Tampaknya pola ${item.type} terlihat dengan selisih ${item.facts.diff}.`,
          })),
          solutions: [
            {
              title: 'Bagi tugas menjadi 15 menit',
              action: 'Pilih satu paragraf paling ringan dan kerjakan selama 15 menit.',
              reason: 'Pemicu tugas terlihat dominan dalam catatan dua minggu terakhir.',
            },
            {
              title: 'Jeda napas sebelum belajar',
              action: 'Lakukan napas pelan 4-6 sebanyak empat putaran sebelum membuka materi.',
              reason: 'Membantu menenangkan ketegangan ketika tingkat stres meningkat.',
            },
          ],
        });
      },
    );

    const app = createApp({
      enableRateLimit: false,
      insightsAiGateway: createAiGateway({
        provider: {
          name: 'consent-spy',
          isConfigured: () => true,
          generateJson: providerSpy,
        },
      }),
    });

    const userNoRef = await createConsentedUser(
      app,
      `noref-consent-${Date.now()}@f9test.mindbalance.local`,
      'PasswordKuat123',
      false,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    await request(app)
      .put(`/api/reflections/${todayWib}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userNoRef.cookie)
      .send({
        hard: 'REFLEKSI_RAHASIA_NO_CONSENT hubungi rahasia@kampus.ac.id',
        good: 'Masih sempat beristirahat malam.',
      });

    for (let i = 1; i <= 7; i += 1) {
      await prisma.checkin.create({
        data: {
          userId: userNoRef.userId,
          clientId: randomUUID(),
          localDate: new Date(`${addDays(todayWib, -i)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 3,
          stress: i >= 4 ? 2 : 8,
          triggers: { create: [{ category: 'tugas_tenggat' }] },
        },
      });
    }

    const resDenied = await request(app).get('/api/insights').set('Cookie', userNoRef.cookie);
    expect(resDenied.status).toBe(200);
    expect(resDenied.body.data.status).toBe('ready');
    expect(providerSpy).toHaveBeenCalledTimes(1);
    expect(capturedInputs[0]?.solutionContext?.recentReflections).toEqual([]);
    const deniedSerialized = JSON.stringify(capturedInputs[0]);
    expect(deniedSerialized).not.toContain('REFLEKSI_RAHASIA_NO_CONSENT');
    expect(deniedSerialized).not.toContain('Masih sempat beristirahat malam');

    // User lain awalnya false -> ubah ke true sebelum batch terbentuk -> refleksi tersaring ikut terkirim
    const userToggled = await createConsentedUser(
      app,
      `toggled-consent-${Date.now()}@f9test.mindbalance.local`,
      'PasswordKuat123',
      false,
    );

    await request(app)
      .put(`/api/reflections/${todayWib}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userToggled.cookie)
      .send({
        hard: 'REFLEKSI_SETELAH_CONSENT hubungi budi@kampus.ac.id',
        good: 'Diskusi kelompok lancar.',
      });

    for (let i = 1; i <= 7; i += 1) {
      await prisma.checkin.create({
        data: {
          userId: userToggled.userId,
          clientId: randomUUID(),
          localDate: new Date(`${addDays(todayWib, -i)}T00:00:00.000Z`),
          seq: 1,
          mood: 3,
          energy: 3,
          stress: i >= 4 ? 2 : 8,
          triggers: { create: [{ category: 'tugas_tenggat' }] },
        },
      });
    }

    const toggleRes = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', userToggled.cookie)
      .send({ aiReflectionConsent: true });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.aiReflectionConsent).toBe(true);

    const resAllowed = await request(app).get('/api/insights').set('Cookie', userToggled.cookie);
    expect(resAllowed.status).toBe(200);
    expect(resAllowed.body.data.status).toBe('ready');
    expect(providerSpy).toHaveBeenCalledTimes(2);
    expect(capturedInputs[1]?.solutionContext?.recentReflections?.length).toBe(1);
    const allowedSerialized = JSON.stringify(capturedInputs[1]);
    expect(allowedSerialized).toContain('REFLEKSI_SETELAH_CONSENT');
    expect(allowedSerialized).toContain('[disaring]');
    expect(allowedSerialized).not.toContain('budi@kampus.ac.id');
  });
});
