import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { InsightPublicItem, InsightSolutionItem } from '../../../common/api/types';
import { Card, Dialog } from '../../../common/ui';

export interface SmallStepsSectionProps {
  solutions?: InsightSolutionItem[];
  insightItems?: InsightPublicItem[];
  insightDisclaimer?: string;
}

const FALLBACK_SMALL_STEPS: InsightSolutionItem[] = [
  {
    title: 'Bagi tugas besar jadi langkah kecil 15 menit',
    action: 'Fokus pada satu bagian kecil agar terasa lebih ringan.',
    reason: 'Memecah tugas menjadi bagian kecil membantu mengurangi rasa kewalahan saat memulai.',
    source: 'template',
  },
  {
    title: 'Coba napas pelan 4-6 sebelum tidur',
    action: 'Tarik napas 4 detik, hembuskan perlahan 6 detik.',
    reason: 'Pola napas dengan embusan lebih panjang membantu menenangkan tubuh sebelum beristirahat.',
    source: 'template',
  },
];

export function SmallStepsSection({
  solutions,
  insightItems = [],
  insightDisclaimer,
}: SmallStepsSectionProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const smallSteps =
    solutions && solutions.length > 0 ? solutions.slice(0, 3) : FALLBACK_SMALL_STEPS;
  const selectedStep = selectedIndex !== null ? smallSteps[selectedIndex] ?? null : null;
  const hasAiSource = smallSteps.some((step) => step.source === 'ai');

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
          Langkah kecil yang bisa dicoba
        </h2>
        <p className="mt-0.5 text-sm text-[var(--text-2)]">
          {hasAiSource
            ? 'Saran singkat dari insight AI berdasarkan pola check-in, pemicu, dan refleksimu.'
            : 'Langkah praktis yang disesuaikan dengan catatan terakhirmu.'}
        </p>
      </div>

      <div className={`grid gap-4 ${smallSteps.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        {smallSteps.map((step, idx) => (
          <Card
            key={`${idx}-${step.title}`}
            tone="white"
            className="flex flex-col justify-between gap-4 p-5"
          >
            <div>
              <span className="inline-flex items-center rounded-full bg-[var(--accent-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-forest)]">
                {step.source === 'ai' ? 'Saran dari AI' : 'Langkah pendamping'}
              </span>
              <h3 className="mt-2.5 text-base font-bold leading-snug text-[var(--text-1)]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-2)]">{step.action}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-[var(--accent-deep)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-deep-hover)] sm:text-sm"
              >
                Coba saran ini
              </button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog
        open={selectedStep !== null}
        title={selectedStep?.title ?? 'Langkah kecil'}
        onClose={() => setSelectedIndex(null)}
      >
        {selectedStep ? (
          <div className="flex flex-col gap-4">
            <div>
              <span className="inline-flex items-center rounded-full bg-[var(--accent-tint)] px-3 py-1 text-xs font-semibold text-[var(--accent-forest)]">
                {selectedStep.source === 'ai'
                  ? 'Disusun dari insight AI'
                  : 'Langkah pendamping'}
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--accent-tint)] p-4">
              <p className="text-xs font-semibold text-[var(--accent-forest)]">
                Langkah yang bisa dicoba
              </p>
              <p className="mt-1 text-base font-medium leading-relaxed text-[var(--text-1)]">
                {selectedStep.action}
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-semibold text-[var(--text-2)]">
                Kenapa saran ini muncul
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-1)]">
                {selectedStep.reason}
              </p>
            </div>

            {insightItems.length > 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4">
                <p className="text-xs font-semibold text-[var(--text-2)]">
                  Kaitan dengan ringkasan polamu
                </p>
                <ul className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-[var(--text-1)]">
                  {insightItems.slice(0, 2).map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-deep)]"
                        aria-hidden="true"
                      />
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="text-xs leading-relaxed text-[var(--text-2)]">
              {insightDisclaimer ?? 'Ini gambaran dari catatanmu, bukan diagnosis.'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/refleksi"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent-deep)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-deep-hover)] sm:text-sm"
              >
                Catat di refleksi
              </Link>
              <Link
                to="/coping"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--accent-deep)] bg-white px-4 py-2 text-xs font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)] sm:text-sm"
              >
                Buka latihan coping lain
              </Link>
            </div>
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
