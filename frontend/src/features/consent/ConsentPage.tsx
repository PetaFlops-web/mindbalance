import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage, isApiError } from '../../common/api/errors';
import { AlertBanner, Button, Card } from '../../common/ui';
import { CONSENT_CONTENT } from '../../content/consent.id';
import { useMeQuery } from '../auth/api';
import { useSubmitConsentMutation } from './api';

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
    <div className="mx-auto w-full max-w-4xl">
      <Card tone="white" className="p-6 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">
            {CONSENT_CONTENT.headline}
          </h1>
          <span className="rounded-full bg-[var(--accent-tint)] px-3 py-1 text-sm font-semibold text-[var(--accent-forest)]">
            Versi {CONSENT_CONTENT.policyVersion}
          </span>
        </div>
        <p className="mt-2 text-base text-[var(--text-2)]">{CONSENT_CONTENT.intro}</p>

        <div className="mt-6 flex flex-col gap-4">
          {CONSENT_CONTENT.sections.map((section) => (
            <section key={section.title} className="mb-card-soft p-4 sm:p-5">
              <h2 className="text-base font-bold text-[var(--text-1)]">{section.title}</h2>
              <p className="mt-1.5 text-base leading-relaxed text-[var(--text-slate)]">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-4">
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

          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-base text-[var(--text-1)]">
            <input
              type="checkbox"
              checked={acceptedRequired}
              onChange={(e) => setAcceptedRequired(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>{CONSENT_CONTENT.requiredCheckboxLabel}</span>
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-base text-[var(--text-slate)]">
            <input
              type="checkbox"
              checked={aiReflectionConsent}
              onChange={(e) => setAiReflectionConsent(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>{CONSENT_CONTENT.aiConsentLabel}</span>
          </label>

          <div className="mt-2 flex justify-end">
            <Button type="submit" loading={submitConsent.isPending} disabled={!acceptedRequired}>
              Setuju dan lanjut
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
