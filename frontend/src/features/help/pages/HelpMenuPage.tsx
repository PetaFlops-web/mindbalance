import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { shouldReduceMotion, useReduceMotionSetting } from '../../../common/lib/motionPrefStore';
import { AlertBanner, Button, Card } from '../../../common/ui';
import {
  HELP_SUGGESTIONS,
  HelpSuggestionModal,
  type HelpOptionId,
} from '../components/HelpSuggestionModal';

const GROUNDING_STEPS = [
  {
    count: 5,
    title: '5 hal yang dilihat',
    description: 'Perhatikan warna, bentuk, atau cahaya di sekitarmu',
  },
  {
    count: 4,
    title: '4 hal yang dirasakan',
    description: 'Sentuhan pakaian, kursi, atau udara di kulitmu',
  },
  {
    count: 3,
    title: '3 hal yang didengar',
    description: 'Suara pelan dari jauh maupun dekat',
  },
  {
    count: 2,
    title: '2 hal yang dicium',
    description: 'Aroma ruangan, udara segar, atau minuman',
  },
  {
    count: 1,
    title: '1 hal yang dikecap',
    description: 'Rasa di mulut atau tegukan air putih',
  },
];

type BreathPhase = 'idle' | 'inhale' | 'exhale';

export function HelpMenuPage() {
  const userReduceMotion = useReduceMotionSetting();
  const reduceMotion = shouldReduceMotion(userReduceMotion);
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathTick, setBreathTick] = useState(0); // 0..9 loop (0-3 inhale 4s, 4-9 exhale 6s)
  const [checkedGrounding, setCheckedGrounding] = useState<number[]>([]);
  const [activeHelpOption, setActiveHelpOption] = useState<HelpOptionId | null>(null);
  const [confirmedNote, setConfirmedNote] = useState<string | null>(null);

  useEffect(() => {
    if (!breathingActive) {
      return;
    }
    const interval = window.setInterval(() => {
      setBreathTick((prev) => (prev + 1) % 10);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [breathingActive]);

  function handleToggleBreathing(): void {
    setBreathingActive((prev) => {
      if (prev) {
        setBreathTick(0);
      }
      return !prev;
    });
  }

  const phase: BreathPhase = !breathingActive
    ? 'idle'
    : breathTick < 4
      ? 'inhale'
      : 'exhale';
  const remainingSec =
    phase === 'inhale' ? 4 - breathTick : phase === 'exhale' ? 10 - breathTick : 0;

  function toggleGroundingStep(stepCount: number): void {
    setCheckedGrounding((prev) =>
      prev.includes(stepCount) ? prev.filter((s) => s !== stepCount) : [...prev, stepCount],
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-[32px]">
          Bantuan
        </h1>
        <p className="mt-1 text-base text-[var(--text-2)]">
          Ambil jeda sejenak. Kamu bisa mencoba panduan di bawah ini kapan pun kamu mau.
        </p>
      </header>

      {confirmedNote ? (
        <AlertBanner tone="info">{confirmedNote}</AlertBanner>
      ) : null}

      {/* 1. Napas pelan 4-6 */}
      <Card tone="white" className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
                  Napas pelan 4-6
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-2)]">
                  Latihan napas untuk menenangkan tubuh
                </p>
              </div>
              <span className="text-[var(--accent-deep)] md:hidden" aria-hidden="true">
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M3 8h9.5a2 2 0 1 0-2-2M3 11.5h12.5a2 2 0 1 1-2 2" strokeLinecap="round" />
                </svg>
              </span>
            </div>
            <p className="text-sm font-medium text-[var(--accent-deep)]">
              Tarik napas perlahan 4 detik, hembuskan perlahan 6 detik
            </p>
            <div className="mt-2 hidden md:block">
              <Button onClick={handleToggleBreathing}>
                {breathingActive ? 'Hentikan panduan' : 'Mulai panduan'}
              </Button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 rounded-2xl bg-[var(--surface-soft)] p-6 md:bg-transparent md:p-2">
            <div
              className={[
                'flex h-36 w-36 items-center justify-center rounded-full bg-[var(--accent-tint)]',
                reduceMotion ? '' : 'transition-transform duration-1000',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                transform: reduceMotion
                  ? 'scale(1)'
                  : phase === 'inhale'
                    ? 'scale(1.08)'
                    : phase === 'exhale'
                      ? 'scale(0.94)'
                      : 'scale(1)',
              }}
              aria-live="polite"
            >
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-[var(--accent)] px-2 text-center text-[var(--accent-text)] shadow-xs">
                {phase === 'idle' ? (
                  <span className="text-sm font-bold">Siap</span>
                ) : (
                  <>
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {phase === 'inhale' ? 'Tarik' : 'Hembuskan'}
                    </span>
                    <span className="mt-0.5 text-2xl font-bold tabular-nums">{remainingSec}</span>
                  </>
                )}
              </div>
            </div>

            <p className="text-center text-sm text-[var(--text-2)] md:hidden">
              Tarik napas perlahan 4 detik, hembuskan perlahan 6 detik
            </p>

            <Button
              onClick={handleToggleBreathing}
              className="w-full md:hidden"
            >
              {breathingActive ? 'Hentikan panduan' : 'Mulai panduan'}
            </Button>
          </div>
        </div>
      </Card>

      {/* 2. Grounding 5-4-3-2-1 */}
      <Card tone="white" className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">
              Grounding 5-4-3-2-1
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-2)]">
              Bantu fokusmu kembali ke saat ini
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {GROUNDING_STEPS.map((step, idx) => {
            const done = checkedGrounding.includes(step.count);
            return (
              <button
                key={step.count}
                type="button"
                aria-pressed={done}
                onClick={() => toggleGroundingStep(step.count)}
                className={[
                  'flex items-start gap-3.5 rounded-2xl px-4 py-3.5 text-left transition-colors cursor-pointer',
                  idx === 4 ? 'md:col-span-2' : '',
                  done
                    ? 'border border-[var(--accent)] bg-[var(--accent-tint)]'
                    : 'border border-transparent bg-[var(--surface-soft)] hover:bg-[var(--surface-tint)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                    done
                      ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                      : 'bg-white text-[var(--accent-deep)]',
                  ].join(' ')}
                >
                  {step.count}
                </span>
                <span>
                  <span className="block text-sm font-bold text-[var(--text-1)] sm:text-[15px]">
                    {step.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--text-2)] sm:text-sm">
                    {step.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* 3. Pilihan bantuan */}
      <Card tone="white" className="p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-1)] sm:text-xl">Pilihan bantuan</h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            Berbicara dengan seseorang adalah pilihan yang selalu terbuka kapan pun kamu
            membutuhkannya.
          </p>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(Object.keys(HELP_SUGGESTIONS) as HelpOptionId[]).map((key) => {
            const opt = HELP_SUGGESTIONS[key];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveHelpOption(opt.id)}
                className="flex min-h-[54px] items-center gap-3 rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-left transition-colors hover:bg-[var(--surface-tint)] cursor-pointer"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[var(--accent-deep)]">
                  {opt.icon}
                </span>
                <span className="text-sm font-semibold text-[var(--text-1)] sm:text-[15px]">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs sm:text-sm">
          <Link
            to="/bantuan/sekarang"
            className="font-semibold text-[var(--accent-deep)] underline-offset-4 hover:underline"
          >
            Buka panduan darurat & kontak 119/112
          </Link>
          <span className="text-[var(--text-2)]" aria-hidden="true">
            ·
          </span>
          <Link
            to="/bantuan/direktori"
            className="font-semibold text-[var(--accent-deep)] underline-offset-4 hover:underline"
          >
            Status direktori terverifikasi
          </Link>
        </div>
      </Card>

      <HelpSuggestionModal
        optionId={activeHelpOption}
        onClose={() => setActiveHelpOption(null)}
        onConfirm={(id) =>
          setConfirmedNote(
            `Langkah kecil tercatat: mempertimbangkan ${HELP_SUGGESTIONS[id].label.toLowerCase()} saat kamu siap.`,
          )
        }
      />
    </div>
  );
}
