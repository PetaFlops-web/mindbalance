import { useState, type FormEvent } from 'react';
import { getFriendlyErrorMessage } from '../../../common/api/errors';
import type { Who5CatalogData } from '../../../common/api/types';
import { AlertBanner, Button, Card } from '../../../common/ui';

export interface Who5FormProps {
  title: string;
  subtitle: string;
  catalog: Who5CatalogData;
  isSubmitting: boolean;
  submitLabel: string;
  onSubmit: (answers: number[]) => Promise<void>;
}

export function Who5Form({
  title,
  subtitle,
  catalog,
  isSubmitting,
  submitLabel,
  onSubmit,
}: Who5FormProps) {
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

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="grid w-full gap-6 lg:grid-cols-[1.7fr_1fr]">
      {/* Kolom kiri: Kartu kuesioner selaras gaya Check-in FigCraft */}
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-6 rounded-[32px] p-6 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#1b1a29] sm:text-3xl">{title}</h1>
              <p className="mt-1 text-sm text-[#6c6b7e]">{subtitle}</p>
            </div>
            <span className="w-fit shrink-0 rounded-full bg-[var(--accent-tint)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-forest)]">
              {answeredCount} dari {catalog.items.length} terjawab
            </span>
          </div>

          <p className="rounded-2xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-sm font-semibold text-[var(--text-1)]">
            {catalog.timeframePrompt}
          </p>

          {errorMsg ? (
            <AlertBanner tone="warm">
              <p>{errorMsg}</p>
            </AlertBanner>
          ) : null}

          <div className="flex flex-col gap-4">
            {catalog.items.map((item, idx) => (
              <fieldset
                key={item.index}
                className="rounded-[20px] border border-[var(--border-subtle)] bg-white p-4 shadow-xs sm:p-5"
              >
                <legend className="text-base font-semibold text-[var(--text-1)]">
                  {idx + 1}. {item.text}
                </legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {catalog.options.map((opt) => {
                    const selected = answers[idx] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelect(idx, opt.value)}
                        className={[
                          'min-h-[44px] rounded-2xl border px-3.5 py-2 text-left text-sm font-medium transition-colors cursor-pointer',
                          selected
                            ? 'border-transparent bg-[var(--accent)] font-semibold text-[var(--accent-text)] shadow-xs'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--accent-tint)]',
                        ].join(' ')}
                      >
                        <span className="font-bold">{opt.value}</span> — {opt.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] px-6 py-4">
          <p className="text-xs text-[#6c6b7e] sm:text-sm">
            Ini gambaran dirimu saat ini, bukan diagnosis medis.
          </p>
          <Button type="submit" loading={isSubmitting} disabled={!allAnswered}>
            {submitLabel}
          </Button>
        </Card>
      </div>

      {/* Kolom kanan: Ringkasan & Atribusi WHO-5 */}
      <aside className="flex flex-col gap-4">
        <Card className="p-6">
          <h2 className="text-base font-bold text-[#1b1a29]">Ringkasan pengisian</h2>
          <dl className="mt-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
              <dt className="text-sm text-[#6c6b7e]">Pertanyaan dijawab</dt>
              <dd className="text-sm font-bold text-[#1b1a29]">
                {answeredCount} / {catalog.items.length}
              </dd>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
              <dt className="text-sm text-[#6c6b7e]">Rentang skor</dt>
              <dd className="text-sm font-bold text-[#1b1a29]">0 – 100</dd>
            </div>
          </dl>
        </Card>

        <Card tone="soft" className="p-5 text-xs leading-relaxed text-[#38364c]">
          <p className="font-bold text-[#1b1a29]">Catatan Instrumen (WHO-5):</p>
          <p className="mt-1.5">{catalog.citation}</p>
          <p className="mt-1.5">{catalog.translationDisclaimer}</p>
        </Card>
      </aside>
    </form>
  );
}
