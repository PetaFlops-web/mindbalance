import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { TRIGGER_CODES } from '../../src/config/triggers.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

async function createConsentedUserWithCheckin(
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

  const checkinRes = await request(app)
    .post('/api/checkins')
    .set(CSRF_HEADERS)
    .set('Cookie', cookie)
    .send({ clientId: randomUUID(), mood: 2, energy: 2, stress: 8 });
  expect(checkinRes.status).toBe(201);

  return {
    userId: regRes.body.data.user.id as string,
    cookie,
    password,
    checkinId: checkinRes.body.data.id as string,
  };
}

describe('F3 Integration: Katalog Pemicu Stres (9 Kategori termasuk lainnya) & PUT /checkins/:id/triggers', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f3test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f3test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('GET /api/meta menyajikan 9 kategori pemicu resmi termasuk lainnya dan batas otherContext 100 char', async () => {
    const res = await request(app).get('/api/meta');
    expect(res.status).toBe(200);
    expect(res.body.data.triggers).toHaveLength(9);
    expect(res.body.data.triggers.map((t: { code: string }) => t.code)).toEqual([
      ...TRIGGER_CODES,
    ]);
    expect(
      res.body.data.triggers.some((t: { code: string }) => t.code === 'lainnya'),
    ).toBe(true);
    expect(res.body.data.limits.maxOtherTriggerContextLength).toBe(100);
  });

  it('alur normal: set 1 dan 3 pemicu, lainnya + otherContext terenkripsi & TEXT_MATCH, replace ulang, tampil di latest/list/export, & kaskade', async () => {
    const { userId, cookie, password, checkinId } = await createConsentedUserWithCheckin(
      app,
      'normal@f3test.mindbalance.local',
    );

    // Sebelum set pemicu, latest & list mengembalikan triggers: [] & otherContext: null
    const latestBefore = await request(app)
      .get('/api/checkins/latest')
      .set('Cookie', cookie);
    expect(latestBefore.status).toBe(200);
    expect(latestBefore.body.data.checkin.triggers).toEqual([]);
    expect(latestBefore.body.data.checkin.otherContext).toBeNull();

    // Set 1 pemicu
    const put1 = await request(app)
      .put(`/api/checkins/${checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ categories: ['keuangan'] });
    expect(put1.status).toBe(200);
    expect(put1.body).toEqual({
      status: 'success',
      data: {
        checkinId,
        triggers: ['keuangan'],
        otherContext: null,
      },
      safety: { triggered: false },
    });

    // Replace dengan kategori 'lainnya' + otherContext
    const otherText = 'Bentrok jadwal praktikum lab kimia semester ini';
    const putLainnya = await request(app)
      .put(`/api/checkins/${checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        categories: ['tugas_tenggat', 'lainnya'],
        otherContext: `  ${otherText}  `,
      });
    expect(putLainnya.status).toBe(200);
    expect(putLainnya.body.data.otherContext).toBe(otherText);
    expect(putLainnya.body.safety).toEqual({ triggered: false });

    const dbCheckin = await prisma.checkin.findUnique({ where: { id: checkinId } });
    expect(dbCheckin?.otherContextEnc?.startsWith('v1:')).toBe(true);
    expect(dbCheckin?.otherContextEnc).not.toContain(otherText);

    // Replace ulang dengan 3 pemicu termasuk 'lainnya' + otherContext ter-update
    const put3 = await request(app)
      .put(`/api/checkins/${checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        categories: ['tugas_tenggat', 'ujian_nilai', 'lainnya'],
        otherContext: otherText,
      });
    expect(put3.status).toBe(200);
    expect(put3.body.data.triggers).toEqual([
      'tugas_tenggat',
      'ujian_nilai',
      'lainnya',
    ]);
    expect(await prisma.checkinTrigger.count({ where: { checkinId } })).toBe(3);

    // Tampil di /checkins/latest, /checkins, dan /me/export (terdekripsi)
    const latestAfter = await request(app).get('/api/checkins/latest').set('Cookie', cookie);
    expect(latestAfter.status).toBe(200);
    expect(latestAfter.body.data.checkin.triggers).toEqual([
      'lainnya',
      'tugas_tenggat',
      'ujian_nilai',
    ]);
    expect(latestAfter.body.data.checkin.otherContext).toBe(otherText);

    const listAfter = await request(app).get('/api/checkins').set('Cookie', cookie);
    expect(listAfter.status).toBe(200);
    expect(listAfter.body.data.items[0].otherContext).toBe(otherText);

    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.checkins[0].triggers).toEqual([
      'lainnya',
      'tugas_tenggat',
      'ujian_nilai',
    ]);
    expect(exported.checkins[0].otherContext).toBe(otherText);

    // Kata kunci krisis di otherContext memicu TEXT_MATCH secara sinkron
    const putCrisisOther = await request(app)
      .put(`/api/checkins/${checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        categories: ['lainnya'],
        otherContext: 'Pikiran ingin bunuh diri akhir-akhir ini',
      });
    expect(putCrisisOther.status).toBe(200);
    expect(putCrisisOther.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });

    // DELETE /me menghapus checkin_triggers lewat ON DELETE CASCADE
    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password });
    expect(delRes.status).toBe(204);
    expect(await prisma.checkinTrigger.count({ where: { checkinId } })).toBe(0);
    expect(await prisma.checkin.count({ where: { userId } })).toBe(0);
  });

  it('menolak data kosong, > 3 pemicu, duplikat, kategori asing, otherContext > 100 char, dan :id tidak valid', async () => {
    const { cookie, checkinId } = await createConsentedUserWithCheckin(
      app,
      'invalid@f3test.mindbalance.local',
    );

    // Non-UUID path param -> 422
    const badParam = await request(app)
      .put('/api/checkins/bukan-uuid/triggers')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ categories: ['keuangan'] });
    expect(badParam.status).toBe(422);
    expect(badParam.body.error.code).toBe('VALIDATION_ERROR');

    // Berbagai payload invalid -> 422
    for (const badBody of [
      {},
      { categories: [] },
      { categories: ['keuangan', 'keuangan'] },
      {
        categories: [
          'tugas_tenggat',
          'ujian_nilai',
          'keuangan',
          'tidur_kesehatan',
        ],
      },
      { categories: ['kategori_tidak_dikenal'] },
      { categories: ['lainnya'], otherContext: 'x'.repeat(101) },
    ]) {
      const res = await request(app)
        .put(`/api/checkins/${checkinId}/triggers`)
        .set(CSRF_HEADERS)
        .set('Cookie', cookie)
        .send(badBody);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('menjaga isolasi lintas pengguna (404 NOT_FOUND), guard auth/consent/CSRF, dan trigger DB maks 3 baris', async () => {
    const userA = await createConsentedUserWithCheckin(app, 'a@f3test.mindbalance.local');
    const userB = await createConsentedUserWithCheckin(app, 'b@f3test.mindbalance.local');

    // User A set 3 pemicu terlebih dahulu
    const setA = await request(app)
      .put(`/api/checkins/${userA.checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ categories: ['tugas_tenggat', 'keuangan', 'relasi'] });
    expect(setA.status).toBe(200);

    // User B mencoba ubah check-in milik User A -> harus 404 NOT_FOUND dan data A tidak berubah
    const crossUser = await request(app)
      .put(`/api/checkins/${userA.checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', userB.cookie)
      .send({ categories: ['distraksi_digital'] });
    expect(crossUser.status).toBe(404);
    expect(crossUser.body.error.code).toBe('NOT_FOUND');

    const latestA = await request(app)
      .get('/api/checkins/latest')
      .set('Cookie', userA.cookie);
    expect(latestA.body.data.checkin.triggers).toEqual([
      'keuangan',
      'relasi',
      'tugas_tenggat',
    ]);

    // Check-in UUID tidak ada -> 404
    const notFound = await request(app)
      .put(`/api/checkins/${randomUUID()}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({ categories: ['keuangan'] });
    expect(notFound.status).toBe(404);

    // Tanpa sesi -> 401; tanpa CSRF -> 403
    const unauth = await request(app)
      .put(`/api/checkins/${userA.checkinId}/triggers`)
      .set(CSRF_HEADERS)
      .send({ categories: ['keuangan'] });
    expect(unauth.status).toBe(401);

    const noCsrf = await request(app)
      .put(`/api/checkins/${userA.checkinId}/triggers`)
      .set('Origin', ORIGIN)
      .set('Cookie', userA.cookie)
      .send({ categories: ['keuangan'] });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_FORBIDDEN');

    // Uji langsung trigger PostgreSQL: sisip baris ke-4 via SQL mentah harus ditolak DB
    await expect(
      prisma.$executeRaw`
        INSERT INTO "checkin_triggers" ("checkin_id", "category")
        VALUES (${userA.checkinId}::uuid, 'ujian_nilai')
      `,
    ).rejects.toThrow(/CHECKIN_TRIGGERS_LIMIT_EXCEEDED/);
  });
});
