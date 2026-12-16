import { z } from 'zod';
import { env } from '../config/env.js';
import { createSmtpMailer } from '../lib/mailer.js';
import { buildDailyCheckinReminderEmail } from '../modules/notifications/templates/dailyCheckinReminder.js';

const recipientSchema = z.string().trim().email('Alamat email tujuan tidak valid.');

async function main(): Promise<void> {
  const rawRecipient = process.argv.slice(2).find((arg) => arg !== '--');
  if (!rawRecipient) {
    console.error('Pemakaian: pnpm mail:test -- <email_tujuan>');
    process.exit(1);
  }

  const parsed = recipientSchema.safeParse(rawRecipient);
  if (!parsed.success) {
    console.error(parsed.error.issues[0]?.message ?? 'Email tujuan tidak valid.');
    process.exit(1);
  }

  const mailer = createSmtpMailer();
  if (!mailer.isConfigured()) {
    console.error(
      'Konfigurasi SMTP belum lengkap. Isi SMTP_HOST, SMTP_USER, SMTP_PASS, dan SMTP_FROM_EMAIL di backend/.env.',
    );
    process.exit(1);
  }

  const mail = buildDailyCheckinReminderEmail(parsed.data, env.FRONTEND_ORIGIN);
  const info = await mailer.sendMail(mail);
  console.log('Message sent: %s', info.messageId || '(no-message-id)');
}

main().catch((err: unknown) => {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : 'SMTP_ERROR';
  const message = err instanceof Error ? err.message : 'Gagal mengirim email uji.';
  console.error(`Gagal mengirim email (${code}): ${message}`);
  process.exit(1);
});
