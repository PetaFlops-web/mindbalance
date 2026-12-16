import { Writable } from 'node:stream';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { sha256Hex } from '../../src/lib/crypto.js';
import { SESSION_COOKIE_NAME } from '../../src/middleware/auth.js';
import { createLogger } from '../../src/middleware/logger.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

function extractSessionToken(setCookieHeader: string[] | string | undefined): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const sessionCookie = cookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  expect(sessionCookie).toBeDefined();
  return sessionCookie!.split(';')[0]!.slice(`${SESSION_COOKIE_NAME}=`.length);
}

describe('F1 Integration: Auth, Consent Gate, Settings, Export & Cascade Delete', () => {
  const app = createApp({ enableRateLimit: false, mountTestRoutes: true });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f1test.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f1test.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('alur normal lengkap: register → consentGuard → consent → settings → onboarding → export → logout → login → delete cascade', async () => {
    const rawEmail = '  Rani.Mahasiswa@f1test.mindbalance.local  ';
    const normalizedEmail = 'rani.mahasiswa@f1test.mindbalance.local';
    const password = 'SandiAman2026!';

    // 1. Register
    const regRes = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: rawEmail, password, isAdultConfirmed: true });

    expect(regRes.status).toBe(201);
    expect(regRes.body).toEqual({
      status: 'success',
      data: {
        user: {
          id: expect.any(String),
          email: normalizedEmail,
          isSample: false,
          adultConfirmedAt: expect.any(String),
        },
      },
    });

    const userId = regRes.body.data.user.id as string;
    const setCookie = regRes.headers['set-cookie'] as unknown as string[];
    expect(setCookie.some((c) => c.includes('HttpOnly') && c.includes('SameSite=Lax'))).toBe(
      true,
    );

    const rawToken = extractSessionToken(setCookie);
    const dbSession = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(rawToken) },
    });
    expect(dbSession).not.toBeNull();
    expect(dbSession?.tokenHash).not.toBe(rawToken);

    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    expect(dbUser?.password.startsWith('$argon2id$')).toBe(true);

    // 2. GET /me sebelum consent
    const meBefore = await request(app).get('/api/me').set('Cookie', setCookie);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.data).toMatchObject({
      id: userId,
      email: normalizedEmail,
      consentOk: false,
      policyVersion: null,
      activePolicyVersion: '1.0.0',
      aiReflectionConsent: false,
      baselineDone: false,
      onboardingDone: false,
      reassessment: { due: false },
    });

    // 3. Rute terproteksi consentGuard ditolak 403 sebelum setuju
    const blockedBeforeConsent = await request(app)
      .get('/api/_test/consent-protected')
      .set('Cookie', setCookie);
    expect(blockedBeforeConsent.status).toBe(403);
    expect(blockedBeforeConsent.body).toEqual({
      status: 'error',
      error: {
        code: 'CONSENT_REQUIRED',
        message: expect.any(String),
      },
    });

    // 4. POST /me/consent berhasil & membuka consentGuard
    const consentRes = await request(app)
      .post('/api/me/consent')
      .set(CSRF_HEADERS)
      .set('Cookie', setCookie)
      .send({ policyVersion: '1.0.0', aiReflectionConsent: false });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.data.consentOk).toBe(true);
    expect(consentRes.body.data.policyVersion).toBe('1.0.0');
    expect(consentRes.body.data.consentAt).toEqual(expect.any(String));

    const allowedAfterConsent = await request(app)
      .get('/api/_test/consent-protected')
      .set('Cookie', setCookie);
    expect(allowedAfterConsent.status).toBe(200);
    expect(allowedAfterConsent.body).toEqual({ status: 'success', data: { ok: true } });

    // 5. PATCH /me/settings
    const patchRes = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', setCookie)
      .send({ aiReflectionConsent: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.aiReflectionConsent).toBe(true);

    // 6. POST /me/onboarding/complete
    const onboardRes = await request(app)
      .post('/api/me/onboarding/complete')
      .set(CSRF_HEADERS)
      .set('Cookie', setCookie);
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.onboardingDone).toBe(true);

    // 7. GET /me/export
    const exportRes = await request(app).get('/api/me/export').set('Cookie', setCookie);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-disposition']).toMatch(
      /^attachment; filename="mindbalance-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    const exported = JSON.parse(exportRes.text) as Record<string, unknown>;
    expect(exported.schemaVersion).toBe('1.0.0');
    expect(JSON.stringify(exported)).not.toContain(dbUser!.password);
    expect(exported).not.toHaveProperty('sessions');
    expect((exported.consents as unknown[]).length).toBe(1);

    // 8. Logout & sesi lama tidak berlaku lagi
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set(CSRF_HEADERS)
      .set('Cookie', setCookie);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({ status: 'success', data: { loggedOut: true } });

    const meAfterLogout = await request(app).get('/api/me').set('Cookie', setCookie);
    expect(meAfterLogout.status).toBe(401);

    // 9. Login ulang & cek sliding expiration
    const loginRes = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: normalizedEmail, password });
    expect(loginRes.status).toBe(200);
    const newCookie = loginRes.headers['set-cookie'] as unknown as string[];
    const newToken = extractSessionToken(newCookie);
    const sessionBeforeSlide = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(newToken) },
    });
    expect(sessionBeforeSlide).not.toBeNull();

    // Permintaan segera (< 15 menit) di-throttle sehingga tidak menulis DB berulang
    await new Promise((r) => setTimeout(r, 20));
    await request(app).get('/api/me').set('Cookie', newCookie);
    const sessionAfterFresh = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(newToken) },
    });
    expect(sessionAfterFresh!.expiresAt.getTime()).toBe(
      sessionBeforeSlide!.expiresAt.getTime(),
    );

    // Setelah lastSeenAt > 15 menit, permintaan berikutnya memperpanjang expiresAt
    await prisma.session.update({
      where: { tokenHash: sha256Hex(newToken) },
      data: { lastSeenAt: new Date(Date.now() - 20 * 60 * 1000) },
    });
    await request(app).get('/api/me').set('Cookie', newCookie);
    const sessionAfterSlide = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(newToken) },
    });
    expect(sessionAfterSlide!.expiresAt.getTime()).toBeGreaterThan(
      sessionBeforeSlide!.expiresAt.getTime(),
    );

    // 10. DELETE /me cascade seluruh tabel milik user
    const deleteRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', newCookie)
      .send({ password });
    expect(deleteRes.status).toBe(204);

    expect(await prisma.user.count({ where: { id: userId } })).toBe(0);
    expect(await prisma.userSetting.count({ where: { userId } })).toBe(0);
    expect(await prisma.session.count({ where: { userId } })).toBe(0);
    expect(await prisma.consent.count({ where: { userId } })).toBe(0);
    expect(await prisma.insightBatch.count({ where: { userId } })).toBe(0);
    expect(await prisma.insight.count({ where: { userId } })).toBe(0);
    expect(await prisma.aiUsage.count({ where: { userId } })).toBe(0);

    const meAfterDelete = await request(app).get('/api/me').set('Cookie', newCookie);
    expect(meAfterDelete.status).toBe(401);
  });

  it('menangani data kosong dan input salah dengan pesan aman', async () => {
    // Body kosong -> 422
    const emptyReg = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({});
    expect(emptyReg.status).toBe(422);
    expect(emptyReg.body.status).toBe('error');
    expect(emptyReg.body.error.code).toBe('VALIDATION_ERROR');

    // Password pendek -> 422
    const shortPass = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'short@f1test.mindbalance.local',
        password: '123',
        isAdultConfirmed: true,
      });
    expect(shortPass.status).toBe(422);

    // Belum konfirmasi usia >= 18 tahun -> 422 VALIDATION_ERROR (REQ-F1-08)
    const underageOrUnconfirmed = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'underage@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: false,
      });
    expect(underageOrUnconfirmed.status).toBe(422);
    expect(underageOrUnconfirmed.body.error.code).toBe('VALIDATION_ERROR');

    // Tanpa header CSRF -> 403 CSRF_FORBIDDEN
    const noCsrf = await request(app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'csrf@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_FORBIDDEN');

    // Origin asing -> 403 CSRF_FORBIDDEN
    const foreignOrigin = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://evil.example')
      .set('X-Requested-With', 'mindbalance')
      .send({
        email: 'evil@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });
    expect(foreignOrigin.status).toBe(403);

    // Duplikat email case-insensitive -> 409 EMAIL_ALREADY_EXISTS
    const first = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'duplikat@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'DUPLIKAT@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });
    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({
      status: 'error',
      error: {
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email sudah dipakai.',
      },
    });

    // Login gagal (email tidak ada vs sandi salah) -> pesan generik identik
    const loginUnknown = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'tidakada@f1test.mindbalance.local', password: 'Password123' });
    const loginWrongPass = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'duplikat@f1test.mindbalance.local', password: 'SalahPassword' });
    expect(loginUnknown.status).toBe(401);
    expect(loginWrongPass.status).toBe(401);
    expect(loginUnknown.body).toEqual(loginWrongPass.body);

    const cookie = first.headers['set-cookie'] as unknown as string[];

    // Policy version mismatch -> 409 POLICY_VERSION_MISMATCH
    const badPolicy = await request(app)
      .post('/api/me/consent')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ policyVersion: '9.9.9', aiReflectionConsent: false });
    expect(badPolicy.status).toBe(409);
    expect(badPolicy.body.error.code).toBe('POLICY_VERSION_MISMATCH');

    // DELETE /me sandi salah -> 403 INVALID_PASSWORD dan data tetap utuh
    const badDelete = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password: 'SalahPassword' });
    expect(badDelete.status).toBe(403);
    expect(badDelete.body.error.code).toBe('INVALID_PASSWORD');
    expect(
      await prisma.user.count({ where: { email: 'duplikat@f1test.mindbalance.local' } }),
    ).toBe(1);

    // Export user baru tanpa riwayat consent -> array kosong valid
    const exportEmpty = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportEmpty.status).toBe(200);
    expect(JSON.parse(exportEmpty.text).consents).toEqual([]);
  });

  it('menjaga isolasi sesi antar pengguna dan menolak sesi kedaluwarsa', async () => {
    const regA = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'usera@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });
    const regB = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'userb@f1test.mindbalance.local',
        password: 'Password123',
        isAdultConfirmed: true,
      });

    const cookieA = regA.headers['set-cookie'] as unknown as string[];
    const cookieB = regB.headers['set-cookie'] as unknown as string[];

    const meA = await request(app).get('/api/me').set('Cookie', cookieA);
    const meB = await request(app).get('/api/me').set('Cookie', cookieB);
    expect(meA.body.data.email).toBe('usera@f1test.mindbalance.local');
    expect(meB.body.data.email).toBe('userb@f1test.mindbalance.local');

    // Hapus akun B tidak memengaruhi sesi/data A
    const delB = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookieB)
      .send({ password: 'Password123' });
    expect(delB.status).toBe(204);

    const meAAfterDelB = await request(app).get('/api/me').set('Cookie', cookieA);
    expect(meAAfterDelB.status).toBe(200);

    // Paksa kedaluwarsa sesi A di DB -> 401
    const tokenA = extractSessionToken(cookieA);
    await prisma.session.update({
      where: { tokenHash: sha256Hex(tokenA) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expiredRes = await request(app).get('/api/me').set('Cookie', cookieA);
    expect(expiredRes.status).toBe(401);
  });

  it('menerapkan rate limit login, batas payload 100kb, dan redaction log pino', async () => {
    const rateLimitedApp = createApp({ enableRateLimit: true });

    for (let i = 0; i < 10; i += 1) {
      const attempt = await request(rateLimitedApp)
        .post('/api/auth/login')
        .set(CSRF_HEADERS)
        .send({ email: 'ratelimit@f1test.mindbalance.local', password: 'WrongPassword' });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(rateLimitedApp)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'ratelimit@f1test.mindbalance.local', password: 'WrongPassword' });
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      status: 'error',
      error: {
        code: 'RATE_LIMITED',
        message: expect.any(String),
      },
    });

    // Sanitasi X-Request-Id: karakter/panjang tidak valid diganti UUID baru
    const dirtyReqId = await request(app)
      .get('/api/health')
      .set('X-Request-Id', 'bad/id with spaces and <tags>');
    expect(dirtyReqId.status).toBe(200);
    expect(dirtyReqId.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    // Spraying lintas email dari 1 IP tertahan loginIpLimiter (maks 30/15m per IP;
    // 11 percobaan sudah terpakai di atas -> 19 lagi lolos 401, ke-20 jadi 429)
    for (let i = 0; i < 19; i += 1) {
      const spray = await request(rateLimitedApp)
        .post('/api/auth/login')
        .set(CSRF_HEADERS)
        .send({ email: `spray-${i}@f1test.mindbalance.local`, password: 'WrongPassword' });
      expect(spray.status).toBe(401);
    }
    const sprayBlocked = await request(rateLimitedApp)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'spray-blocked@f1test.mindbalance.local', password: 'WrongPassword' });
    expect(sprayBlocked.status).toBe(429);
    expect(sprayBlocked.body.error.code).toBe('RATE_LIMITED');

    // Payload > 100KB -> 413
    const hugeBody = { email: 'big@f1test.mindbalance.local', password: 'a'.repeat(120 * 1024) };
    const tooLarge = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send(hugeBody);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    // Verifikasi redaction pino tidak mencetak password maupun cookie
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
      req: {
        headers: { cookie: 'mb_session=secret-token-value' },
        body: { password: 'SuperSecretPassword!' },
      },
      user: { password: 'SuperSecretPassword!', email: 'rahasia.user@kampus.ac.id' },
      password: 'SuperSecretPassword!',
      GEMINI_API_KEY: 'AIzaSecretGeminiKey',
      FIELD_ENCRYPTION_KEY: 'Base64SecretEncKey',
    });
    expect(captured).not.toContain('secret-token-value');
    expect(captured).not.toContain('SuperSecretPassword!');
    expect(captured).not.toContain('rahasia.user@kampus.ac.id');
    expect(captured).not.toContain('AIzaSecretGeminiKey');
    expect(captured).not.toContain('Base64SecretEncKey');
    expect(captured).toContain('[REDACTED]');

    // Verifikasi GET /api/me/export dilindungi rate limiter ketika enableRateLimit=true
    const exportReg = await request(rateLimitedApp)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: 'export-limit@f1test.mindbalance.local',
        password: 'PasswordKuat123',
        isAdultConfirmed: true,
      });
    expect(exportReg.status).toBe(201);
    const exportCookie = exportReg.headers['set-cookie'] as unknown as string[];
    const exportLimiterCheck = await request(rateLimitedApp)
      .get('/api/me/export')
      .set('Cookie', exportCookie);
    expect(exportLimiterCheck.status).toBe(200);
    expect(String(exportLimiterCheck.headers.ratelimit)).toContain('"10-in-15min"');
  });
});
