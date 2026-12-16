import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import {
  evaluateAfterAssessment,
  evaluateTextForSafety,
} from '../../src/modules/safety/safety.service.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

describe('F11 Integration: Panduan Bantuan Publik & Modul Safety Dua Tingkat', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f11test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f11test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('GET /api/help/guide dapat diakses publik tanpa login/consent dengan Cache-Control dan konten non-klinis', async () => {
    const res = await request(app).get('/api/help/guide');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.headers['cache-control']).toContain('public');
    expect(res.headers['cache-control']).toContain('max-age=300');
    expect(res.body.data.calmingSteps.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.reassuranceNote).toContain('tidak memblokir');
    expect(res.body.data.trustedPersonPrompt.length).toBeGreaterThan(0);
  });

  it('safety.service mengevaluasi TEXT_MATCH & WHO5_LOW dua tingkat dengan batas 1x/hari, tanpa menyimpan teks asli, dan terhapus saat DELETE /me', async () => {
    const email = 'safety@f11test.mindbalance.local';
    const password = 'PasswordKuat123';
    const regRes = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({ email, password, isAdultConfirmed: true });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.data.user.id as string;
    const cookie = regRes.headers['set-cookie'] as unknown as string[];

    const consentRes = await request(app)
      .post('/api/me/consent')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ policyVersion: '1.0.0', aiReflectionConsent: false });
    expect(consentRes.status).toBe(200);

    const day1 = '2026-12-03';
    const day2 = '2026-12-04';
    const day3 = '2026-12-05';
    const now = new Date('2026-12-03T10:00:00.000Z');

    // Teks netral maupun idiom non-harfiah tidak memicu event
    expect(
      await evaluateTextForSafety(
        userId,
        ['Hari ini capek setengah mati dan laptop mati mendadak'],
        day1,
        now,
      ),
    ).toEqual({ triggered: false });

    // Teks tersensor / leetspeak memicu TEXT_MATCH Tingkat 2 (crisis)
    expect(
      await evaluateTextForSafety(
        userId,
        ['Rasanya ingin b*n*h d*r* saja malam ini'],
        day1,
        now,
      ),
    ).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });

    // Pemanggilan kedua Tingkat 2 pada HARI YANG SAMA ditekan sesuai FR-11.9 (maks 1x/hari)
    expect(
      await evaluateTextForSafety(userId, ['1ng1n m4t111'], day1, now),
    ).toEqual({ triggered: false });

    expect(
      await evaluateAfterAssessment(userId, 20, day1, now),
    ).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    });

    // Hari berbeda (day2): WHO5_LOW <= 28 kembali memicu Tingkat 2 (crisis) 1x
    expect(await evaluateAfterAssessment(userId, 28, day2, now)).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['WHO5_LOW'],
      screen: 'crisis',
    });

    // Hari berbeda (day3): skor 29 -> Tingkat 1 (WHO5_UNDER_50, gentle); skor 50 -> false
    expect(await evaluateAfterAssessment(userId, 29, day3, now)).toEqual({
      triggered: true,
      tier: 1,
      reasons: ['WHO5_UNDER_50'],
      screen: 'gentle',
    });
    expect(await evaluateAfterAssessment(userId, 50, day3, now)).toEqual({
      triggered: false,
    });

    const events = await prisma.safetyEvent.findMany({
      where: { userId },
      orderBy: [{ localDate: 'asc' }, { createdAt: 'asc' }],
    });
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.reason)).toEqual(['TEXT_MATCH', 'WHO5_LOW']);

    // Sistem tidak memblokir pengguna memakai aplikasi setelah tanda bahaya terpicu
    const checkinAfterSafety = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 2, energy: 2, stress: 7 });
    expect(checkinAfterSafety.status).toBe(201);

    // Penghapusan akun menyapu seluruh safety_events milik user
    const deleteRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password });
    expect(deleteRes.status).toBe(204);

    const remainingEvents = await prisma.safetyEvent.count({ where: { userId } });
    expect(remainingEvents).toBe(0);
  });

  it('rate limiter aktif pada GET /api/help/guide', async () => {
    const limitedApp = createApp({ enableRateLimit: true });
    const res = await request(limitedApp).get('/api/help/guide');
    expect(res.status).toBe(200);
    expect(res.headers.ratelimit).toBeDefined();
    expect(res.headers['ratelimit-policy']).toBeDefined();
  });
});
