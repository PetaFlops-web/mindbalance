import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { localDate } from '../../src/engines/localDate.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

async function createConsentedUser(
  app: ReturnType<typeof createApp>,
  email: string,
  password = 'PasswordKuat123',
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
    .send({ policyVersion: '1.0.0', aiReflectionConsent: false });
  expect(consentRes.status).toBe(200);

  return {
    userId: regRes.body.data.user.id as string,
    cookie,
  };
}

describe('F6 Integration: Saran Coping Singkat (Prioritas Must)', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f6test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f6test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('data kosong: user baru tanpa check-in tetap menerima 3 saran dengan tipe berbeda dan hasCheckin false', async () => {
    const { cookie } = await createConsentedUser(app, 'empty@f6test.mindbalance.local');

    const res = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.completedTodayKeys).toEqual([]);
    expect(res.body.data.context).toEqual({
      hasCheckin: false,
      checkinId: null,
      localDate: null,
      mood: null,
      energy: null,
      stress: null,
      stressHigh: false,
      energyLow: false,
      triggers: [],
    });

    const suggestions = res.body.data.suggestions as Array<{ key: string; type: string; score: number }>;
    expect(suggestions).toHaveLength(3);
    expect(new Set(suggestions.map((s) => s.type)).size).toBe(3);
    expect(res.body.data.completedTodayKeys).toEqual([]);
  });

  it('data normal: memprioritaskan saran sesuai check-in terbaru & pemicu serta merotasi lewat recentKeys', async () => {
    const { cookie } = await createConsentedUser(app, 'normal@f6test.mindbalance.local');

    const checkin1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 2, energy: 2, stress: 9 });
    expect(checkin1.status).toBe(201);
    const checkinId1 = checkin1.body.data.id as string;

    const triggerRes = await request(app)
      .put(`/api/checkins/${checkinId1}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ categories: ['tugas_tenggat', 'tidur_kesehatan'] });
    expect(triggerRes.status).toBe(200);

    const highStressRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(highStressRes.status).toBe(200);
    expect(highStressRes.body.data.context).toMatchObject({
      hasCheckin: true,
      checkinId: checkinId1,
      mood: 2,
      energy: 2,
      stress: 9,
      stressHigh: true,
      energyLow: true,
      triggers: ['tidur_kesehatan', 'tugas_tenggat'],
    });

    const topSuggestions = highStressRes.body.data.suggestions as Array<{
      key: string;
      type: string;
      matchedTriggers: string[];
      score: number;
    }>;
    expect(topSuggestions).toHaveLength(3);
    expect(new Set(topSuggestions.map((s) => s.type)).size).toBe(3);
    expect(topSuggestions[0]?.matchedTriggers.length).toBeGreaterThanOrEqual(1);
    expect(topSuggestions[0]?.score).toBeGreaterThanOrEqual(topSuggestions[1]?.score ?? 0);

    // Uji rotasi penalti -2 untuk saran yang baru ditampilkan dalam 24 jam
    const rotatedRes = await request(app)
      .get(
        `/api/coping/suggestions?recentKeys=${encodeURIComponent(
          topSuggestions.map((s) => s.key).join(','),
        )}`,
      )
      .set('Cookie', cookie);
    expect(rotatedRes.status).toBe(200);
    const rotatedFirstScore = (rotatedRes.body.data.suggestions as Array<{ score: number }>)[0]?.score ?? 0;
    expect(rotatedFirstScore).toBeLessThan(topSuggestions[0]!.score);

    // Geser check-in pertama ke kemarin lalu catat check-in hari ini -> konteks coping mengikuti check-in terbaru
    await prisma.checkin.update({
      where: { id: checkinId1 },
      data: {
        localDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    });

    const checkin2 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 4, energy: 4, stress: 3 });
    expect(checkin2.status).toBe(201);

    const calmRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(calmRes.status).toBe(200);
    expect(calmRes.body.data.context).toMatchObject({
      hasCheckin: true,
      checkinId: checkin2.body.data.id,
      stress: 3,
      energy: 4,
      stressHigh: false,
      energyLow: false,
      triggers: [],
    });
  });

  it('POST /api/coping/ratings, umpan balik skor & cooldown 24j, 3x streak profesional, TEXT_MATCH, dan GET /api/coping/stats', async () => {
    const { userId, cookie } = await createConsentedUser(app, 'ratings@f6test.mindbalance.local');

    // Belum ada check-in -> 409 CHECKIN_REQUIRED
    const noCheckin = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ suggestionKey: 'napas-4-6', moodAfter: 4 });
    expect(noCheckin.status).toBe(409);
    expect(noCheckin.body.error.code).toBe('CHECKIN_REQUIRED');

    const checkin = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 2, energy: 2, stress: 8 });
    expect(checkin.status).toBe(201);

    // Validasi key tidak dikenal -> 422
    const badKey = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ suggestionKey: 'tidak-ada-di-katalog', moodAfter: 4 });
    expect(badKey.status).toBe(422);

    // Rating membaik (moodBefore 2 -> moodAfter 4, delta +2), catatan terenkripsi
    const goodRating = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        suggestionKey: 'napas-4-6',
        moodAfter: 4,
        note: 'Napas lebih teratur setelah jeda singkat.',
      });
    expect(goodRating.status).toBe(201);
    expect(goodRating.body.data).toMatchObject({
      suggestionKey: 'napas-4-6',
      moodBefore: 2,
      moodAfter: 4,
      delta: 2,
      improved: true,
      suggestAnother: false,
      unhelpfulStreak: 0,
      considerProfessionalHelp: false,
    });
    expect(goodRating.body.safety).toEqual({ triggered: false });

    const dbRating = await prisma.copingRating.findFirst({ where: { userId } });
    expect(dbRating?.noteEnc?.startsWith('v1:')).toBe(true);
    expect(dbRating?.noteEnc).not.toContain('Napas lebih teratur');

    // 3x berturut-turut tidak membaik -> considerProfessionalHelp=true + kata kunci krisis memicu TEXT_MATCH
    for (let i = 0; i < 2; i += 1) {
      const r = await request(app)
        .post('/api/coping/ratings')
        .set(CSRF_HEADERS)
        .set('Cookie', cookie)
        .send({ suggestionKey: 'regang-leher-bahu', moodAfter: 2 });
      expect(r.status).toBe(201);
      expect(r.body.data.suggestAnother).toBe(true);
      expect(r.body.data.considerProfessionalHelp).toBe(false);
    }

    const thirdUnhelpful = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        suggestionKey: 'jalan-ringan',
        moodAfter: 1,
        note: 'Rasanya ingin bunuh diri malam ini',
      });
    expect(thirdUnhelpful.status).toBe(201);
    expect(thirdUnhelpful.body.data.unhelpfulStreak).toBe(3);
    expect(thirdUnhelpful.body.data.considerProfessionalHelp).toBe(true);
    expect(thirdUnhelpful.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });

    const statsRes = await request(app)
      .get('/api/coping/stats?days=30')
      .set('Cookie', cookie);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toMatchObject({
      days: 30,
      totalRatings: 4,
      helpfulCount: 1,
      unhelpfulStreak: 3,
      considerProfessionalHelp: true,
    });
    expect(statsRes.body.data.bySuggestion.length).toBeGreaterThanOrEqual(3);
    expect(statsRes.body.data.daily).toHaveLength(1);

    // Export menyertakan copingRatings[] terdekripsi
    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.copingRatings).toHaveLength(4);
    expect(exported.copingRatings[0].note).toBe('Napas lebih teratur setelah jeda singkat.');

    // completedTodayKeys hanya mengembalikan key unik hari ini dan mengecualikan rating kemarin
    const yesterdayWib = localDate(new Date(Date.now() - 24 * 60 * 60 * 1000), 'Asia/Jakarta');
    await prisma.copingRating.update({
      where: { id: thirdUnhelpful.body.data.id },
      data: { localDate: new Date(`${yesterdayWib}T00:00:00.000Z`) },
    });

    const dupTodayRating = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ suggestionKey: 'napas-4-6', moodAfter: 4 });
    expect(dupTodayRating.status).toBe(201);

    const suggestionsAfterRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(suggestionsAfterRes.status).toBe(200);
    const completed = suggestionsAfterRes.body.data.completedTodayKeys as string[];
    expect(completed).toHaveLength(2);
    expect(completed).toEqual(expect.arrayContaining(['napas-4-6', 'regang-leher-bahu']));
    expect(completed).not.toContain('jalan-ringan');
  });

  it('input salah, otorisasi, dan isolasi lintas pengguna', async () => {
    const unauthRes = await request(app).get('/api/coping/suggestions');
    expect(unauthRes.status).toBe(401);

    const regNoConsent = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'noconsent@f6test.mindbalance.local',
        password: 'PasswordKuat123',
        isAdultConfirmed: true,
      });
    expect(regNoConsent.status).toBe(201);
    const noConsentCookie = regNoConsent.headers['set-cookie'] as unknown as string[];

    const noConsentRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', noConsentCookie);
    expect(noConsentRes.status).toBe(403);
    expect(noConsentRes.body.error.code).toBe('CONSENT_REQUIRED');

    const userA = await createConsentedUser(app, 'usera@f6test.mindbalance.local');
    const userB = await createConsentedUser(app, 'userb@f6test.mindbalance.local');

    await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ clientId: randomUUID(), mood: 1, energy: 1, stress: 10 });

    await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ suggestionKey: 'napas-4-6', moodAfter: 3 });

    const userBRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', userB.cookie);
    expect(userBRes.status).toBe(200);
    expect(userBRes.body.data.context.hasCheckin).toBe(false);
    expect(userBRes.body.data.completedTodayKeys).toEqual([]);

    const badSlug = await request(app)
      .get('/api/coping/suggestions?recentKeys=INVALID_SLUG!')
      .set('Cookie', userA.cookie);
    expect(badSlug.status).toBe(422);
    expect(badSlug.body.error.code).toBe('VALIDATION_ERROR');

    const emptyParam = await request(app)
      .get('/api/coping/suggestions?recentKeys=')
      .set('Cookie', userA.cookie);
    expect(emptyParam.status).toBe(422);
    expect(emptyParam.body.error.code).toBe('VALIDATION_ERROR');

    const tooManyKeys = Array.from({ length: 21 }, (_, idx) => `item-${idx + 1}`).join(',');
    const overLimit = await request(app)
      .get(`/api/coping/suggestions?recentKeys=${tooManyKeys}`)
      .set('Cookie', userA.cookie);
    expect(overLimit.status).toBe(422);
    expect(overLimit.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rate limiter aktif pada GET /api/coping/suggestions', async () => {
    const limitedApp = createApp({ enableRateLimit: true });
    const { cookie } = await createConsentedUser(limitedApp, 'rate@f6test.mindbalance.local');

    const res = await request(limitedApp)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.headers.ratelimit).toBeDefined();
    expect(res.headers['ratelimit-policy']).toBeDefined();
  });
});
