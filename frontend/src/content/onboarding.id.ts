export interface OnboardingStep {
  step: number;
  title: string;
  description: string;
  highlight: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    step: 1,
    title: 'Check-in singkat dalam 30 detik',
    description:
      'Catat suasana hati, energi, dan tingkat stresmu cukup lewat ketukan. Kamu bisa check-in hingga 5 kali sehari tanpa harus menulis panjang.',
    highlight: 'Nilai bawaan tetap perlu kamu pilih agar setiap catatan benar-benar mencerminkan kondisimu.',
  },
  {
    step: 2,
    title: 'Kenali pemicu dan langkah tenang',
    description:
      'Pilih 1 sampai 3 sumber tekanan yang paling terasa. Saat stresmu sedang tinggi (8–10), MindBalance menyarankan langkah coping singkat lebih dulu.',
    highlight: 'Semua angka dan riwayat hanya untuk dirimu sendiri — tidak ada penalti atau tampilan menghakimi jika kamu melewatkan hari.',
  },
  {
    step: 3,
    title: 'Bukan pengganti profesional',
    description:
      'Insight AI dan skor WHO-5 membantu kamu melihat gambaran pola diri dari waktu ke waktu, bukan diagnosis medis.',
    highlight: 'Tombol "Butuh bantuan sekarang" selalu tersedia di setiap halaman kapan pun kamu membutuhkan ruang untuk menenangkan diri.',
  },
];
