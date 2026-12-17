import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getFriendlyErrorMessage } from '../../common/api/errors';
import { AlertBanner, Button, Card, Input } from '../../common/ui';
import { resolveNextOnboardingPath } from '../../app/guards/OnboardingGuards';
import { useMeQuery, useRegisterMutation } from './api';

const registerFormSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.').max(254),
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
  isAdultConfirmed: z.literal(true, {
    message: 'Kamu perlu mengonfirmasi berusia 18 tahun atau lebih.',
  }),
});

export function RegisterPage() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const registerMutation = useRegisterMutation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  if (me) {
    return <Navigate to={resolveNextOnboardingPath(me)} replace />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setFieldError(null);

    const parsed = registerFormSchema.safeParse({
      email,
      password,
      isAdultConfirmed,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Periksa kembali isianmu.');
      return;
    }

    try {
      await registerMutation.mutateAsync(parsed.data);
      navigate('/setuju', { replace: true });
    } catch (err) {
      setFieldError(getFriendlyErrorMessage(err));
    }
  }

  return (
    <div className="mx-auto w-full max-w-md lg:max-w-4xl">
      {/* Layout selaras ui_ux_MindBalance.figcraft (frame id: 693) */}
      <Card tone="white" noPadding className="grid overflow-hidden lg:grid-cols-[0.95fr_1.05fr]">
        <div className="hidden flex-col justify-between gap-6 border-r border-[var(--border-subtle)] bg-[var(--surface-tint)]/65 p-10 lg:flex">
          <div className="flex flex-col gap-4">
            <span className="inline-flex w-fit rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[var(--accent-deep)] shadow-2xs">
              Langkah awal yang ringan
            </span>
            <h2 className="text-2xl font-bold leading-snug text-[var(--text-1)]">
              Mulai bangun kesadaran diri dengan ritme yang ramah.
            </h2>
            <ul className="flex flex-col gap-2.5 text-sm leading-relaxed text-[var(--text-2)]">
              <li>1. Konfirmasi usia 18+ dan persetujuan privasi yang transparan.</li>
              <li>2. Isi pengukuran awal WHO-5 sebagai titik patokan dirimu.</li>
              <li>3. Catat check-in 30 detik dan dapatkan saran coping harian.</li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white/85 p-4 text-sm text-[var(--text-slate)]">
            <p className="font-semibold text-[var(--text-1)]">Kendali data penuh</p>
            <p className="mt-1 leading-relaxed text-[var(--text-2)]">
              Kamu selalu bisa mengekspor seluruh catatan JSON atau menghapus akun permanen kapan
              pun.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 lg:p-10">
          <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">Buat akunmu</h1>
          <p className="mt-1.5 text-base text-[var(--text-2)]">Cukup email dan kata sandi.</p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-4" noValidate>
            {fieldError ? (
              <AlertBanner tone="warm">
                <p>{fieldError}</p>
              </AlertBanner>
            ) : null}

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="nama@kampus.ac.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Kata sandi"
              type="password"
              autoComplete="new-password"
              placeholder="Buat kata sandi"
              hint="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <label className="flex min-h-[44px] cursor-pointer items-center justify-start gap-2.5 py-1 text-sm text-[var(--text-slate)]">
              <input
                type="checkbox"
                checked={isAdultConfirmed}
                onChange={(e) => setIsAdultConfirmed(e.target.checked)}
                className="h-4.5 w-4.5 shrink-0 accent-[var(--accent-deep)]"
              />
              <span>Saya berusia 18 tahun atau lebih</span>
            </label>

            <Button type="submit" loading={registerMutation.isPending} className="mt-2 w-full">
              Lanjut
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-[var(--text-2)]">
            Sudah punya akun?{' '}
            <Link to="/masuk" className="font-semibold text-[var(--accent-deep)] hover:underline">
              Masuk
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
