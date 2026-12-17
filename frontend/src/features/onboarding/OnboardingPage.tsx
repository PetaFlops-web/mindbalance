import { useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../common/api/errors';
import { AlertBanner, BrandLogo, Button } from '../../common/ui';
import { ONBOARDING_STEPS } from '../../content/onboarding.id';
import { useMeQuery } from '../auth/api';
import { useCompleteOnboardingMutation } from './api';

function StepIllustration({ step }: { step: number }): ReactNode {
  if (step === 1) {
    return (
      <svg viewBox="0 0 180 96" className="h-20 w-auto sm:h-24" aria-hidden="true">
        <rect x="24" y="18" width="132" height="7" rx="3.5" fill="#d3e1ec" />
        <circle cx="122" cy="21.5" r="8.5" fill="#4fd1c5" />

        <rect x="24" y="44.5" width="132" height="7" rx="3.5" fill="#d3e1ec" />
        <circle cx="80" cy="48" r="8.5" fill="#4fd1c5" />

        <rect x="24" y="71" width="132" height="7" rx="3.5" fill="#d3e1ec" />
        <circle cx="58" cy="74.5" r="8.5" fill="#4fd1c5" />
      </svg>
    );
  }

  if (step === 2) {
    return (
      <svg viewBox="0 0 180 96" className="h-20 w-auto sm:h-24" aria-hidden="true">
        <ellipse
          cx="90"
          cy="60"
          rx="66"
          ry="22"
          fill="none"
          stroke="#d2f3ef"
          strokeWidth="2.5"
        />
        <ellipse
          cx="90"
          cy="60"
          rx="44"
          ry="14"
          fill="none"
          stroke="#88e3da"
          strokeWidth="2.5"
        />
        <ellipse
          cx="90"
          cy="60"
          rx="20"
          ry="6.5"
          fill="none"
          stroke="#4fd1c5"
          strokeWidth="2.5"
        />
        <circle cx="90" cy="26" r="8.5" fill="#f2a7a0" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 96" className="h-20 w-auto sm:h-24" aria-hidden="true">
      <circle cx="60" cy="48" r="40" fill="#fce7e5" />
      <circle cx="60" cy="48" r="24" fill="#f2a7a0" />
      <path
        d="M60 58.5S48 51 48 43.2a6.4 6.4 0 0 1 12-2.9 6.4 6.4 0 0 1 12 2.9c0 7.8-12 15.3-12 15.3Z"
        fill="none"
        stroke="#0b1f2e"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)]">
      {/* Header gelap dengan progres 3 tahap & gelombang transisi */}
      <section className="bg-[#0c2030] pt-6 pb-24 text-white sm:pt-8 sm:pb-28">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 lg:px-10">
          <div className="inline-flex items-center gap-2.5 text-lg font-bold text-white">
            <BrandLogo size="sm" />
            <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
          </div>

          <div className="mt-6 flex flex-col items-center gap-2.5 text-center sm:mt-4">
            <div className="flex items-center gap-2" aria-hidden="true">
              {ONBOARDING_STEPS.map((step, idx) => (
                <span
                  key={step.step}
                  className={[
                    'h-1.5 w-12 rounded-full transition-colors sm:w-14',
                    idx <= stepIndex ? 'bg-[#4fd1c5]' : 'bg-white/25',
                  ].join(' ')}
                />
              ))}
            </div>
            <p className="text-xs font-medium text-[#b8cad8] sm:text-sm">
              Panduan {current.step} dari {ONBOARDING_STEPS.length}
            </p>
          </div>
        </div>
      </section>

      <div className="bg-[#0c2030] leading-none" aria-hidden="true">
        <svg
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="-mb-px block h-7 w-full text-[var(--bg-canvas)] sm:h-11"
        >
          <path
            d="M0,18 C360,48 720,4 1080,28 C1260,38 1370,22 1440,12 L1440,48 L0,48 Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* Kartu panduan terpusat menumpuk lembut di atas gelombang */}
      <div className="relative z-10 mx-auto -mt-20 w-full max-w-3xl px-4 pb-12 sm:-mt-24 sm:px-8 sm:pb-16">
        <div className="flex flex-col items-center rounded-[28px] border border-[var(--border-subtle)]/70 bg-white px-6 py-8 text-center shadow-[0_14px_40px_rgba(11,31,46,0.08)] sm:px-12 sm:py-10">
          <StepIllustration step={current.step} />

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0b1f2e] sm:text-[30px]">
            {current.title}
          </h1>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-slate)] sm:text-base">
            {current.description}
          </p>

          <div className="mt-5 w-full max-w-lg rounded-2xl bg-[var(--surface-soft)] px-5 py-4 text-xs leading-relaxed text-[var(--text-2)] sm:text-sm">
            {current.highlight}
          </div>

          {errorMsg ? (
            <div className="mt-5 w-full max-w-lg text-left">
              <AlertBanner tone="warm">
                <p>{errorMsg}</p>
              </AlertBanner>
            </div>
          ) : null}

          <div className="mt-8 flex w-full max-w-lg items-center justify-between gap-3">
            <Button
              variant="secondary"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              disabled={stepIndex === 0}
              className="min-w-[120px]"
            >
              Sebelumnya
            </Button>

            {isLast ? (
              <Button
                loading={completeOnboarding.isPending}
                onClick={() => void handleFinish()}
                className="min-w-[160px]"
              >
                Masuk ke Beranda
              </Button>
            ) : (
              <Button
                onClick={() => setStepIndex((prev) => prev + 1)}
                className="min-w-[110px]"
              >
                Lanjut
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
