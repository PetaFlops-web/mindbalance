import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Card } from '../common/ui';
import { LandingPage } from '../features/auth/LandingPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { BerandaPage } from '../features/home/BerandaPage';
import { RequireAuth, RequireConsent, RequireOnboarded } from './guards/OnboardingGuards';
import { AppShell } from './layouts/AppShell';
import { PublicLayout } from './layouts/PublicLayout';
import { RootLayout } from './layouts/RootLayout';

// Lazy-load rute sekunder & berat agar bundle awal tetap ringan (< 150 KB gzip)
const ConsentPage = lazy(() =>
  import('../features/consent/ConsentPage').then((m) => ({ default: m.ConsentPage })),
);
const BaselineWho5Page = lazy(() =>
  import('../features/assessment/pages/BaselineWho5Page').then((m) => ({
    default: m.BaselineWho5Page,
  })),
);
const OnboardingPage = lazy(() =>
  import('../features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const CheckinPage = lazy(() =>
  import('../features/checkin/pages/CheckinPage').then((m) => ({ default: m.CheckinPage })),
);
const TriggerPickerPage = lazy(() =>
  import('../features/checkin/pages/TriggerPickerPage').then((m) => ({
    default: m.TriggerPickerPage,
  })),
);
const CopingPage = lazy(() =>
  import('../features/coping/pages/CopingPage').then((m) => ({ default: m.CopingPage })),
);
const ReflectionPage = lazy(() =>
  import('../features/reflection/pages/ReflectionPage').then((m) => ({
    default: m.ReflectionPage,
  })),
);
const DaySummaryPage = lazy(() =>
  import('../features/reflection/pages/DaySummaryPage').then((m) => ({
    default: m.DaySummaryPage,
  })),
);
const FollowupWho5Page = lazy(() =>
  import('../features/assessment/pages/FollowupWho5Page').then((m) => ({
    default: m.FollowupWho5Page,
  })),
);
const HelpMenuPage = lazy(() =>
  import('../features/help/pages/HelpMenuPage').then((m) => ({ default: m.HelpMenuPage })),
);
const HelpNowPage = lazy(() =>
  import('../features/help/pages/HelpNowPage').then((m) => ({ default: m.HelpNowPage })),
);
const FeatureGateNoticePage = lazy(() =>
  import('../features/help/pages/FeatureGateNoticePage').then((m) => ({
    default: m.FeatureGateNoticePage,
  })),
);
const ProfilePage = lazy(() =>
  import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const TrendsPage = lazy(() =>
  import('../features/trends/TrendsPage').then((m) => ({ default: m.TrendsPage })),
);
const AssessmentComparisonPage = lazy(() =>
  import('../features/assessment/pages/AssessmentComparisonPage').then((m) => ({
    default: m.AssessmentComparisonPage,
  })),
);
const EvidencePage = lazy(() =>
  import('../features/evidence/EvidencePage').then((m) => ({ default: m.EvidencePage })),
);

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Card className="mx-auto max-w-xl text-center">
          <p className="text-base text-[var(--text-2)]">Memuat halaman...</p>
        </Card>
      }
    >
      {children}
    </Suspense>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          {/* Rute publik termasuk bantuan darurat */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/daftar" element={<RegisterPage />} />
            <Route path="/masuk" element={<LoginPage />} />
            <Route
              path="/bantuan/sekarang"
              element={
                <LazyRoute>
                  <HelpNowPage />
                </LazyRoute>
              }
            />
            <Route
              path="/bantuan/direktori"
              element={
                <LazyRoute>
                  <FeatureGateNoticePage
                    badge="Segera Hadir · F11"
                    title="Direktori Bantuan Terverifikasi"
                    description="Daftar layanan konselor kampus, layanan psikologi, dan hotline terverifikasi akan tampil di sini setelah layanan direktori backend dan verifikasi kontak selesai."
                    backTo="/bantuan/sekarang"
                    backLabel="Buka panduan menenangkan diri"
                  />
                </LazyRoute>
              }
            />
          </Route>

          {/* Rute gerbang onboarding */}
          <Route element={<RequireAuth />}>
            <Route element={<PublicLayout />}>
              <Route
                path="/setuju"
                element={
                  <LazyRoute>
                    <ConsentPage />
                  </LazyRoute>
                }
              />
            </Route>
          </Route>

          <Route element={<RequireConsent />}>
            <Route element={<PublicLayout />}>
              <Route
                path="/mulai/ukur"
                element={
                  <LazyRoute>
                    <BaselineWho5Page />
                  </LazyRoute>
                }
              />
              <Route
                path="/mulai/pengenalan"
                element={
                  <LazyRoute>
                    <OnboardingPage />
                  </LazyRoute>
                }
              />
            </Route>
          </Route>

          {/* Rute utama terproteksi penuh */}
          <Route element={<RequireOnboarded />}>
            <Route element={<AppShell />}>
              <Route path="/beranda" element={<BerandaPage />} />
              <Route
                path="/checkin"
                element={
                  <LazyRoute>
                    <CheckinPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/checkin/pemicu"
                element={
                  <LazyRoute>
                    <TriggerPickerPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/coping"
                element={
                  <LazyRoute>
                    <CopingPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/refleksi"
                element={
                  <LazyRoute>
                    <ReflectionPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/ringkasan-hari"
                element={
                  <LazyRoute>
                    <DaySummaryPage />
                  </LazyRoute>
                }
              />

              <Route
                path="/perkembangan"
                element={
                  <LazyRoute>
                    <TrendsPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/perkembangan/pengukuran"
                element={
                  <LazyRoute>
                    <AssessmentComparisonPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/pengukuran-ulang"
                element={
                  <LazyRoute>
                    <FollowupWho5Page />
                  </LazyRoute>
                }
              />

              <Route
                path="/bantuan"
                element={
                  <LazyRoute>
                    <HelpMenuPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/bantuan/ringkasan"
                element={
                  <LazyRoute>
                    <FeatureGateNoticePage
                      badge="Iterasi Lanjutan · F10"
                      title="Ringkasan Pribadi (Segera Hadir)"
                      description="Fitur penyusunan pratinjau ringkasan pribadi satu halaman untuk dicetak atau disalin akan aktif setelah endpoint ringkasan pribadi backend tersedia."
                      backTo="/bantuan"
                      backLabel="Kembali ke Bantuan"
                    />
                  </LazyRoute>
                }
              />

              <Route
                path="/fokus/*"
                element={
                  <LazyRoute>
                    <FeatureGateNoticePage
                      badge="Iterasi Lanjutan · F4 & F5"
                      title="Prioritas Tugas & Sesi Fokus (Segera Hadir)"
                      description="Pemilihan tiga prioritas harian adaptif dan sesi fokus laut dalam dijadwalkan aktif pada iterasi lanjutan setelah layanan backend F4 & F5 selesai."
                      backTo="/beranda"
                      backLabel="Kembali ke Beranda"
                    />
                  </LazyRoute>
                }
              />

              <Route
                path="/profil"
                element={
                  <LazyRoute>
                    <ProfilePage />
                  </LazyRoute>
                }
              />
              <Route
                path="/profil/dasar-bukti"
                element={
                  <LazyRoute>
                    <EvidencePage />
                  </LazyRoute>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
