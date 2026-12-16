import type { SendEmailInput } from '../../../lib/mailer.js';

/**
 * Menyusun email pengingat check-in harian tanpa menyertakan PII, skor, refleksi, maupun istilah medis.
 */
export function buildDailyCheckinReminderEmail(
  to: string,
  frontendOrigin: string,
): SendEmailInput {
  const baseUrl = frontendOrigin.replace(/\/+$/, '');
  const checkinUrl = `${baseUrl}/beranda`;
  const settingsUrl = `${baseUrl}/profil`;

  const subject = 'Pengingat singkat check-in hari ini — MindBalance';

  const text = [
    'Halo,',
    '',
    'Luangkan sekitar 30 detik hari ini untuk mencatat suasana hati, energi, dan tingkat stresmu di MindBalance.',
    `Buka beranda untuk check-in: ${checkinUrl}`,
    '',
    `Jika kamu ingin mengubah jam atau menonaktifkan pengingat email ini, atur kapan saja lewat halaman Profil: ${settingsUrl}`,
    '',
    'MindBalance adalah alat bantu pemantauan mandiri dan bukan pengganti layanan profesional.',
  ].join('\n');

  const html = [
    '<div style="font-family: sans-serif; color: #1f2937; line-height: 1.6; max-width: 520px;">',
    '<p>Halo,</p>',
    '<p>Luangkan sekitar <strong>30 detik</strong> hari ini untuk mencatat suasana hati, energi, dan tingkat stresmu di MindBalance.</p>',
    `<p><a href="${checkinUrl}" style="display: inline-block; background-color: #0f766e; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 999px; font-weight: 600;">Mulai check-in hari ini</a></p>`,
    `<p style="font-size: 13px; color: #4b5563;">Kamu dapat mengubah jam atau menonaktifkan pengingat email kapan saja lewat halaman <a href="${settingsUrl}" style="color: #0f766e;">Profil</a>.</p>`,
    '<p style="font-size: 12px; color: #6b7280;">MindBalance adalah alat bantu pemantauan mandiri dan bukan pengganti layanan profesional.</p>',
    '</div>',
  ].join('');

  return {
    to,
    subject,
    text,
    html,
  };
}
