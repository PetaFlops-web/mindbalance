const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const SHORTLINK_OR_SOCIAL_RE =
  /\b(?:t\.me|wa\.me|bit\.ly|tinyurl\.com|instagram\.com|x\.com|linkedin\.com)\/\S+/gi;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_OR_NIM_RE = /(?:\+?\d[\d\s().-]{5,}\d|\b\d{7,}\b)/g;

/**
 * Menyamarkan PII dasar (email, URL, tautan pendek/sosmed, nomor telepon, dan angka panjang/NIM >= 7 digit)
 * sebelum teks konteks singkat atau refleksi dikirim ke layanan AI,
 * sambil tetap mempertahankan tanggal kalender ISO (`YYYY-MM-DD`).
 */
export function scrubPii(text: string): string {
  return text
    .replace(EMAIL_RE, '[disaring]')
    .replace(URL_RE, '[disaring]')
    .replace(SHORTLINK_OR_SOCIAL_RE, '[disaring]')
    .replace(PHONE_OR_NIM_RE, (match) =>
      ISO_DATE_RE.test(match) ? match : '[disaring]',
    )
    .replace(/\s{2,}/g, ' ')
    .trim();
}
