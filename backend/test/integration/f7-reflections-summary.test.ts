import { randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { localDate } from '../../src/engines/localDate.js';
import { createLogger } from '../../src/middleware/logger.js';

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

describe('F7 Integration: Refleksi Satu Kalimat, Ringkasan Hari, & lastActiveLocalDate', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f7test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f7test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('alur normal: enkripsi AES-256-GCM di DB, upsert, TEXT_MATCH + idiom & cap 1x/hari, day-summary, lastActiveLocalDate, export, & cascade delete', async () => {
    const { userId, cookie, password } = await createConsentedUser(
      app,
      'normal@f7test.mindbalance.local',
    );

    const todayStr = localDate(new Date(), 'Asia/Jakarta');

    // User baru belum beraktivitas -> lastActiveLocalDate null
    const meInitial = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meInitial.status).toBe(200);
    expect(meInitial.body.data.lastActiveLocalDate).toBeNull();

    // 1. Check-in hari ini + pemicu 'lainnya' + otherContext + coping rating
    const ciRes = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 3, energy: 2, stress: 7 });
    expect(ciRes.status).toBe(201);
    const checkinId = ciRes.body.data.id as string;

    await request(app)
      .put(`/api/checkins/${checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        categories: ['tugas_tenggat', 'lainnya'],
        otherContext: 'Menyesuaikan jadwal praktikum lab',
      });

    await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ suggestionKey: 'napas-4-6', moodAfter: 4 });

    // 2. PUT refleksi normal -> terenkripsi v1: di DB
    const hardText = 'Materi praktikum lumayan padat sore ini';
    const goodText = 'Berhasil mengerjakan 2 bagian laporan dengan tenang';
    const putNormal = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: `  ${hardText}  `, good: goodText });

    expect(putNormal.status).toBe(200);
    expect(putNormal.body.safety).toEqual({ triggered: false });
    expect(putNormal.body.data).toMatchObject({
      localDate: todayStr,
      hard: hardText,
      good: goodText,
    });

    const dbRow = await prisma.reflection.findFirst({ where: { userId } });
    expect(dbRow).not.toBeNull();
    expect(dbRow?.hardEnc?.startsWith('v1:')).toBe(true);
    expect(dbRow?.goodEnc?.startsWith('v1:')).toBe(true);
    expect(dbRow?.hardEnc).not.toContain(hardText);
    expect(dbRow?.goodEnc).not.toContain(goodText);

    // 3. Upsert idiom non-harfiah -> tetap 1 baris di DB dan tidak memicu TEXT_MATCH
    const putIdiom = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        hard: 'Capek setengah mati garap revisi',
        good: 'Teman bantu jelasin error',
      });
    expect(putIdiom.status).toBe(200);
    expect(putIdiom.body.safety).toEqual({ triggered: false });
    expect(await prisma.reflection.count({ where: { userId } })).toBe(1);

    // 4. GET /day-summary sesuai SDD v1.4 §8.7 (checkin, triggers, otherContext, copingActivities, reflection, stressComparison7d)
    const summaryRes = await request(app)
      .get(`/api/day-summary?date=${todayStr}`)
      .set('Cookie', cookie);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toMatchObject({
      localDate: todayStr,
      checkin: {
        id: checkinId,
        mood: 3,
        energy: 2,
        stress: 7,
      },
      triggers: ['lainnya', 'tugas_tenggat'],
      otherContext: 'Menyesuaikan jadwal praktikum lab',
      copingActivities: [
        {
          suggestionKey: 'napas-4-6',
          moodBefore: 3,
          moodAfter: 4,
          delta: 1,
        },
      ],
      reflection: {
        hard: 'Capek setengah mati garap revisi',
        good: 'Teman bantu jelasin error',
      },
      stressComparison7d: {
        sevenDayStressAvg: 7,
        stressDiffFrom7DayAvg: 0,
        sampleDays: 1,
      },
    });

    // 5. GET /me menyertakan lastActiveLocalDate = todayStr
    const meActive = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meActive.status).toBe(200);
    expect(meActive.body.data.lastActiveLocalDate).toBe(todayStr);

    // 6. Teks kata kunci memicu TEXT_MATCH Tingkat 2 (crisis) dan pemanggilan ulang hari sama ter-cap (FR-11.9)
    const putCrisis = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: 'Rasanya 1ng1n m4t111 malam ini' });
    expect(putCrisis.status).toBe(200);
    expect(putCrisis.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(1);

    const putCrisisAgainSameDay = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: 'Pikiran mau b*n*h d*r* lagi' });
    expect(putCrisisAgainSameDay.status).toBe(200);
    expect(putCrisisAgainSameDay.body.safety).toEqual({ triggered: false });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(1);

    // 7. Export menyertakan reflections terdekripsi; DELETE /me menghapus via cascade
    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.reflections).toHaveLength(1);
    expect(exported.reflections[0]).toMatchObject({
      localDate: todayStr,
      hard: 'Pikiran mau b*n*h d*r* lagi',
      good: null,
    });

    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password });
    expect(delRes.status).toBe(204);
    expect(await prisma.reflection.count({ where: { userId } })).toBe(0);
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(0);
  });

  it('data kosong: boleh melewati refleksi ({} / null / spasi) dan ringkasan hari kosong valid', async () => {
    const { cookie } = await createConsentedUser(app, 'empty@f7test.mindbalance.local');
    const todayStr = localDate(new Date(), 'Asia/Jakarta');

    const skipRes = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: '   ', good: null });
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data).toMatchObject({
      localDate: todayStr,
      hard: null,
      good: null,
    });
    expect(skipRes.body.safety).toEqual({ triggered: false });

    const emptyDateSummary = await request(app)
      .get('/api/day-summary?date=2025-01-10')
      .set('Cookie', cookie);
    expect(emptyDateSummary.status).toBe(200);
    expect(emptyDateSummary.body.data).toEqual({
      localDate: '2025-01-10',
      checkin: null,
      triggers: [],
      otherContext: null,
      copingActivities: [],
      reflection: null,
      stressComparison7d: {
        sevenDayStressAvg: null,
        stressDiffFrom7DayAvg: null,
        sampleDays: 0,
      },
    });
  });

  it('validasi input salah, isolasi lintas pengguna, guard, redaction pino, & rate limit', async () => {
    const userA = await createConsentedUser(app, 'usera@f7test.mindbalance.local');
    const userB = await createConsentedUser(app, 'userb@f7test.mindbalance.local');

    const todayStr = localDate(new Date(), 'Asia/Jakarta');
    const tomorrowStr = new Date(Date.parse(`${todayStr}T00:00:00.000Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);

    // Tanggal masa depan -> 422
    const futureRes = await request(app)
      .put(`/api/reflections/${tomorrowStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ hard: 'Coba isi besok' });
    expect(futureRes.status).toBe(422);
    expect(futureRes.body.error.code).toBe('VALIDATION_ERROR');

    // Tanggal kalender tidak sah -> 422
    const invalidDateRes = await request(app)
      .put('/api/reflections/2026-02-30')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ hard: 'Coba feb 30' });
    expect(invalidDateRes.status).toBe(422);

    // Melebihi 280 karakter -> 422
    const tooLongRes = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ hard: 'x'.repeat(281) });
    expect(tooLongRes.status).toBe(422);

    // User A isi refleksi; User B tetap melihat day-summary & lastActiveLocalDate kosong
    await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ hard: 'Rahasia A', good: 'Baik A' });

    const summaryB = await request(app)
      .get(`/api/day-summary?date=${todayStr}`)
      .set('Cookie', userB.cookie);
    expect(summaryB.status).toBe(200);
    expect(summaryB.body.data.reflection).toBeNull();

    const meB = await request(app).get('/api/me').set('Cookie', userB.cookie);
    expect(meB.body.data.lastActiveLocalDate).toBeNull();

    // Tanpa sesi -> 401; tanpa CSRF -> 403
    expect(
      (await request(app).put(`/api/reflections/${todayStr}`).set(CSRF_HEADERS).send({})).status,
    ).toBe(401);
    expect((await request(app).get('/api/day-summary')).status).toBe(401);

    // Redaction pino tidak mencetak hard/good/hardEnc/goodEnc
    let captured = '';
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        captured += chunk.toString();
        callback();
      },
    });
    const redactedLogger = createLogger(stream);
    redactedLogger.level = 'info';
    redactedLogger.info({
      hard: 'CatatanRahasiaBerat',
      good: 'CatatanRahasiaBaik',
      hardEnc: 'v1:iv:ct:tag',
    });
    expect(captured).not.toContain('CatatanRahasiaBerat');
    expect(captured).not.toContain('CatatanRahasiaBaik');
    expect(captured).not.toContain('v1:iv:ct:tag');
    expect(captured).toContain('[REDACTED]');

    // Rate limit aktif
    const limitedApp = createApp({ enableRateLimit: true });
    const rateUser = await createConsentedUser(limitedApp, 'rate@f7test.mindbalance.local');
    const summaryRate = await request(limitedApp)
      .get('/api/day-summary')
      .set('Cookie', rateUser.cookie);
    expect(summaryRate.status).toBe(200);
    expect(summaryRate.headers.ratelimit).toBeDefined();
  });
});
