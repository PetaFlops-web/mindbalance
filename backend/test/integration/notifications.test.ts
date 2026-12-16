import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { localDate } from '../../src/engines/localDate.js';
import type { Mailer, SendEmailInput } from '../../src/lib/mailer.js';
import { DAILY_CHECKIN_REMINDER_KIND } from '../../src/modules/notifications/notifications.repository.js';
import { processDailyCheckinReminders } from '../../src/modules/notifications/notifications.service.js';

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
    email,
    password,
    cookie,
  };
}

describe('Notifications Integration: Pengingat Check-in Email SMTP & Opt-in Pengaturan', () => {
  const app = createApp({ enableRateLimit: false });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@notiftest.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@notiftest.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('PATCH /api/me/settings mengatur opt-in emailReminderEnabled & emailReminderHour beserta validasi', async () => {
    const user = await createConsentedUser(app, `settings-${Date.now()}@notiftest.mindbalance.local`);

    const meDefault = await request(app).get('/api/me').set('Cookie', user.cookie);
    expect(meDefault.status).toBe(200);
    expect(meDefault.body.data.emailReminderEnabled).toBe(false);
    expect(meDefault.body.data.emailReminderHour).toBe(19);

    const invalidEmpty = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', user.cookie)
      .send({});
    expect(invalidEmpty.status).toBe(422);

    const invalidHour = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', user.cookie)
      .send({ emailReminderEnabled: true, emailReminderHour: 24 });
    expect(invalidHour.status).toBe(422);

    const updated = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', user.cookie)
      .send({ emailReminderEnabled: true, emailReminderHour: 20 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.emailReminderEnabled).toBe(true);
    expect(updated.body.data.emailReminderHour).toBe(20);
    // Pastikan field existing tidak tertimpa
    expect(updated.body.data.aiReflectionConsent).toBe(false);
  });

  it('mengirim pengingat tepat 1x/hari setelah jam target tanpa data sensitif, mendukung retry maks 2x saat gagal, dan kaskade DELETE /api/me', async () => {
    const userEligible = await createConsentedUser(
      app,
      `eligible-${Date.now()}@notiftest.mindbalance.local`,
    );
    const userCheckedIn = await createConsentedUser(
      app,
      `checkedin-${Date.now()}@notiftest.mindbalance.local`,
    );
    const userSample = await createConsentedUser(
      app,
      `sample-${Date.now()}@notiftest.mindbalance.local`,
    );
    const userOptOut = await createConsentedUser(
      app,
      `optout-${Date.now()}@notiftest.mindbalance.local`,
    );

    // Aktifkan pengingat (default jam 19:00 WIB) untuk eligible, checkedIn, dan sample
    for (const u of [userEligible, userCheckedIn, userSample]) {
      const res = await request(app)
        .patch('/api/me/settings')
        .set(CSRF_HEADERS)
        .set('Cookie', u.cookie)
        .send({ emailReminderEnabled: true, emailReminderHour: 19 });
      expect(res.status).toBe(200);
    }

    await prisma.user.update({
      where: { id: userSample.userId },
      data: { isSample: true },
    });

    // Simpan refleksi sensitif pada userEligible untuk memastikan konten email TIDAK membocorkan teks refleksi
    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    await request(app)
      .put(`/api/reflections/${todayWib}`)
      .set(CSRF_HEADERS)
      .set('Cookie', userEligible.cookie)
      .send({
        hard: 'RAHASIA_REFLEKSI_JANGAN_BOCOR_KE_EMAIL',
        good: 'Masih bertahan hari ini.',
      });

    // userCheckedIn sudah check-in pada hari yang sama
    const now19Wib = new Date(`${todayWib}T12:05:00.000Z`); // 19:05 WIB
    const before19Wib = new Date(`${todayWib}T11:55:00.000Z`); // 18:55 WIB
    await prisma.checkin.create({
      data: {
        userId: userCheckedIn.userId,
        clientId: randomUUID(),
        localDate: new Date(`${todayWib}T00:00:00.000Z`),
        seq: 1,
        mood: 3,
        energy: 3,
        stress: 5,
      },
    });

    const sentMails: SendEmailInput[] = [];
    const sendMailSpy = vi.fn(async (input: SendEmailInput) => {
      sentMails.push(input);
      return { messageId: `<ok-${sentMails.length}@sumopod.test>` };
    });
    const mailer: Mailer = {
      isConfigured: () => true,
      sendMail: sendMailSpy,
    };

    // 1. Pukul 18:55 WIB -> belum jam 19:00, tidak mengirim ke siapa pun
    const earlyRun = await processDailyCheckinReminders({ mailer, now: before19Wib });
    expect(earlyRun.sent).toBe(0);
    expect(sendMailSpy).not.toHaveBeenCalled();

    // 2. Pukul 19:05 WIB -> hanya userEligible yang menerima email
    const firstRun = await processDailyCheckinReminders({ mailer, now: now19Wib });
    expect(firstRun.sent).toBe(1);
    expect(firstRun.failed).toBe(0);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    expect(sentMails[0]?.to).toBe(userEligible.email);
    expect(sentMails[0]?.text).not.toContain('RAHASIA_REFLEKSI_JANGAN_BOCOR_KE_EMAIL');
    expect(sentMails[0]?.html).not.toContain('RAHASIA_REFLEKSI_JANGAN_BOCOR_KE_EMAIL');
    expect(sentMails[0]?.subject).not.toContain('RAHASIA_REFLEKSI');

    // 3. Tick kedua di hari yang sama -> idempoten, 0 email tambahan
    const duplicateRun = await processDailyCheckinReminders({ mailer, now: now19Wib });
    expect(duplicateRun.sent).toBe(0);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    // Pastikan userOptOut tidak menerima email
    expect(sentMails.some((m) => m.to === userOptOut.email)).toBe(false);

    // 4. Uji skenario gagal SMTP sementara: maks 2x percobaan per hari
    const userRetry = await createConsentedUser(
      app,
      `retry-${Date.now()}@notiftest.mindbalance.local`,
    );
    await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', userRetry.cookie)
      .send({ emailReminderEnabled: true, emailReminderHour: 19 });

    let attempt = 0;
    const flakyMailer: Mailer = {
      isConfigured: () => true,
      sendMail: vi.fn(async (input: SendEmailInput) => {
        if (input.to === userRetry.email) {
          attempt += 1;
          const err = new Error('Temporary SMTP failure') as Error & { code?: string };
          err.code = 'ETIMEDOUT';
          throw err;
        }
        return { messageId: '<ignored>' };
      }),
    };

    const fail1 = await processDailyCheckinReminders({ mailer: flakyMailer, now: now19Wib });
    expect(fail1.failed).toBe(1);
    const fail2 = await processDailyCheckinReminders({ mailer: flakyMailer, now: now19Wib });
    expect(fail2.failed).toBe(1);
    // Percobaan ke-3 pada hari yang sama tidak dipanggil lagi karena batas maks 2x/hari
    const fail3 = await processDailyCheckinReminders({ mailer: flakyMailer, now: now19Wib });
    expect(fail3.failed).toBe(0);
    expect(attempt).toBe(2);

    // 5. Export & Cascade Delete menghapus emailNotifications
    const exportRes = await request(app).get('/api/me/export').set('Cookie', userEligible.cookie);
    expect(exportRes.status).toBe(200);
    const exported = JSON.parse(exportRes.text);
    expect(exported.emailNotifications).toHaveLength(1);
    expect(exported.emailNotifications[0].status).toBe('sent');

    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', userEligible.cookie)
      .send({ password: userEligible.password });
    expect(delRes.status).toBe(204);
    expect(
      await prisma.emailNotification.count({ where: { userId: userEligible.userId } }),
    ).toBe(0);
  });

  it('memulihkan baris pending yang stale (> 5 menit) hingga batas maxAttempts', async () => {
    const userStale = await createConsentedUser(
      app,
      `stale-${Date.now()}@notiftest.mindbalance.local`,
    );
    await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', userStale.cookie)
      .send({ emailReminderEnabled: true, emailReminderHour: 19 });

    const now19Wib = new Date('2026-12-10T12:05:00.000Z');
    const localDateStr = localDate(now19Wib, 'Asia/Jakarta');
    const staleAt = new Date(now19Wib.getTime() - 6 * 60 * 1000);

    await prisma.emailNotification.create({
      data: {
        userId: userStale.userId,
        kind: DAILY_CHECKIN_REMINDER_KIND,
        localDate: new Date(`${localDateStr}T00:00:00.000Z`),
        status: 'pending',
        attemptCount: 1,
        updatedAt: staleAt,
      },
    });

    const sentTo: string[] = [];
    const recoveryMailer: Mailer = {
      isConfigured: () => true,
      sendMail: vi.fn(async (input: SendEmailInput) => {
        sentTo.push(input.to);
        return { messageId: '<recovered-msg>' };
      }),
    };

    const res = await processDailyCheckinReminders({ mailer: recoveryMailer, now: now19Wib });
    expect(res.sent).toBe(1);
    expect(sentTo).toEqual([userStale.email]);

    const row = await prisma.emailNotification.findUnique({
      where: {
        userId_kind_localDate: {
          userId: userStale.userId,
          kind: DAILY_CHECKIN_REMINDER_KIND,
          localDate: new Date(`${localDateStr}T00:00:00.000Z`),
        },
      },
    });
    expect(row?.status).toBe('sent');
    expect(row?.attemptCount).toBe(2);
  });
});
