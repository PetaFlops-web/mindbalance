import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { z } from 'zod';
import { getFriendlyErrorMessage } from '../../common/api/errors';
import { AlertBanner, Button, Card, Input } from '../../common/ui';
import { resolveNextOnboardingPath } from '../../app/guards/OnboardingGuards';
import { useLoginMutation, useMeQuery } from './api';

const loginFormSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.').max(254),
  password: z.string().min(1, 'Masukkan kata sandimu.').max(128),
});

export function LoginPage() {
  const { data: me } = useMeQuery();
  const loginMutation = useLoginMutation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (me) {
    return <Navigate to={resolveNextOnboardingPath(me)} replace />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Email atau kata sandi belum lengkap.');
      return;
    }

    try {
      await loginMutation.mutateAsync(parsed.data);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'Email atau kata sandi tidak cocok.'));
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <Card tone="glass" className="rounded-[32px] bg-[#f8f8fd]/95 p-7 shadow-xl sm:p-10">
        <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">Masuk kembali</h1>
        <p className="mt-1.5 text-base text-[var(--text-2)]">
          Lanjutkan ruang refleksi harianmu dengan tenang.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-4" noValidate>
          {errorMsg ? (
            <AlertBanner tone="warm">
              <p>{errorMsg}</p>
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
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" loading={loginMutation.isPending} className="mt-2 w-full">
            Masuk
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-[var(--text-2)]">
          Belum punya akun?{' '}
          <Link to="/daftar" className="font-semibold text-[var(--accent-deep)] hover:underline">
            Buat akun
          </Link>
        </p>
      </Card>
    </div>
  );
}
