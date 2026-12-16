import { Link, Navigate } from 'react-router-dom';
import { Card } from '../../common/ui';
import { resolveNextOnboardingPath } from '../../app/guards/OnboardingGuards';
import { useMeQuery } from './api';

export function LandingPage() {
  const { data: me } = useMeQuery();

  if (me) {
    return <Navigate to={resolveNextOnboardingPath(me)} replace />;
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Card className="flex flex-col gap-5 p-6 sm:p-10">
        <span className="inline-flex w-fit rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
          Pendamping Harian Mahasiswa
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-1)] sm:text-4xl">
          Tenangkan pikiran, pahami polamu setiap hari.
        </h1>
        <p className="text-base leading-relaxed text-[var(--text-2)]">
          MindBalance membantumu mencatat suasana hati, energi, dan stres dalam 30 detik, mengenali
          pemicu tekanan, serta menemukan langkah coping ringan.
        </p>

        <div className="rounded-2xl bg-[var(--surface-soft)] p-4 text-sm text-[var(--text-slate)]">
          <p className="font-semibold text-[var(--text-1)]">Batas layanan:</p>
          <p className="mt-1">
            Aplikasi ini bukan alat diagnosis medis, tidak menggantikan konselor atau psikolog, dan
            tidak pernah mengirim catatanmu ke pihak mana pun tanpa kendalimu.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/daftar"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
          >
            Mulai buat akun
          </Link>
          <Link
            to="/masuk"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white px-6 py-2.5 text-base font-semibold text-[var(--text-slate)] hover:bg-[var(--accent-tint)]"
          >
            Sudah punya akun
          </Link>
        </div>
      </Card>
    </div>
  );
}
