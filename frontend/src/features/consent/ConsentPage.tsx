import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage, isApiError } from '../../common/api/errors';
import { AlertBanner, BrandLogo, Button } from '../../common/ui';
import { CONSENT_CONTENT } from '../../content/consent.id';
import { useMeQuery } from '../auth/api';
import { useSubmitConsentMutation } from './api';

function SectionIcon({ index }: { index: number }): ReactNode {
  if (index === 0) {
    return (
      <svg
        className="h-5 w-5 text-[var(--accent-deep)]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg
        className="h-5 w-5 text-[var(--accent-deep)]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
        <path d="M19 17v4M17 19h4" />
      </svg>
    );
  }
  return (
    <svg
      className="h-5 w-5 text-[var(--accent-deep)]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="4" y1="8" x2="20" y2="8" />
      <circle cx="9" cy="8" r="2" fill="white" />
      <line x1="4" y1="16" x2="20" y2="16" />
      <circle cx="15" cy="16" r="2" fill="white" />
    </svg>
  );
}

export function ConsentPage() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const submitConsent = useSubmitConsentMutation();

  const [acceptedRequired, setAcceptedRequired] = useState(false);
  // Bawaan wajib tidak tercentang secara default
  const [aiReflectionConsent, setAiReflectionConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [versionMismatch, setVersionMismatch] = useState(false);

  if (me?.consentOk) {
    return <Navigate to={me.baselineDone ? '/beranda' : '/mulai/ukur'} replace />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setErrorMsg(null);
    setVersionMismatch(false);

    if (!acceptedRequired) {
      setErrorMsg('Centang persetujuan wajib terlebih dahulu untuk melanjutkan.');
      return;
    }

    try {
      const updated = await submitConsent.mutateAsync({
        policyVersion: CONSENT_CONTENT.policyVersion,
        aiReflectionConsent,
      });
      navigate(updated.baselineDone ? '/beranda' : '/mulai/ukur', { replace: true });
    } catch (err) {
      if (isApiError(err) && err.code === 'POLICY_VERSION_MISMATCH') {
        setVersionMismatch(true);
        setErrorMsg(
          'Versi kebijakan privasi telah diperbarui. Muat ulang halaman ini untuk membaca versi terbaru.',
        );
        return;
      }
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)]">
      {/* Header gelap dengan gelombang ke bawah */}
      <section className="bg-[#0c2030] pt-6 pb-8 text-white sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 lg:px-10">
          <div className="inline-flex items-center gap-2.5 text-lg font-bold text-white">
            <BrandLogo size="sm" />
            <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px] lg:text-[42px]">
              {CONSENT_CONTENT.headline}
            </h1>
            <span className="inline-flex items-center rounded-full border border-[#4fd1c5]/50 bg-[#4fd1c5]/10 px-3.5 py-1 text-xs font-semibold text-[#79f7ea] sm:text-sm">
              Versi {CONSENT_CONTENT.policyVersion}
            </span>
          </div>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#cbd9e4] sm:text-base">
            {CONSENT_CONTENT.intro}
          </p>
        </div>
      </section>

      <div className="bg-[#0c2030] leading-none" aria-hidden="true">
        <svg
          viewBox="0 0 1440 44"
          preserveAspectRatio="none"
          className="-mb-px block h-6 w-full text-[var(--bg-canvas)] sm:h-9"
        >
          <path
            d="M0,18 C320,44 680,2 1040,26 C1260,40 1370,22 1440,14 L1440,44 L0,44 Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* Konten 3 kartu + persetujuan */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-24 sm:px-8 sm:pt-7 md:pb-16 lg:px-10">
        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          {CONSENT_CONTENT.sections.map((section, idx) => (
            <section
              key={section.title}
              className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)]/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <div>
                <SectionIcon index={idx} />
              </div>
              <h2 className="text-base font-bold text-[var(--text-1)]">{section.title}</h2>
              <p className="text-sm leading-relaxed text-[var(--text-2)]">{section.body}</p>
            </section>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-5">
          {errorMsg ? (
            <AlertBanner
              tone="warm"
              action={
                versionMismatch ? (
                  <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                    Muat ulang
                  </Button>
                ) : undefined
              }
            >
              <p>{errorMsg}</p>
            </AlertBanner>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex min-h-[44px] cursor-pointer items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-sm leading-relaxed text-[var(--text-1)] shadow-2xs transition hover:border-[var(--accent-deep)]/40 sm:p-5">
              <input
                type="checkbox"
                checked={acceptedRequired}
                onChange={(e) => setAcceptedRequired(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent-deep)]"
              />
              <span>{CONSENT_CONTENT.requiredCheckboxLabel}</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-sm leading-relaxed text-[var(--text-slate)] shadow-2xs transition hover:border-[var(--accent-deep)]/40 sm:p-5">
              <input
                type="checkbox"
                checked={aiReflectionConsent}
                onChange={(e) => setAiReflectionConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent-deep)]"
              />
              <span>{CONSENT_CONTENT.aiConsentLabel}</span>
            </label>
          </div>

          <div className="flex justify-center pt-1">
            <Button
              type="submit"
              loading={submitConsent.isPending}
              disabled={!acceptedRequired}
              className="w-full min-w-[200px] sm:w-auto"
            >
              Setuju dan lanjut
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
