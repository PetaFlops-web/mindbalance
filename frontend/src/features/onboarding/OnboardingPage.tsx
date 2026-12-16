import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../common/api/errors';
import { AlertBanner, Button, Card } from '../../common/ui';
import { ONBOARDING_STEPS } from '../../content/onboarding.id';
import { useMeQuery } from '../auth/api';
import { useCompleteOnboardingMutation } from './api';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const completeOnboarding = useCompleteOnboardingMutation();

  const [stepIndex, setStepIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (me?.onboardingDone) {
    return <Navigate to="/beranda" replace />;
  }

  const current = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0]!;
  const isLast = stepIndex === ONBOARDING_STEPS.length - 1;

  async function handleFinish(): Promise<void> {
    setErrorMsg(null);
    try {
      await completeOnboarding.mutateAsync();
      navigate('/beranda', { replace: true });
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Card tone="white" className="p-6 sm:p-10">
        <div className="flex flex-col items-center gap-5 text-center">
          <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
            Panduan {current.step} dari {ONBOARDING_STEPS.length}
          </span>
          <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">{current.title}</h1>
          <p className="max-w-lg text-base leading-relaxed text-[var(--text-slate)]">
            {current.description}
          </p>
          <div className="mb-card-soft w-full max-w-lg p-4 text-base text-[var(--text-2)]">
            {current.highlight}
          </div>
        </div>

        {errorMsg ? (
          <AlertBanner tone="warm" className="mt-5">
            <p>{errorMsg}</p>
          </AlertBanner>
        ) : null}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            disabled={stepIndex === 0}
          >
            Sebelumnya
          </Button>

          {isLast ? (
            <Button loading={completeOnboarding.isPending} onClick={() => void handleFinish()}>
              Masuk ke Beranda
            </Button>
          ) : (
            <Button onClick={() => setStepIndex((prev) => prev + 1)}>Lanjut</Button>
          )}
        </div>
      </Card>
    </div>
  );
}
