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
    password,
  };
}

describe('F2 Integration: Check-in Cepat, Batas Harian, Idempotensi, Rata-Rata & STRESS_STREAK', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f2test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f2test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('alur normal: buat check-in, idempotensi clientId, latest, daftar + rata-rata harian, dan meta', async () => {
    const metaRes = await request(app).get('/api/meta');
    expect(metaRes.status).toBe(200);
    expect(metaRes.body.data).toMatchObject({
      policyVersion: '1.0.0',
      limits: {
        maxCheckinsPerDay: 1,
        maxTriggersPerCheckin: 3,
        maxOtherTriggerContextLength: 100,
      },
      scales: {
        mood: { min: 1, max: 5 },
        energy: { min: 1, max: 5 },
        stress: { min: 1, max: 10 },
      },
    });

    const { userId, cookie } = await createConsentedUser(
      app,
      'normal@f2test.mindbalance.local',
    );

    // Data kosong sebelum ada check-in
    const emptyLatest = await request(app).get('/api/checkins/latest').set('Cookie', cookie);
    expect(emptyLatest.status).toBe(200);
    expect(emptyLatest.body).toEqual({
      status: 'success',
      data: { checkin: null, todayCount: 0, maxPerDay: 1 },
    });

    const emptyList = await request(app).get('/api/checkins').set('Cookie', cookie);
    expect(emptyList.status).toBe(200);
    expect(emptyList.body).toEqual({
      status: 'success',
      data: { items: [], dailyAverages: [] },
    });

    // Check-in 1: energi rendah (2), stres tinggi (8)
    const clientId1 = randomUUID();
    const res1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: clientId1, mood: 2, energy: 2, stress: 8 });
    expect(res1.status).toBe(201);
    expect(res1.body).toEqual({
      status: 'success',
      data: {
        id: expect.any(String),
        clientId: clientId1,
        mood: 2,
        energy: 2,
        stress: 8,
        localDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        seq: 1,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        context: { energyLow: true, stressHigh: true },
        triggers: [],
        otherContext: null,
        todayCount: 1,
        maxPerDay: 1,
      },
      safety: { triggered: false },
    });

    // Replay idempoten dengan clientId1 -> 200 OK, jumlah baris tetap 1
    const replay1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: clientId1, mood: 2, energy: 2, stress: 8 });
    expect(replay1.status).toBe(200);
    expect(replay1.body.data.id).toBe(res1.body.data.id);
    expect(replay1.body.data.seq).toBe(1);
    expect(await prisma.checkin.count({ where: { userId } })).toBe(1);

    // Check-in kedua pada hari yang sama dengan clientId baru -> 409 MAX_CHECKINS_PER_DAY
    const secondSameDay = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 4, energy: 4, stress: 4 });
    expect(secondSameDay.status).toBe(409);
    expect(secondSameDay.body).toEqual({
      status: 'error',
      error: {
        code: 'MAX_CHECKINS_PER_DAY',
        message: expect.any(String),
      },
    });
    expect(await prisma.checkin.count({ where: { userId } })).toBe(1);

    // GET /checkins/latest mengembalikan check-in hari ini
    const latestRes = await request(app).get('/api/checkins/latest').set('Cookie', cookie);
    expect(latestRes.status).toBe(200);
    expect(latestRes.body.data.checkin.id).toBe(res1.body.data.id);
    expect(latestRes.body.data.checkin.stress).toBe(8);
    expect(latestRes.body.data.todayCount).toBe(1);

    // GET /checkins mengembalikan daftar 1 baris hari ini + rata-rata harian
    const listRes = await request(app).get('/api/checkins').set('Cookie', cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.dailyAverages).toEqual([
      {
        localDate: res1.body.data.localDate,
        moodAvg: 2,
        energyAvg: 2,
        stressAvg: 8,
        count: 1,
      },
    ]);
  });

  it('menjaga keunikan ketat 1 check-in per hari WIB termasuk saat permintaan paralel & reset di hari berikutnya', async () => {
    const { userId, cookie } = await createConsentedUser(
      app,
      'limit@f2test.mindbalance.local',
    );

    // Dua permintaan paralel dengan clientId berbeda -> tepat satu 201 Created dan satu 409 MAX_CHECKINS_PER_DAY
    const [p1, p2] = await Promise.all([
      request(app)
        .post('/api/checkins')
        .set(CSRF_HEADERS)
        .set('Cookie', cookie)
        .send({ clientId: randomUUID(), mood: 3, energy: 3, stress: 5 }),
      request(app)
        .post('/api/checkins')
        .set(CSRF_HEADERS)
        .set('Cookie', cookie)
        .send({ clientId: randomUUID(), mood: 4, energy: 4, stress: 4 }),
    ]);
    expect([p1.status, p2.status].sort()).toEqual([201, 409]);
    expect(await prisma.checkin.count({ where: { userId } })).toBe(1);

    // Jika check-in tersebut digeser ke hari kemarin di DB, hari ini kembali 201 Created
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const yesterdayDate = new Date(`${yesterday.toISOString().slice(0, 10)}T00:00:00.000Z`);
    await prisma.checkin.updateMany({
      where: { userId },
      data: { localDate: yesterdayDate },
    });

    const nextDay = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 4, energy: 4, stress: 3 });
    expect(nextDay.status).toBe(201);
    expect(nextDay.body.data.seq).toBe(1);
    expect(await prisma.checkin.count({ where: { userId } })).toBe(2);
  });

  it('aturan dua tingkat (FR-11.8), STRESS_STREAK lintas hari (FR-11.6), maks 1x/hari (FR-11.9), & hapus kaskade', async () => {
    const { userId, cookie, password } = await createConsentedUser(
      app,
      'safety@f2test.mindbalance.local',
    );

    const todayStr = localDate(new Date(), 'Asia/Jakarta');
    const yesterdayStr = new Date(Date.parse(`${todayStr}T00:00:00.000Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    const twoDaysAgoStr = new Date(Date.parse(`${todayStr}T00:00:00.000Z`) - 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);

    // 1. Stres 9 di hari pertama -> Tingkat 1 pesan lembut (bukan layar tanda bahaya)
    const stress9 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 2, energy: 2, stress: 9 });
    expect(stress9.status).toBe(201);
    expect(stress9.body.safety).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['STRESS_HIGH_DAILY'],
      screen: 'gentle',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(0);

    // Geser check-in stres 9 ke 3 hari lalu lalu catat stres 10 sebagai hari kemarin
    const threeDaysAgoStr = new Date(Date.parse(`${todayStr}T00:00:00.000Z`) - 3 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    await prisma.checkin.update({
      where: { id: stress9.body.data.id },
      data: { localDate: new Date(`${threeDaysAgoStr}T00:00:00.000Z`) },
    });

    // 2. Stres 10 tanpa stres 10 kemarin -> Tingkat 1 (bukan streak)
    const dayTen1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 1, energy: 1, stress: 10 });
    expect(dayTen1.status).toBe(201);
    expect(dayTen1.body.safety).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['STRESS_HIGH_DAILY'],
      screen: 'gentle',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(0);

    // Pindahkan check-in stres 10 tadi ke KEMARIN
    await prisma.checkin.update({
      where: { id: dayTen1.body.data.id },
      data: {
        localDate: new Date(`${yesterdayStr}T00:00:00.000Z`),
        createdAt: new Date(Date.now() - 86_400_000),
      },
    });

    // 3. Check-in stres 10 hari ini (kemarin 10 & hari ini 10) -> Tingkat 2 crisis (STRESS_STREAK)
    const streakDay2 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 1, energy: 2, stress: 10 });
    expect(streakDay2.status).toBe(201);
    expect(streakDay2.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['STRESS_STREAK'],
      screen: 'crisis',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(1);

    // 4. Jika safety_event sebelumnya terjadi kemarin & check-in digeser ke 2 hari lalu / kemarin -> hari baru memicu 1x lagi
    await prisma.checkin.update({
      where: { id: dayTen1.body.data.id },
      data: { localDate: new Date(`${twoDaysAgoStr}T00:00:00.000Z`) },
    });
    await prisma.checkin.update({
      where: { id: streakDay2.body.data.id },
      data: { localDate: new Date(`${yesterdayStr}T00:00:00.000Z`) },
    });
    await prisma.safetyEvent.updateMany({
      where: { userId },
      data: {
        localDate: new Date(`${yesterdayStr}T00:00:00.000Z`),
        createdAt: new Date(Date.now() - 86_400_000),
      },
    });
    const nextDayStreak = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 1, energy: 1, stress: 10 });
    expect(nextDayStreak.status).toBe(201);
    expect(nextDayStreak.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['STRESS_STREAK'],
      screen: 'crisis',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(2);

    // Export menyertakan checkins & safetyEvents beserta localDate
    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.checkins).toHaveLength(4);
    expect(exported.safetyEvents).toHaveLength(2);
    expect(exported.safetyEvents[0].localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // DELETE /me menghapus checkins & safety_events via ON DELETE CASCADE
    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password });
    expect(delRes.status).toBe(204);
    expect(await prisma.checkin.count({ where: { userId } })).toBe(0);
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(0);
  });

  it('menolak input salah, pengguna tanpa consent, dan menjaga isolasi lintas pengguna', async () => {
    // Belum consent -> 403 CONSENT_REQUIRED
    const unconsentedReg = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'noconsent@f2test.mindbalance.local',
        password: 'PasswordKuat123',
        isAdultConfirmed: true,
      });
    const unconsentedCookie = unconsentedReg.headers['set-cookie'] as unknown as string[];
    const blocked = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', unconsentedCookie)
      .send({ clientId: randomUUID(), mood: 3, energy: 3, stress: 5 });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CONSENT_REQUIRED');

    const userA = await createConsentedUser(app, 'a@f2test.mindbalance.local');
    const userB = await createConsentedUser(app, 'b@f2test.mindbalance.local');

    // Validasi input salah -> 422
    for (const badBody of [
      {},
      { clientId: 'bukan-uuid', mood: 3, energy: 3, stress: 5 },
      { clientId: randomUUID(), mood: 0, energy: 3, stress: 5 },
      { clientId: randomUUID(), mood: 6, energy: 3, stress: 5 },
      { clientId: randomUUID(), mood: 3, energy: 0, stress: 5 },
      { clientId: randomUUID(), mood: 3, energy: 6, stress: 5 },
      { clientId: randomUUID(), mood: 3, energy: 3, stress: 0 },
      { clientId: randomUUID(), mood: 3, energy: 3, stress: 11 },
      { clientId: randomUUID(), mood: 3.5, energy: 3, stress: 5 },
    ]) {
      const res = await request(app)
        .post('/api/checkins')
        .set(CSRF_HEADERS)
        .set('Cookie', userA.cookie)
        .send(badBody);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    // Rentang tanggal salah -> 422
    const badRange = await request(app)
      .get('/api/checkins?from=2026-12-10&to=2026-12-01')
      .set('Cookie', userA.cookie);
    expect(badRange.status).toBe(422);

    const tooLongRange = await request(app)
      .get('/api/checkins?from=2026-01-01&to=2026-12-31')
      .set('Cookie', userA.cookie);
    expect(tooLongRange.status).toBe(422);

    // Isolasi lintas pengguna meski memakai clientId UUID identik
    const sharedClientId = randomUUID();
    const resA = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ clientId: sharedClientId, mood: 5, energy: 5, stress: 1 });
    expect(resA.status).toBe(201);

    const latestB = await request(app)
      .get('/api/checkins/latest')
      .set('Cookie', userB.cookie);
    expect(latestB.status).toBe(200);
    expect(latestB.body.data.checkin).toBeNull();

    const resB = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', userB.cookie)
      .send({ clientId: sharedClientId, mood: 1, energy: 1, stress: 9 });
    expect(resB.status).toBe(201);
    expect(resB.body.data.id).not.toBe(resA.body.data.id);
  });
});
