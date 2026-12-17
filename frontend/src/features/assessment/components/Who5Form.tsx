import { useId, useState, type FormEvent } from 'react';
import { getFriendlyErrorMessage } from '../../../common/api/errors';
import type { Who5CatalogData } from '../../../common/api/types';
import { AlertBanner, BrandLogo, Button } from '../../../common/ui';

export interface Who5FormProps {
  title: string;
  subtitle: string;
  catalog: Who5CatalogData;
  isSubmitting: boolean;
  submitLabel: string;
  variant?: 'public' | 'embedded';
  onSubmit: (answers: number[]) => Promise<void>;
}

export function Who5Form({
  title,
  subtitle,
  catalog,
  isSubmitting,
  submitLabel,
  variant = 'public',
  onSubmit,
}: Who5FormProps) {
  const formIdPrefix = useId();
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    catalog.items.map(() => null),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const answeredCount = answers.filter((val) => val !== null).length;
  const allAnswered = answeredCount === catalog.items.length;

  function handleSelect(index: number, value: number): void {
    setAnswers((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setErrorMsg(null);
    if (!allAnswered) {
      setErrorMsg('Pilih satu jawaban pada setiap pertanyaan terlebih dahulu.');
      return;
    }

    try {
      await onSubmit(answers as number[]);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  const isPublic = variant === 'public';

  return (
    <form
      onSubmit={(e) => void handleFormSubmit(e)}
      className={
        isPublic
          ? 'flex min-h-screen w-full flex-col bg-[var(--bg-canvas)]'
          : 'flex w-full flex-col gap-5'
      }
    >
      {isPublic ? (
        <>
          {/* Header gelap dengan gelombang ke bawah */}
          <section className="bg-[#0c2030] pt-6 pb-8 text-white sm:pt-8 sm:pb-10">
            <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 lg:px-10">
              <div className="inline-flex items-center gap-2.5 text-lg font-bold text-white">
                <BrandLogo size="sm" />
                <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px] lg:text-[42px]">
                    {title}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#cbd9e4] sm:text-base">
                    {subtitle}
                  </p>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-sm font-bold text-[#4fd1c5] sm:text-base">
                    {answeredCount} dari {catalog.items.length} terjawab
                  </p>
                  <p className="mt-0.5 text-xs text-[#9fb3c4] sm:text-sm">Rentang skor 0 – 100</p>
                </div>
              </div>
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
        </>
      ) : (
        <header className="flex flex-col gap-3 rounded-[24px] bg-[#0c2030] px-6 py-6 text-white sm:flex-row sm:items-end sm:justify-between sm:px-8">
          <div>
            <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#cbd9e4] sm:text-base">{subtitle}</p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-sm font-bold text-[#4fd1c5] sm:text-base">
              {answeredCount} dari {catalog.items.length} terjawab
            </p>
            <p className="mt-0.5 text-xs text-[#9fb3c4] sm:text-sm">Rentang skor 0 – 100</p>
          </div>
        </header>
      )}

      <div
        className={
          isPublic
            ? 'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-24 sm:px-8 sm:pt-7 md:pb-16 lg:px-10'
            : 'flex w-full flex-col pb-4'
        }
      >
        <p className="text-base font-bold text-[var(--text-1)]">{catalog.timeframePrompt}</p>

        {errorMsg ? (
          <div className="mt-4">
            <AlertBanner tone="warm">
              <p>{errorMsg}</p>
            </AlertBanner>
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-3.5">
          {catalog.items.map((item, idx) => {
            const legendId = `${formIdPrefix}-q-${item.index}`;
            return (
              <fieldset
                key={item.index}
                aria-labelledby={legendId}
                className="rounded-[20px] border border-[var(--border-subtle)]/80 bg-white px-5 py-4 shadow-[var(--shadow-card)] sm:px-6 sm:py-4.5"
              >
                <legend id={legendId} className="sr-only">
                  {idx + 1}. {item.text}
                </legend>
                <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
                  <p
                    aria-hidden="true"
                    className="text-[15px] font-semibold leading-snug text-[var(--text-1)] lg:w-[290px] lg:shrink-0 xl:w-[320px]"
                  >
                    {idx + 1}. {item.text}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-1 lg:flex-wrap lg:justify-end">
                    {catalog.options.map((opt) => {
                      const selected = answers[idx] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelect(idx, opt.value)}
                          className={[
                            'inline-flex min-h-[44px] items-center justify-center rounded-full border px-3.5 py-2 text-center text-xs font-medium whitespace-nowrap transition-colors cursor-pointer sm:px-4 sm:text-[13px]',
                            selected
                              ? 'border-transparent bg-[var(--accent)] font-semibold text-[var(--accent-text)] shadow-xs'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--accent-tint)]',
                          ].join(' ')}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl text-xs leading-relaxed text-[var(--text-2)]">
            <p>
              <strong className="font-semibold text-[var(--text-slate)]">
                Catatan Instrumen (WHO-5):
              </strong>{' '}
              {catalog.citation}
            </p>
            <p className="mt-1">{catalog.translationDisclaimer}</p>
          </div>

          <Button
            type="submit"
            loading={isSubmitting}
            disabled={!allAnswered}
            className="w-full shrink-0 sm:w-auto lg:min-w-[160px]"
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
