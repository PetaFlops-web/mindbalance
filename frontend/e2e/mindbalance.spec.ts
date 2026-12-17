import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('MindBalance E2E v2 (Alur A, B, C, F & Aksesibilitas)', () => {
  test('halaman awal publik (/) interaktif dan lolos audit axe-core', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /gimana kabarmu/i })).toBeVisible();
    await page.getByRole('button', { name: /capek/i }).click();
    await expect(page.getByText(/wajar kalau energi lagi turun/i)).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('halaman autentikasi /daftar dan /masuk lolos audit axe-core', async ({ page }) => {
    await page.goto('/daftar');
    await expect(page.getByRole('heading', { level: 1, name: /buat akunmu/i })).toBeVisible();
    const daftarAxe = await new AxeBuilder({ page }).analyze();
    expect(daftarAxe.violations).toEqual([]);

    await page.goto('/masuk');
    await expect(page.getByRole('heading', { level: 1, name: /masuk kembali/i })).toBeVisible();
    const masukAxe = await new AxeBuilder({ page }).analyze();
    expect(masukAxe.violations).toEqual([]);
  });

  test('akses publik /bantuan/sekarang tanpa login dan lolos audit axe-core', async ({ page }) => {
    await page.goto('/bantuan/sekarang');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/ajak orang yang kamu percaya/i)).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('alur lengkap pengguna baru v2: daftar 18+ -> setuju -> WHO-5 -> pengenalan -> modal check-in stres tinggi -> coping -> refleksi -> safetygate -> bantuan & profil -> hapus akun', async ({
    page,
  }) => {
    const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@kampus.ac.id`;

    // 1. Daftar 18+
    await page.goto('/daftar');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Kata sandi').fill('sandiAman123');
    await page.getByLabel(/saya berusia 18 tahun atau lebih/i).check();
    await page.getByRole('button', { name: 'Lanjut' }).click();

    // 2. Persetujuan privasi
    await expect(page).toHaveURL(/\/setuju$/);
    const consentAxe = await new AxeBuilder({ page }).analyze();
    expect(consentAxe.violations).toEqual([]);
    await page.getByLabel(/saya paham dan menyetujui/i).check();
    await page.getByRole('button', { name: /setuju dan lanjut/i }).click();

    // 3. Pengukuran awal WHO-5
    await expect(page).toHaveURL(/\/mulai\/ukur$/);
    const fieldsets = page.locator('fieldset');
    await expect(fieldsets).toHaveCount(5);
    const baselineAxe = await new AxeBuilder({ page }).analyze();
    expect(baselineAxe.violations).toEqual([]);
    for (let i = 0; i < 5; i += 1) {
      await fieldsets.nth(i).locator('button').nth(3).click();
    }
    await page.getByRole('button', { name: /simpan titik awal/i }).click();

    // 4. Pengenalan 3 layar
    await expect(page).toHaveURL(/\/mulai\/pengenalan$/);
    const onboardingAxe = await new AxeBuilder({ page }).analyze();
    expect(onboardingAxe.violations).toEqual([]);
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await page.getByRole('button', { name: 'Lanjut' }).click();
    await page.getByRole('button', { name: /masuk ke beranda/i }).click();

    // 5. Beranda v2 -> CheckinFlowModal 2-langkah stres tinggi (9/10) -> Pemicu -> Coping
    await expect(page).toHaveURL(/\/beranda$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const berandaAxe = await new AxeBuilder({ page }).analyze();
    expect(berandaAxe.violations).toEqual([]);

    await page.getByRole('button', { name: /mulai check-in hari ini/i }).click();
    const checkinDialog = page.getByRole('dialog');
    await expect(checkinDialog).toBeVisible();

    await checkinDialog.getByRole('button', { name: /buruk \(2\/5\)/i }).click();
    await checkinDialog.getByRole('group', { name: /^energi$/i }).locator('button', { hasText: /^2$/ }).click();
    await checkinDialog.getByRole('group', { name: /^stres$/i }).locator('button', { hasText: /^9$/ }).click();
    await checkinDialog.getByRole('button', { name: /^lanjut$/i }).click();

    // Karena stres 9 (>= 9), SafetyGate Tier 1 muncul di atas modal check-in -> tutup dengan tenang
    const gentleDialog = page.getByRole('dialog', { name: /ambil napas sejenak/i });
    await expect(gentleDialog).toBeVisible();
    await gentleDialog.getByRole('button', { name: /lanjutkan dengan tenang/i }).click();
    await expect(gentleDialog).toBeHidden();

    // Langkah 2: Pemicu stres di modal check-in lalu lanjut ke /coping
    const triggerDialog = page.getByRole('dialog', { name: /apa yang paling membebani/i });
    await expect(triggerDialog.getByText('Langkah 2 dari 2')).toBeVisible();
    await triggerDialog.getByRole('button', { name: /tugas dan tenggat/i }).click();
    await triggerDialog.getByRole('button', { name: /^lanjut$/i }).click();

    await expect(page).toHaveURL(/\/coping$/);
    await expect(page.getByRole('heading', { name: /saran coping singkat/i })).toBeVisible();

    // Selesaikan 1 kartu coping + beri rating mood sesudah coping, lalu verifikasi persistensi saat reload
    await page.getByRole('button', { name: /selesai, beri penilaian/i }).click();
    await page.getByRole('group', { name: /mood sesudah coping/i }).getByRole('button', { name: /4.*baik/i }).click();
    await page.getByRole('button', { name: /simpan penilaian/i }).click();
    await expect(page.getByText(/penilaian tersimpan/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/1\/\d+ selesai/i)).toBeVisible();

    // 6. Refleksi memicu SafetyGate Tingkat 2 (TEXT_MATCH) lalu kembali ke aplikasi
    await page.getByRole('link', { name: /tulis refleksi hari ini/i }).click();
    await expect(page).toHaveURL(/\/refleksi$/);
    await page.getByLabel(/satu hal yang terasa berat hari ini/i).fill('Rasanya sangat berat, tidak mau hidup lagi.');
    await page.getByLabel(/satu hal yang berjalan baik hari ini/i).fill('Masih sempat buka aplikasi ini.');
    await page.getByRole('button', { name: /simpan refleksi/i }).click();

    const crisisDialog = page.getByRole('dialog');
    await expect(crisisDialog).toBeVisible();
    await expect(crisisDialog.getByText(/kami peduli denganmu/i)).toBeVisible();
    await crisisDialog.getByRole('button', { name: /kembali ke aplikasi/i }).click();
    await expect(page).toHaveURL(/\/ringkasan-hari$/);

    // 7. Perkembangan v2 (F8 & F9) + Bantuan v2 + Dasar & Bukti (F13)
    await page.goto('/perkembangan');
    await expect(page.getByRole('heading', { level: 1, name: /^perkembangan$/i })).toBeVisible();
    await expect(page.getByText(/perbandingan stres mingguan/i)).toBeVisible();
    await expect(page.getByText(/masih mengenali polamu/i)).toBeVisible();

    await page.goto('/bantuan');
    await expect(page.getByRole('heading', { level: 1, name: /^bantuan$/i })).toBeVisible();
    await page.getByRole('button', { name: /^psikolog$/i }).click();
    const helpDialog = page.getByRole('dialog');
    await expect(helpDialog.getByText(/pertimbangkan ngobrol dengan psikolog/i)).toBeVisible();
    await helpDialog.getByRole('button', { name: /nanti saja/i }).click();

    await page.goto('/profil/dasar-bukti');
    await expect(page.getByText(/tim mindbalance/i)).toBeVisible();

    // 8. Hapus akun permanen dari Profil v2
    await page.goto('/profil');
    await page.getByRole('button', { name: /hapus semua data/i }).click();
    const deleteDialog = page.getByRole('dialog');
    await deleteDialog.getByLabel(/ketik "hapus"/i).fill('HAPUS');
    await deleteDialog.getByLabel(/kata sandi akun/i).fill('sandiAman123');
    await deleteDialog.getByRole('button', { name: /ya, hapus permanen/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
