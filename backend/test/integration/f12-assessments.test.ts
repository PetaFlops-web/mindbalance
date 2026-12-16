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

describe('F12 Integration: Pengukuran Awal & Ulang WHO-5', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f12test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f12test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('alur normal lengkap: katalog WHO-5 Latifa 2023 + sitasi WHO, baseline, jendela hari ke >= 7, followup, export, & cascade delete', async () => {
    const { userId, cookie, password } = await createConsentedUser(
      app,
      'normal@f12test.mindbalance.local',
    );

    // Data kosong sebelum isi kuesioner
    const emptyHistory = await request(app).get('/api/assessments').set('Cookie', cookie);
    expect(emptyHistory.status).toBe(200);
    expect(emptyHistory.body.data).toEqual({
      baseline: null,
      followups: [],
      comparison: null,
      disclaimer: 'Ini gambaran dirimu, bukan diagnosis.',
    });

    const who5Res = await request(app).get('/api/assessments/who5').set('Cookie', cookie);
    expect(who5Res.status).toBe(200);
    expect(who5Res.body.data.logoAllowed).toBe(false);
    expect(who5Res.body.data.items).toHaveLength(5);
    expect(who5Res.body.data.options).toHaveLength(6);
    expect(who5Res.body.data.citation).toContain('CC BY-NC-SA 3.0 IGO');
    expect(who5Res.body.data.translationDisclaimer).toContain(
      'Terjemahan ini bukan buatan WHO',
    );
    const instrumentVersion = who5Res.body.data.instrumentVersion as string;

    // 1. Isi baseline: [3, 2, 3, 2, 3] -> raw 13 -> pct 52 (tidak memicu safety)
    const baselineRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        kind: 'baseline',
        instrumentVersion,
        answers: [3, 2, 3, 2, 3],
      });
    expect(baselineRes.status).toBe(201);
    expect(baselineRes.body.data).toMatchObject({
      kind: 'baseline',
      rawScore: 13,
      scorePct: 52,
    });
    expect(baselineRes.body.safety).toEqual({ triggered: false });

    const todayStr = localDate(new Date(), 'Asia/Jakarta');
    const meRightAfter = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meRightAfter.status).toBe(200);
    expect(meRightAfter.body.data.baselineDone).toBe(true);
    expect(meRightAfter.body.data.lastActiveLocalDate).toBe(todayStr);
    expect(meRightAfter.body.data.reassessment.due).toBe(false);

    // 2. Geser baseline ke 7 hari yang lalu -> reassessment.due menjadi true
    const sevenDaysAgoStr = new Date(
      Date.parse(`${todayStr}T00:00:00.000Z`) - 7 * 86_400_000,
    )
      .toISOString()
      .slice(0, 10);
    await prisma.assessment.updateMany({
      where: { userId, kind: 'baseline' },
      data: { localDate: new Date(`${sevenDaysAgoStr}T00:00:00.000Z`) },
    });

    const meOnDay7 = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meOnDay7.status).toBe(200);
    expect(meOnDay7.body.data.reassessment.due).toBe(true);

    // Geser ke 12 hari lalu -> tetap due sampai diisi/dilewati (FR-12.6)
    const twelveDaysAgoStr = new Date(
      Date.parse(`${todayStr}T00:00:00.000Z`) - 12 * 86_400_000,
    )
      .toISOString()
      .slice(0, 10);
    await prisma.assessment.updateMany({
      where: { userId, kind: 'baseline' },
      data: { localDate: new Date(`${twelveDaysAgoStr}T00:00:00.000Z`) },
    });
    const meOnDay12 = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meOnDay12.body.data.reassessment.due).toBe(true);

    // 3. Isi followup: [4, 4, 3, 4, 4] -> raw 19 -> pct 76
    const followupRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        kind: 'followup',
        instrumentVersion,
        answers: [4, 4, 3, 4, 4],
      });
    expect(followupRes.status).toBe(201);
    expect(followupRes.body.data).toMatchObject({
      kind: 'followup',
      rawScore: 19,
      scorePct: 76,
    });

    const meAfterFollowup = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meAfterFollowup.body.data.reassessment.due).toBe(false);

    const historyRes = await request(app).get('/api/assessments').set('Cookie', cookie);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.comparison).toEqual({
      baselineRaw: 13,
      followupRaw: 19,
      baselinePct: 52,
      followupPct: 76,
      deltaRaw: 6,
      deltaPct: 24,
    });

    // Export menyertakan assessments; DELETE /me menghapus via cascade
    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    expect(JSON.parse(exportRes.text).assessments).toHaveLength(2);

    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password });
    expect(delRes.status).toBe(204);
    expect(await prisma.assessment.count({ where: { userId } })).toBe(0);
  });

  it('evaluasi safety WHO-5 dua tingkat (<= 28 Tier 2 maks 1x/hari, < 50 Tier 1 gentle) dan tombol Lewati', async () => {
    const { userId, cookie } = await createConsentedUser(
      app,
      'safety@f12test.mindbalance.local',
    );
    const { data: who5 } = (
      await request(app).get('/api/assessments/who5').set('Cookie', cookie)
    ).body;
    const instrumentVersion = who5.instrumentVersion as string;

    // Baseline skor 28 ([2, 2, 1, 1, 1] -> raw 7 -> pct 28) -> Tier 2 crisis
    const lowRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        kind: 'baseline',
        instrumentVersion,
        answers: [2, 2, 1, 1, 1],
      });
    expect(lowRes.status).toBe(201);
    expect(lowRes.body.safety).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['WHO5_LOW'],
      screen: 'crisis',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(1);

    // Followup di HARI SAMA juga <= 28 -> FR-11.9 menekan Tier 2 ke Tier 1 gentle
    const sameDayLow = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        kind: 'followup',
        instrumentVersion,
        answers: [1, 1, 1, 1, 1],
      });
    expect(sameDayLow.status).toBe(201);
    expect(sameDayLow.body.safety).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    });
    expect(await prisma.safetyEvent.count({ where: { userId } })).toBe(1);

    // User lain menguji skor 32 (raw 8 -> pct 32, < 50) dan aksi Lewati (skip)
    const user2 = await createConsentedUser(app, 'skip@f12test.mindbalance.local');
    const gentleBaseline = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', user2.cookie)
      .send({
        kind: 'baseline',
        instrumentVersion,
        answers: [2, 2, 2, 1, 1],
      });
    expect(gentleBaseline.status).toBe(201);
    expect(gentleBaseline.body.safety).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    });
    expect(await prisma.safetyEvent.count({ where: { userId: user2.userId } })).toBe(0);

    const todayStr = localDate(new Date(), 'Asia/Jakarta');
    const eightDaysAgoStr = new Date(
      Date.parse(`${todayStr}T00:00:00.000Z`) - 8 * 86_400_000,
    )
      .toISOString()
      .slice(0, 10);
    await prisma.assessment.updateMany({
      where: { userId: user2.userId, kind: 'baseline' },
      data: { localDate: new Date(`${eightDaysAgoStr}T00:00:00.000Z`) },
    });

    expect((await request(app).get('/api/me').set('Cookie', user2.cookie)).body.data.reassessment.due).toBe(
      true,
    );

    const skipRes = await request(app)
      .post('/api/assessments/followup-prompt')
      .set(CSRF_HEADERS)
      .set('Cookie', user2.cookie)
      .send({ action: 'skip' });
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data.reassessment.due).toBe(false);

    expect((await request(app).get('/api/me').set('Cookie', user2.cookie)).body.data.reassessment.due).toBe(
      false,
    );
  });

  it('aturan bisnis (409), validasi (422), otorisasi (401/403), isolasi lintas pengguna, & rate limit', async () => {
    const userA = await createConsentedUser(app, 'usera@f12test.mindbalance.local');
    const userB = await createConsentedUser(app, 'userb@f12test.mindbalance.local');

    const { data: who5 } = (
      await request(app).get('/api/assessments/who5').set('Cookie', userA.cookie)
    ).body;
    const instrumentVersion = who5.instrumentVersion as string;

    // Followup sebelum baseline -> 409 BASELINE_REQUIRED
    const prematureFollowup = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({
        kind: 'followup',
        instrumentVersion,
        answers: [3, 3, 3, 3, 3],
      });
    expect(prematureFollowup.status).toBe(409);
    expect(prematureFollowup.body.error.code).toBe('BASELINE_REQUIRED');

    // Baseline A sukses
    expect(
      (
        await request(app)
          .post('/api/assessments')
          .set(CSRF_HEADERS)
          .set('Cookie', userA.cookie)
          .send({
            kind: 'baseline',
            instrumentVersion,
            answers: [3, 3, 3, 3, 3],
          })
      ).status,
    ).toBe(201);

    // Baseline A kedua -> 409 BASELINE_ALREADY_EXISTS
    const dupBaseline = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({
        kind: 'baseline',
        instrumentVersion,
        answers: [4, 4, 4, 4, 4],
      });
    expect(dupBaseline.status).toBe(409);
    expect(dupBaseline.body.error.code).toBe('BASELINE_ALREADY_EXISTS');

    // Followup versi instrumen berbeda -> 409 INSTRUMENT_VERSION_MISMATCH
    const mismatchVersion = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', userA.cookie)
      .send({
        kind: 'followup',
        instrumentVersion: 'who5-other-version',
        answers: [4, 4, 4, 4, 4],
      });
    expect(mismatchVersion.status).toBe(409);
    expect(mismatchVersion.body.error.code).toBe('INSTRUMENT_VERSION_MISMATCH');

    // Input jawaban tidak valid -> 422
    expect(
      (
        await request(app)
          .post('/api/assessments')
          .set(CSRF_HEADERS)
          .set('Cookie', userB.cookie)
          .send({
            kind: 'baseline',
            instrumentVersion,
            answers: [1, 2, 3, 4, 6],
          })
      ).status,
    ).toBe(422);

    // Isolasi lintas user: B tidak melihat baseline A
    const historyB = await request(app).get('/api/assessments').set('Cookie', userB.cookie);
    expect(historyB.body.data.baseline).toBeNull();

    // Tanpa sesi -> 401
    expect((await request(app).get('/api/assessments/who5')).status).toBe(401);

    // Rate limit aktif
    const limitedApp = createApp({ enableRateLimit: true });
    const rateUser = await createConsentedUser(limitedApp, 'rate@f12test.mindbalance.local');
    const rateRes = await request(limitedApp)
      .get('/api/assessments/who5')
      .set('Cookie', rateUser.cookie);
    expect(rateRes.status).toBe(200);
    expect(rateRes.headers.ratelimit).toBeDefined();
  });
});
