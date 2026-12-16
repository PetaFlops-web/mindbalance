import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import type { MeProfile } from '../../common/api/types';
import { Button, Card } from '../../common/ui';
import { useMeQuery } from '../../features/auth/api';

export function resolveNextOnboardingPath(me: MeProfile): string {
  if (!me.consentOk) return '/setuju';
  if (!me.baselineDone) return '/mulai/ukur';
  if (!me.onboardingDone) return '/mulai/pengenalan';
  return '/beranda';
}

function GuardLoading() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center p-4">
      <Card className="w-full text-center">
        <p className="text-base font-medium text-[var(--text-2)]">Menyiapkan ruangmu...</p>
      </Card>
    </div>
  );
}

function GuardError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center p-4">
      <Card className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-base text-[var(--text-1)]">
          Belum berhasil memuat status akunmu. Periksa koneksi lalu coba lagi.
        </p>
        <Button onClick={onRetry}>Coba lagi</Button>
      </Card>
    </div>
  );
}

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { data: me, isLoading, isError, refetch } = useMeQuery();

  if (isLoading) return <GuardLoading />;
  if (isError) return <GuardError onRetry={() => void refetch()} />;
  if (!me) return <Navigate to="/masuk" replace />;

  return children ? <>{children}</> : <Outlet />;
}

export function RequireConsent({ children }: { children?: ReactNode }) {
  const { data: me, isLoading, isError, refetch } = useMeQuery();

  if (isLoading) return <GuardLoading />;
  if (isError) return <GuardError onRetry={() => void refetch()} />;
  if (!me) return <Navigate to="/masuk" replace />;
  if (!me.consentOk) return <Navigate to="/setuju" replace />;

  return children ? <>{children}</> : <Outlet />;
}

export function RequireOnboarded({ children }: { children?: ReactNode }) {
  const { data: me, isLoading, isError, refetch } = useMeQuery();

  if (isLoading) return <GuardLoading />;
  if (isError) return <GuardError onRetry={() => void refetch()} />;
  if (!me) return <Navigate to="/masuk" replace />;
  if (!me.consentOk) return <Navigate to="/setuju" replace />;
  if (!me.baselineDone) return <Navigate to="/mulai/ukur" replace />;
  if (!me.onboardingDone) return <Navigate to="/mulai/pengenalan" replace />;

  return children ? <>{children}</> : <Outlet />;
}
