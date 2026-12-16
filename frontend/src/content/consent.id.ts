export interface ConsentSection {
  title: string;
  body: string;
}

export const CONSENT_CONTENT = {
  policyVersion: '1.0.0',
  headline: 'Privasi dan Kendali Datamu',
  intro:
    'MindBalance dirancang sebagai pendamping refleksi harian mahasiswa. Sebelum memulai, baca ringkasan cara datamu disimpan dan dipakai.',
  sections: [
    {
      title: '1. Data yang disimpan',
      body: 'Kami menyimpan email akun, hasil pengukuran WHO-5, check-in suasana hati/energi/stres, pemicu yang kamu pilih, dan catatan refleksi harian. Catatan refleksi dienkripsi sebelum disimpan di server terkelola dengan cadangan berkala sesuai kebijakan retensi penyedia hosting.',
    },
    {
      title: '2. Cara layanan AI dipakai',
      body: 'Ringkasan angka pola tanpa nama atau email dikirim ke layanan AI pihak ketiga (Google Gemini API) hanya untuk menyusun kalimat insight harian yang mudah dibaca. Penyedia layanan AI dapat menggunakan permintaan API tersebut untuk pengembangan produk sesuai kebijakan layanan mereka.',
    },
    {
      title: '3. Hak dan kendalimu',
      body: 'Catatan refleksi harianmu tidak pernah dikirim ke layanan AI tanpa persetujuan terpisah. Kamu dapat mengunduh seluruh datamu dalam format JSON atau menghapus akun beserta seluruh datanya secara permanen kapan saja lewat menu Profil.',
    },
  ] satisfies ConsentSection[],
  requiredCheckboxLabel:
    'Saya paham dan menyetujui kebijakan privasi serta batas layanan MindBalance.',
  aiConsentLabel:
    'Izinkan pemrosesan catatan refleksi oleh layanan AI (opsional, bawaan tidak aktif — dapat diubah kapan saja di Profil).',
} as const;
