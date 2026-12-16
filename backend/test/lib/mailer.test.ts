import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { createSmtpMailer } from '../../src/lib/mailer.js';

describe('lib/mailer & SMTP env config', () => {
  const baseEnv = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://mindbalance@127.0.0.1:5438/mindbalance_test?schema=public',
    FIELD_ENCRYPTION_KEY: createHash('sha256').update('mailer-test').digest('base64'),
  };

  it('parseEnv lolos saat EMAIL_REMINDER_ENABLED=false tanpa SMTP, dan menolak bila true namun kredensial kosong', () => {
    const disabled = parseEnv({ ...baseEnv, EMAIL_REMINDER_ENABLED: 'false' });
    expect(disabled.EMAIL_REMINDER_ENABLED).toBe(false);
    expect(disabled.SMTP_PORT).toBe(465);
    expect(disabled.SMTP_SECURE).toBe(true);

    expect(() =>
      parseEnv({
        ...baseEnv,
        EMAIL_REMINDER_ENABLED: 'true',
        SMTP_HOST: 'smtp.sumopod.com',
      }),
    ).toThrow(/SMTP_USER/);

    const enabled = parseEnv({
      ...baseEnv,
      EMAIL_REMINDER_ENABLED: 'true',
      SMTP_HOST: 'smtp.sumopod.com',
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_USER: 'mailer-user',
      SMTP_PASS: 'mailer-secret',
      SMTP_FROM_NAME: 'MindBalance',
      SMTP_FROM_EMAIL: 'noreply@example.com',
    });
    expect(enabled.EMAIL_REMINDER_ENABLED).toBe(true);
    expect(enabled.SMTP_HOST).toBe('smtp.sumopod.com');
  });

  it('createSmtpMailer memetakan opsi SMTP SSL dan memanggil transporter.sendMail tanpa membocorkan password', async () => {
    const sendMailSpy = vi.fn(async () => ({ messageId: '<msg-123@sumopod.com>' }));
    const createTransportSpy = vi.fn(() => ({ sendMail: sendMailSpy })) as unknown as Parameters<
      typeof createSmtpMailer
    >[0]['createTransport'];

    const unconfigured = createSmtpMailer({ host: undefined, user: undefined, pass: undefined, fromEmail: undefined });
    expect(unconfigured.isConfigured()).toBe(false);
    await expect(
      unconfigured.sendMail({
        to: 'user@example.com',
        subject: 'Subjek',
        text: 'Isi',
        html: '<p>Isi</p>',
      }),
    ).rejects.toThrow(/belum lengkap/i);

    const mailer = createSmtpMailer({
      host: 'smtp.sumopod.com',
      port: 465,
      secure: true,
      user: 'smtp-user',
      pass: 'super-secret-smtp-pass',
      fromName: 'MindBalance',
      fromEmail: 'noreply@example.com',
      createTransport: createTransportSpy,
    });

    expect(mailer.isConfigured()).toBe(true);
    const result = await mailer.sendMail({
      to: 'student@example.com',
      subject: 'Pengingat singkat',
      text: 'Halo',
      html: '<p>Halo</p>',
    });

    expect(result).toEqual({ messageId: '<msg-123@sumopod.com>' });
    expect(createTransportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.sumopod.com',
        port: 465,
        secure: true,
        auth: {
          user: 'smtp-user',
          pass: 'super-secret-smtp-pass',
        },
      }),
    );
    expect(sendMailSpy).toHaveBeenCalledWith({
      from: '"MindBalance" <noreply@example.com>',
      to: 'student@example.com',
      subject: 'Pengingat singkat',
      text: 'Halo',
      html: '<p>Halo</p>',
    });
  });

  it('parseEnv menolak DEFAULT_TIMEZONE tidak valid dan createSmtpMailer mewajibkan requireTLS saat secure=false', () => {
    expect(() =>
      parseEnv({
        ...baseEnv,
        DEFAULT_TIMEZONE: 'Mars/Olympus',
      }),
    ).toThrow(/IANA/i);

    const createTransportSpy = vi.fn(() => ({
      sendMail: vi.fn(async () => ({ messageId: '<msg-starttls@sumopod.com>' })),
    })) as unknown as Parameters<typeof createSmtpMailer>[0]['createTransport'];

    const startTlsMailer = createSmtpMailer({
      host: 'smtp.sumopod.com',
      port: 587,
      secure: false,
      user: 'smtp-user',
      pass: 'super-secret-smtp-pass',
      fromName: 'MindBalance',
      fromEmail: 'noreply@example.com',
      createTransport: createTransportSpy,
    });

    expect(startTlsMailer.isConfigured()).toBe(true);
    void startTlsMailer.sendMail({
      to: 'student@example.com',
      subject: 'Subjek',
      text: 'Isi',
      html: '<p>Isi</p>',
    });

    expect(createTransportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        port: 587,
        secure: false,
        requireTLS: true,
      }),
    );
  });
});
