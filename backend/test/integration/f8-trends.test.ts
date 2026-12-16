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

function addDays(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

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

describe('F8 Integration: Grafik Tren Pribadi (Must)', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f8test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f8test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('menolak permintaan tanpa sesi (401) dan tanpa consent (403 CONSENT_REQUIRED)', async () => {
    const unauthRes = await request(app).get('/api/trends');
    expect(unauthRes.status).toBe(401);

    const regRes = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: `noconsent-${Date.now()}@f8test.mindbalance.local`,
        password: 'PasswordKuat123',
        isAdultConfirmed: true,
      });
    expect(regRes.status).toBe(201);
    const cookie = regRes.headers['set-cookie'] as unknown as string[];

    const noConsentRes = await request(app).get('/api/trends').set('Cookie', cookie);
    expect(noConsentRes.status).toBe(403);
    expect(noConsentRes.body.error.code).toBe('CONSENT_REQUIRED');
  });

  it('menolak parameter kueri tidak valid (range invalid, tanggal kalender palsu, atau end masa depan)', async () => {
    const { cookie } = await createConsentedUser(
      app,
      `invalid-q-${Date.now()}@f8test.mindbalance.local`,
    );

    const badRange = await request(app)
      .get('/api/trends?range=year')
      .set('Cookie', cookie);
    expect(badRange.status).toBe(422);
    expect(badRange.body.error.code).toBe('VALIDATION_ERROR');

    const badCalDate = await request(app)
      .get('/api/trends?range=week&end=2026-02-30')
      .set('Cookie', cookie);
    expect(badCalDate.status).toBe(422);
    expect(badCalDate.body.error.code).toBe('VALIDATION_ERROR');

    const tomorrowWib = addDays(localDate(new Date(), 'Asia/Jakarta'), 1);
    const futureRes = await request(app)
      .get(`/api/trends?range=week&end=${tomorrowWib}`)
      .set('Cookie', cookie);
    expect(futureRes.status).toBe(422);
    expect(futureRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('mengembalikan keadaan kosong ramah (hasAnyData=false, 7 dan 30 titik null) untuk pengguna baru', async () => {
    const { cookie } = await createConsentedUser(
      app,
      `empty-${Date.now()}@f8test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');

    const weekRes = await request(app).get('/api/trends').set('Cookie', cookie);
    expect(weekRes.status).toBe(200);
    expect(weekRes.body.data.range).toBe('week');
    expect(weekRes.body.data.endDate).toBe(todayWib);
    expect(weekRes.body.data.startDate).toBe(addDays(todayWib, -6));
    expect(weekRes.body.data.hasAnyData).toBe(false);
    expect(weekRes.body.data.series).toHaveLength(7);
    for (const point of weekRes.body.data.series) {
      expect(point).toMatchObject({
        mood: null,
        energy: null,
        stress: null,
        hasCheckin: false,
      });
    }
    expect(weekRes.body.data.weeklyComparison.direction).toBe('insufficient_data');

    const monthRes = await request(app)
      .get('/api/trends?range=month')
      .set('Cookie', cookie);
    expect(monthRes.status).toBe(200);
    expect(monthRes.body.data.range).toBe('month');
    expect(monthRes.body.data.startDate).toBe(addDays(todayWib, -29));
    expect(monthRes.body.data.hasAnyData).toBe(false);
    expect(monthRes.body.data.series).toHaveLength(30);
  });

  it('menghitung seri harian, celah null, weeklyComparison, end historis, dan isolasi antar pengguna', async () => {
    const userA = await createConsentedUser(
      app,
      `usera-${Date.now()}@f8test.mindbalance.local`,
    );
    const userB = await createConsentedUser(
      app,
      `userb-${Date.now()}@f8test.mindbalance.local`,
    );

    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    const twoDaysAgo = addDays(todayWib, -2);
    const fiveDaysAgo = addDays(todayWib, -5);
    const eightDaysAgo = addDays(todayWib, -8);

    // User A: check-in 1x hari ini (4, 3, 5), plus historis 2, 5, 8 hari lalu
    const ci1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ clientId: randomUUID(), mood: 4, energy: 3, stress: 5 });
    expect(ci1.status).toBe(201);

    const ci2 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ clientId: randomUUID(), mood: 3, energy: 4, stress: 6 });
    expect(ci2.status).toBe(409);

    await prisma.checkin.createMany({
      data: [
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: userA.userId,
          localDate: new Date(`${twoDaysAgo}T00:00:00.000Z`),
          seq: 1,
          mood: 5,
          energy: 4,
          stress: 2,
        },
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: userA.userId,
          localDate: new Date(`${fiveDaysAgo}T00:00:00.000Z`),
          seq: 1,
          mood: 1,
          energy: 2,
          stress: 9,
        },
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: userA.userId,
          localDate: new Date(`${eightDaysAgo}T00:00:00.000Z`),
          seq: 1,
          mood: 4,
          energy: 4,
          stress: 4,
        },
        // User B memiliki data di hari kosongnya User A (-1) -> tidak boleh bocor ke User A!
        {
          id: randomUUID(),
          clientId: randomUUID(),
          userId: userB.userId,
          localDate: new Date(`${addDays(todayWib, -1)}T00:00:00.000Z`),
          seq: 1,
          mood: 5,
          energy: 5,
          stress: 1,
        },
      ],
    });

    const weekRes = await request(app)
      .get('/api/trends?range=week')
      .set('Cookie', userA.cookie);
    expect(weekRes.status).toBe(200);
    expect(weekRes.body.data.hasAnyData).toBe(true);
    expect(weekRes.body.data.series).toHaveLength(7);

    const byDate = new Map(
      (weekRes.body.data.series as Array<Record<string, unknown>>).map((p) => [
        p.date as string,
        p,
      ]),
    );

    expect(byDate.get(todayWib)).toEqual({
      date: todayWib,
      mood: 4,
      energy: 3,
      stress: 5,
      hasCheckin: true,
    });
    expect(byDate.get(addDays(todayWib, -1))).toEqual({
      date: addDays(todayWib, -1),
      mood: null,
      energy: null,
      stress: null,
      hasCheckin: false,
    });
    expect(byDate.get(twoDaysAgo)).toEqual({
      date: twoDaysAgo,
      mood: 5,
      energy: 4,
      stress: 2,
      hasCheckin: true,
    });
    expect(byDate.get(fiveDaysAgo)).toEqual({
      date: fiveDaysAgo,
      mood: 1,
      energy: 2,
      stress: 9,
      hasCheckin: true,
    });

    expect(weekRes.body.data.weeklyComparison).toMatchObject({
      direction: 'higher',
      currentWeek: {
        daysLogged: 3,
        peakDay: { date: fiveDaysAgo, stress: 9 },
      },
      previousWeek: {
        daysLogged: 1,
        avgStress: 4,
      },
    });

    // Jendela historis berakhir kemarin -> check-in hari ini tidak termasuk, hanya data A sampai kemarin
    const yesterday = addDays(todayWib, -1);
    const pastWeekRes = await request(app)
      .get(`/api/trends?range=week&end=${yesterday}`)
      .set('Cookie', userA.cookie);
    expect(pastWeekRes.status).toBe(200);
    expect(pastWeekRes.body.data.endDate).toBe(yesterday);
    expect(pastWeekRes.body.data.startDate).toBe(addDays(yesterday, -6));
    const pastSeries = pastWeekRes.body.data.series as Array<{ date: string; hasCheckin: boolean }>;
    expect(pastSeries.some((p) => p.date === todayWib)).toBe(false);
    expect(pastSeries.find((p) => p.date === yesterday)?.hasCheckin).toBe(false);
    expect(pastSeries.find((p) => p.date === twoDaysAgo)?.hasCheckin).toBe(true);
  });
});
