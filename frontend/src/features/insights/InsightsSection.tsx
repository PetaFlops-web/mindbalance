import { useState } from 'react';
import { AiStatusNote } from '../../common/components/AiStatusNote';
import { AlertBanner, Card, Dialog } from '../../common/ui';
import { useDailyInsightsQuery, useInsightExplanationQuery } from './api';

export function InsightsSection() {
  const { data, isLoading, isError } = useDailyInsightsQuery();
  const [selectedInsightId, setSelectedInsightId] = useState<string | null>(null);
  const explanationQuery = useInsightExplanationQuery(selectedInsightId);

  return (
    <Card tone="white" className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <svg
          className="h-5 w-5 shrink-0 text-[var(--accent-deep)]"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path
            d="m10 3 1.4 3.6L15 8l-3.6 1.4L10 13l-1.4-3.6L5 8l3.6-1.4L10 3Zm5.5 8.5.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
            strokeLinejoin="round"
          />
        </svg>
        <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">Ringkasan pola</h2>
      </div>

      {isLoading ? (
        <p className="text-base text-[var(--text-2)]">Memuat ringkasan pola...</p>
      ) : isError || !data || data.status === 'unavailable' ? (
        <AiStatusNote message={data?.message} />
      ) : data.status === 'insufficient_data' ? (
        <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
          <p className="text-sm font-bold text-[var(--text-1)]">Masih mengenali polamu</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-2)]">
            {data.message ??
              `Catat check-in pada minimal ${data.required} hari berbeda agar ringkasan pola mulai muncul. Saat ini baru ${data.daysWithCheckin} dari ${data.required} hari.`}
          </p>
        </div>
      ) : data.status === 'no_pattern' ? (
        <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
          <p className="text-sm leading-relaxed text-[var(--text-1)]">
            {data.message ?? 'Belum terlihat pola yang menonjol, terus catat pelan-pelan ya.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {data.items.map((item) => (
            <div key={item.id} className="flex flex-col items-start gap-3">
              <p className="text-[15px] leading-relaxed text-[var(--text-1)]">{item.text}</p>
              <button
                type="button"
                onClick={() => setSelectedInsightId(item.id)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--accent-deep)] bg-white px-4 py-2 text-xs font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)] cursor-pointer sm:text-sm"
              >
                Kenapa muncul ini?
              </button>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selectedInsightId)}
        title="Kenapa insight ini muncul?"
        onClose={() => setSelectedInsightId(null)}
      >
        {explanationQuery.isLoading ? (
          <p className="text-base text-[var(--text-2)]">Memuat penjelasan data dasar...</p>
        ) : explanationQuery.isError || !explanationQuery.data ? (
          <AlertBanner tone="warm">
            <p>Penjelasan belum berhasil dimuat. Coba tutup dan buka kembali.</p>
          </AlertBanner>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl bg-[var(--accent-tint)] p-4">
              <p className="text-sm font-semibold text-[var(--accent-forest)]">Kalimat ringkasan</p>
              <p className="mt-1 text-base font-medium text-[var(--text-1)]">
                {explanationQuery.data.summaryText}
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-1)]">Dasar perhitungan sistem</h3>
              <p className="mt-1 text-base leading-relaxed text-[var(--text-slate)]">
                {explanationQuery.data.explanation}
              </p>
            </div>
            <p className="rounded-2xl bg-[var(--surface-soft)] p-3.5 text-sm text-[var(--text-2)]">
              {explanationQuery.data.disclaimer}
            </p>
          </div>
        )}
      </Dialog>
    </Card>
  );
}
