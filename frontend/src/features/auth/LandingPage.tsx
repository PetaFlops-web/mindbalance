import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { resolveNextOnboardingPath } from '../../app/guards/OnboardingGuards';
import { MoodDroplet } from '../../common/ui';
import { useMeQuery } from './api';

type LandingMoodId = 'tenang' | 'biasa' | 'capek' | 'cemas';

const MOOD_DETAILS: Record<LandingMoodId, { label: string; reply: string }> = {
  tenang: {
    label: 'Tenang',
    reply: 'Enak didengar. Catat apa yang bikin harimu terasa ringan.',
  },
  biasa: {
    label: 'Biasa aja',
    reply: 'Hari yang datar juga layak dicatat. Cek energi dan bebanmu pelan-pelan.',
  },
  capek: {
    label: 'Capek',
    reply: 'Wajar kalau energi lagi turun. Pilih satu hal ringan saja dulu, sisanya nanti.',
  },
  cemas: {
    label: 'Cemas',
    reply: 'Nggak apa-apa kalau pikiran lagi ramai. Mulai dari satu tarikan napas pelan.',
  },
};

const MOOD_ORDER: LandingMoodId[] = ['tenang', 'biasa', 'capek', 'cemas'];

const SAMPLE_BARS = [
  {
    label: 'Suasana hati',
    valueText: 'Lumayan',
    widthClass: 'w-[66%]',
    barColor: '#4fd1c5',
  },
  {
    label: 'Energi',
    valueText: 'Rendah',
    widthClass: 'w-[28%]',
    barColor: '#b9f3ec',
  },
  {
    label: 'Stres',
    valueText: 'Tinggi',
    widthClass: 'w-[78%]',
    barColor: '#f2a7a0',
  },
];

const GROUNDING_STEPS = [
  { count: '5', detail: 'hal yang kamu lihat' },
  { count: '4', detail: 'hal yang bisa kamu sentuh' },
  { count: '3', detail: 'suara yang kamu dengar' },
  { count: '2', detail: 'aroma yang tercium' },
  { count: '1', detail: 'rasa di mulutmu' },
];

const CONTROL_ROWS = [
  {
    title: 'Dienkripsi',
    description: 'Catatan refleksimu disimpan dalam bentuk terenkripsi.',
  },
  {
    title: 'AI itu pilihan',
    description: 'Pemrosesan AI hanya berjalan kalau kamu mengaktifkannya.',
  },
  {
    title: 'Bisa dibawa, bisa dihapus',
    description: 'Ekspor atau hapus datamu kapan saja.',
  },
];

export function LandingPage() {
  const { data: me } = useMeQuery();
  const [selectedMood, setSelectedMood] = useState<LandingMoodId>('tenang');

  if (me) {
    return <Navigate to={resolveNextOnboardingPath(me)} replace />;
  }

  const activeMood = MOOD_DETAILS[selectedMood];

  return (
    <div className="flex w-full flex-col">
      {/* Band 1: Hero interaktif */}
      <section className="bg-[var(--bg-canvas)] pt-6 pb-10 sm:pt-12 sm:pb-16">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12 lg:px-10">
          <div className="flex flex-col gap-5">
            <h1 className="text-[32px] font-bold leading-[1.12] tracking-tight text-[var(--text-1)] sm:text-[44px] lg:text-[52px]">
              Gimana kabarmu,
              <br />
              sebenarnya?
            </h1>

            <p className="max-w-lg text-[15px] leading-relaxed text-[var(--text-2)] sm:text-base lg:text-[17px]">
              Di sela tugas dan kelas, luangkan 30 detik untuk mencatat suasana hati, energi, dan
              stresmu. Coba pilih satu:
            </p>

            <div
              role="group"
              aria-label="Pilih suasana hati contoh"
              className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4 sm:gap-3"
            >
              {MOOD_ORDER.map((moodId) => {
                const option = MOOD_DETAILS[moodId];
                const isSelected = moodId === selectedMood;
                return (
                  <button
                    key={moodId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedMood(moodId)}
                    className={[
                      'flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl bg-white px-3 py-3 text-sm font-semibold text-[var(--text-1)] transition focus-visible:outline-3',
                      isSelected
                        ? 'border-2 border-[var(--text-1)] shadow-xs'
                        : 'border border-[var(--border-subtle)] hover:border-[var(--accent-deep)]/40',
                    ].join(' ')}
                  >
                    <MoodDroplet mood={moodId} className="h-9 w-7" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-row items-center gap-4 sm:flex-col sm:items-center sm:gap-5 lg:justify-self-center">
            <MoodDroplet
              mood={selectedMood}
              className="h-24 w-20 sm:h-44 sm:w-36 lg:h-52 lg:w-44"
            />
            <div
              aria-live="polite"
              className="flex-1 rounded-2xl border border-[var(--border-subtle)]/80 bg-white px-5 py-4 shadow-[var(--shadow-card)] sm:w-full sm:max-w-[340px]"
            >
              <p className="text-sm leading-relaxed text-[var(--text-slate)] sm:text-[15px]">
                {activeMood.reply}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Wave transisi terang -> gelap */}
      <div className="bg-[var(--bg-canvas)] leading-none" aria-hidden="true">
        <svg
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="-mb-px block h-7 w-full sm:h-11"
        >
          <path
            d="M0,24 C240,0 480,44 760,22 C1040,0 1240,28 1440,14 L1440,48 L0,48 Z"
            fill="#0c2030"
          />
        </svg>
      </div>

      {/* Band 2: Dark section 30 detik */}
      <section className="bg-[#0c2030] py-12 text-white sm:py-20">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16 lg:px-10">
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline gap-2.5">
              <span
                className="text-[64px] font-bold leading-none tracking-tight text-[#4fd1c5] sm:text-[88px] lg:text-[96px]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                30
              </span>
              <span
                className="text-2xl font-bold text-white sm:text-3xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                detik
              </span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#cbd9e4] sm:text-base">
              Tiga geseran dan satu pemicu. Selesai, tanpa target dan tanpa merasa dihukum kalau
              terlewat.
            </p>
          </div>

          <div className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-xs font-medium tracking-wide text-[#9fb3c4] sm:text-sm">
              Contoh catatan
            </p>

            <div className="flex flex-col gap-4">
              {SAMPLE_BARS.map((bar) => (
                <div key={bar.label} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-white">{bar.label}</span>
                    <span className="font-semibold text-[#e2edf5]">{bar.valueText}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#193347]">
                    <div
                      className={['h-full rounded-full', bar.widthClass].join(' ')}
                      style={{ backgroundColor: bar.barColor }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="text-sm text-[#cbd9e4]">Pemicu:</span>
              <span className="inline-flex items-center rounded-full bg-[#f2a7a0] px-3.5 py-1 text-xs font-bold text-[#0b1f2e]">
                deadline tugas
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Wave transisi gelap -> toska */}
      <div className="bg-[#0c2030] leading-none" aria-hidden="true">
        <svg
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="-mb-px block h-7 w-full sm:h-11"
        >
          <path
            d="M0,18 C280,44 540,4 820,26 C1100,48 1280,14 1440,26 L1440,48 L0,48 Z"
            fill="#4fd1c5"
          />
        </svg>
      </div>

      {/* Band 3: Grounding 5-4-3-2-1 */}
      <section className="bg-[#4fd1c5] py-12 text-[#0b1f2e] sm:py-16">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 lg:px-10">
          <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-12">
            <h2 className="text-2xl font-bold leading-tight text-[#0b1f2e] sm:text-3xl lg:text-[36px]">
              Kepala penuh? Mulai dari yang ada di sekitarmu.
            </h2>
            <p className="text-sm leading-relaxed text-[#04282b] sm:text-base">
              Saran coping menyesuaikan kondisimu, termasuk napas pelan 4–6 dan grounding 5-4-3-2-1
              ini.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-6 sm:mt-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-7">
            {GROUNDING_STEPS.map((step, index) => (
              <div
                key={step.count}
                className={[
                  'border-t border-[#0b1f2e]/75 pt-3.5',
                  index === GROUNDING_STEPS.length - 1 ? 'col-span-2 sm:col-span-1' : '',
                ].join(' ')}
              >
                <p
                  className="text-3xl font-bold leading-none text-[#0b1f2e] sm:text-[38px]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {step.count}
                </p>
                <p className="mt-2 text-sm font-medium text-[#04282b]">{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Band 4: Privasi, kontrol, dan CTA akhir */}
      <section className="bg-[var(--bg-canvas)] pt-12 pb-24 sm:pt-20 sm:pb-24 lg:pb-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 lg:px-10">
          <h2 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl lg:text-[34px]">
            Catatanmu, kendalimu.
          </h2>

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)] sm:mt-8">
            {CONTROL_ROWS.map((row) => (
              <div
                key={row.title}
                className="flex flex-col gap-1 py-4 sm:py-5 md:grid md:grid-cols-[260px_1fr] md:items-center md:gap-8"
              >
                <h3 className="text-base font-bold text-[var(--text-1)]">{row.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--text-2)] sm:text-[15px]">
                  {row.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-[24px] bg-[var(--accent-tint)] px-5 py-9 text-center sm:mt-14 sm:px-10 sm:py-12">
            <h2 className="mx-auto max-w-xl text-xl font-bold leading-snug text-[var(--text-1)] sm:text-2xl lg:text-[28px]">
              Tenangkan pikiran, pahami polamu setiap hari.
            </h2>

            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/daftar"
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-7 py-3 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)] sm:w-auto"
              >
                Mulai buat akun
              </Link>
              <Link
                to="/masuk"
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white px-7 py-3 text-base font-semibold text-[var(--text-1)] hover:bg-white/80 sm:w-auto"
              >
                Sudah punya akun
              </Link>
            </div>

            <p className="mx-auto mt-6 max-w-2xl text-xs leading-relaxed text-[var(--text-2)] sm:text-sm">
              <strong className="font-semibold text-[var(--text-slate)]">Batas layanan:</strong>{' '}
              Aplikasi ini bukan alat diagnosis medis, tidak menggantikan konselor atau psikolog,
              dan tidak pernah mengirim catatanmu ke pihak mana pun tanpa kendalimu.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
