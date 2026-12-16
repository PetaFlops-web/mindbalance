import { describe, expect, it } from 'vitest';
import { scrubPii } from '../../src/lib/piiScrub.js';

describe('piiScrub — penyaringan PII sebelum kirim ke AI', () => {
  it('menyamarkan email, URL, nomor HP, dan NIM >= 7 digit sambil menjaga teks biasa', () => {
    const raw =
      'Dosen mengirim revisi ke rani.putri@kampus.ac.id lewat https://contoh.edu/form atau hubungi 0812-3456-7890 NIM 202401001.';
    const cleaned = scrubPii(raw);

    expect(cleaned).not.toContain('rani.putri@kampus.ac.id');
    expect(cleaned).not.toContain('https://contoh.edu/form');
    expect(cleaned).not.toContain('0812-3456-7890');
    expect(cleaned).not.toContain('202401001');
    expect(cleaned).toContain('[disaring]');
    expect(cleaned).toContain('Dosen mengirim revisi ke');
  });

  it('tidak mengubah angka normal pendek seperti jam atau nilai skala', () => {
    const raw = 'Besok kuis jam 8 dan sudah 2 kali revisi tugas.';
    expect(scrubPii(raw)).toBe(raw);
  });

  it('mempertahankan tanggal kalender ISO dan menyamarkan tautan pendek atau media sosial tanpa skema', () => {
    const raw =
      'Deadline 2026-12-16 dikumpulkan via t.me/kelompok_ai atau wa.me/6281234567890 dan bit.ly/tugas-akhir.';
    const cleaned = scrubPii(raw);

    expect(cleaned).toContain('2026-12-16');
    expect(cleaned).not.toContain('t.me/kelompok_ai');
    expect(cleaned).not.toContain('wa.me/6281234567890');
    expect(cleaned).not.toContain('bit.ly/tugas-akhir');
  });
});
