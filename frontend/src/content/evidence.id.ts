export const EVIDENCE_CONTENT = {
  maintainer: 'Tim MindBalance',
  title: 'Dasar & Bukti MindBalance',
  subtitle:
    'Penjelasan terbuka mengenai masalah yang diangkat, pendekatan yang digunakan, instrumen pengukuran, serta batas aplikasi.',
  problemSection: {
    title: 'Masalah yang Diangkat',
    body: 'Mahasiswa sering menghadapi tumpukan tenggat tugas, ujian, kegiatan organisasi, dan kelelahan digital secara bersamaan. Tanpa pencatatan yang ringan, kelelahan dan kenaikan stres sering baru disadari saat sudah mengganggu keseharian dan fokus belajar.',
  },
  approachSection: {
    title: 'Pendekatan Pendampingan Harian',
    points: [
      'Pemantauan diri berdurasi singkat (check-in suasana hati, energi, dan stres) membantu membangun kesadaran diri tanpa menambah beban menulis panjang.',
      'Identifikasi pemicu tekanan dan saran regulasi diri singkat (latihan napas, grounding, jeda fisik) disusun berbasis aturan yang dapat dijelaskan.',
      'Pola mingguan dan bulanan dihitung oleh sistem secara deterministik terlebih dahulu; layanan AI hanya merangkai ringkasan angka dengan bahasa yang berhati-hati.',
      'Deteksi tanda bahaya berjalan secara deterministik di server tanpa bergantung pada AI dan tanpa memblokir pengguna.',
    ],
  },
  instrumentSection: {
    title: 'Instrumen Pengukuran yang Dipakai',
    name: 'WHO-5 Well-Being Index (Versi Bahasa Indonesia)',
    description:
      'Lima pertanyaan singkat berjenjang 0–5 untuk memotret kondisi kesejahteraan subjektif pada titik awal dan pengukuran ulang (mulai hari ke-7).',
    citation:
      'World Health Organization. The World Health Organization-Five Well-Being Index (WHO-5). Geneva: World Health Organization; 2024. Licence: CC BY-NC-SA 3.0 IGO.',
    translationDisclaimer:
      'Terjemahan ini bukan buatan WHO. Edisi bahasa Inggris asli dari WHO adalah edisi yang mengikat dan otentik.',
  },
  limitsSection: {
    title: 'Batas Aplikasi',
    points: [
      'MindBalance bukan alat diagnosis medis maupun layanan terapi klinis.',
      'Aplikasi ini tidak menggantikan konsultasi dengan konselor kampus, psikolog, atau dokter.',
      'MindBalance tidak memblokir aplikasi lain dan tidak mengirim laporan otomatis ke pihak mana pun.',
      'Data contoh yang ditandai "Data contoh" adalah simulasi untuk keperluan demonstrasi dan bukan hasil pengukuran pengguna nyata.',
    ],
  },
} as const;
