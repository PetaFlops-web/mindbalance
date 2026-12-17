import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { getFriendlyErrorMessage, isApiError } from '../../../common/api/errors';
import type { CreatedCopingRatingData } from '../../../common/api/types';
import { DEFAULT_TIMEZONE, todayLocalDate } from '../../../common/lib/date';
import { safetyStore } from '../../../common/lib/safetyStore';
import { AlertBanner, Button, Card } from '../../../common/ui';
import { useMeQuery } from '../../auth/api';
import {
  useCopingStatsQuery,
  useCopingSuggestionsQuery,
  useCreateCopingRatingMutation,
} from '../api';
import { CopingQueueSidebar } from '../components/CopingQueueSidebar';
import { CopingStatsCard } from '../components/CopingStatsCard';
import {
  CopingCheckinNeededPanel,
  CopingFeedbackPanel,
  CopingRatingForm,
  MAX_COPING_NOTE_LENGTH,
} from '../components/CopingRatingPanel';
import {
  loadCheckedCopingSteps,
  saveCheckedCopingSteps,
  type CheckedStepsMap,
} from '../stepStorage';

type CardPhase = 'steps' | 'rating' | 'checkin_needed' | 'feedback';

const copingRatingFormSchema = z.object({
  moodAfter: z
    .number()
    .int()
    .min(1, 'Pilih skala suasana hatimu sesudah mencoba saran ini.')
    .max(5),
  note: z
    .string()
    .trim()
    .max(MAX_COPING_NOTE_LENGTH, `Catatan singkat maksimal ${MAX_COPING_NOTE_LENGTH} karakter.`),
});

export function CopingPage() {
  const [searchParams] = useSearchParams();
  const requestedKey = searchParams.get('key');

  const { data: me } = useMeQuery();
  const activeTimezone = me?.timezone ?? DEFAULT_TIMEZONE;
  const activeLocalDate = todayLocalDate(activeTimezone);

  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const { data, isLoading, isError, refetch } = useCopingSuggestionsQuery(recentKeys);
  const copingStats = useCopingStatsQuery(30);
  const createRating = useCreateCopingRatingMutation();

  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const [sessionCompletedKeys, setSessionCompletedKeys] = useState<string[]>([]);
  const [stepsState, setStepsState] = useState<{ date: string; map: CheckedStepsMap }>(() => ({
    date: activeLocalDate,
    map: loadCheckedCopingSteps(activeLocalDate),
  }));
  const [allFinished, setAllFinished] = useState(false);

  const [cardPhase, setCardPhase] = useState<CardPhase>('steps');
  const [selectedMoodAfter, setSelectedMoodAfter] = useState<number | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [ratingResult, setRatingResult] = useState<CreatedCopingRatingData | null>(null);

  const suggestions = useMemo(() => data?.suggestions ?? [], [data?.suggestions]);
  const completedKeys = useMemo(
    () => Array.from(new Set([...(data?.completedTodayKeys ?? []), ...sessionCompletedKeys])),
    [data?.completedTodayKeys, sessionCompletedKeys],
  );

  const checkedStepsByKey = useMemo(
    () =>
      stepsState.date === activeLocalDate
        ? stepsState.map
        : loadCheckedCopingSteps(activeLocalDate),
    [stepsState, activeLocalDate],
  );

  const requestedIndex = useMemo(() => {
    if (!requestedKey || suggestions.length === 0) return null;
    const found = suggestions.findIndex((item) => item.key === requestedKey);
    return found >= 0 ? found : null;
  }, [requestedKey, suggestions]);

  const activeIndex = manualIndex ?? requestedIndex ?? 0;

  if (isLoading) {
    return (
      <Card className="w-full text-center">
        <p className="text-base text-[var(--text-2)]">Menyiapkan saran coping untukmu...</p>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-base text-[var(--text-1)]">Belum berhasil memuat saran coping.</p>
        <Button onClick={() => void refetch()}>Coba lagi</Button>
      </Card>
    );
  }

  const currentItem = suggestions[activeIndex] ?? suggestions[0] ?? null;
  const isLast = activeIndex >= suggestions.length - 1;
  const currentCheckedSteps = currentItem ? checkedStepsByKey[currentItem.key] ?? [] : [];

  const visibleCompletedCount = suggestions.filter((item) =>
    completedKeys.includes(item.key),
  ).length;
  const totalCompletedToday = completedKeys.length;

  function resetRatingDraft(): void {
    setSelectedMoodAfter(null);
    setNoteInput('');
    setRatingError(null);
    setRatingResult(null);
  }

  function toggleStep(itemKey: string, stepIndex: number): void {
    setStepsState((prev) => {
      const baseMap =
        prev.date === activeLocalDate ? prev.map : loadCheckedCopingSteps(activeLocalDate);
      const existing = baseMap[itemKey] ?? [];
      const nextForItem = existing.includes(stepIndex)
        ? existing.filter((i) => i !== stepIndex)
        : [...existing, stepIndex];
      const nextMap = { ...baseMap, [itemKey]: nextForItem };
      saveCheckedCopingSteps(activeLocalDate, nextMap);
      return { date: activeLocalDate, map: nextMap };
    });
  }

  function handleStartCompletion(): void {
    if (!currentItem) return;
    resetRatingDraft();
    if (!data?.context.hasCheckin) {
      setCardPhase('checkin_needed');
      return;
    }
    setCardPhase('rating');
  }

  function handleAdvanceAfterFeedback(): void {
    resetRatingDraft();
    setCardPhase('steps');
    if (isLast) {
      setAllFinished(true);
      return;
    }
    setManualIndex(Math.min(suggestions.length - 1, activeIndex + 1));
  }

  function handleSkipToNext(): void {
    resetRatingDraft();
    setCardPhase('steps');
    if (isLast) {
      setAllFinished(true);
      return;
    }
    setManualIndex(Math.min(suggestions.length - 1, activeIndex + 1));
  }

  function handleOpenCard(index: number): void {
    resetRatingDraft();
    setCardPhase('steps');
    setAllFinished(false);
    setManualIndex(index);
  }

  function handleRestart(): void {
    resetRatingDraft();
    setCardPhase('steps');
    setStepsState({ date: activeLocalDate, map: {} });
    saveCheckedCopingSteps(activeLocalDate, {});
    setManualIndex(0);
    setAllFinished(false);
  }

  function handleRequestAnotherSuggestion(): void {
    if (!currentItem) return;
    resetRatingDraft();
    setCardPhase('steps');
    setAllFinished(false);
    setManualIndex(0);
    setRecentKeys((prev) => Array.from(new Set([...prev, currentItem.key])));
  }

  async function handleSubmitRating(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!currentItem) return;

    const parsed = copingRatingFormSchema.safeParse({
      moodAfter: selectedMoodAfter,
      note: noteInput,
    });
    if (!parsed.success) {
      setRatingError(parsed.error.issues[0]?.message ?? 'Periksa kembali isianmu.');
      return;
    }

    setRatingError(null);
    try {
      const result = await createRating.mutateAsync({
        suggestionKey: currentItem.key,
        moodAfter: parsed.data.moodAfter,
        ...(parsed.data.note ? { note: parsed.data.note } : {}),
        ...(data?.context.checkinId ? { checkinId: data.context.checkinId } : {}),
      });

      if (result.safety?.triggered) {
        safetyStore.open(result.safety);
      }

      setSessionCompletedKeys((prev) =>
        prev.includes(currentItem.key) ? prev : [...prev, currentItem.key],
      );
      setRatingResult(result.data);
      setCardPhase('feedback');
    } catch (err) {
      if (isApiError(err) && err.code === 'CHECKIN_REQUIRED') {
        setCardPhase('checkin_needed');
        return;
      }
      setRatingError(getFriendlyErrorMessage(err));
    }
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <Card tone="white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-1)] sm:text-3xl">
              Saran Coping Singkat
            </h1>
            <p className="mt-1.5 text-base text-[var(--text-2)]">
              Jalani satu kartu dulu dengan tenang, lalu nilai bagaimana perasaanmu setelahnya.
            </p>
          </div>
          {suggestions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent-forest)]">
                {visibleCompletedCount}/{suggestions.length} selesai
              </span>
              {totalCompletedToday > visibleCompletedCount ? (
                <span className="rounded-full bg-[var(--surface-soft)] px-3.5 py-1.5 text-sm font-semibold text-[var(--text-slate)]">
                  {totalCompletedToday} selesai hari ini
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {data.context.stressHigh ? (
          <AlertBanner tone="info" className="mt-4">
            <p>
              Tingkat stresmu sedang tinggi ({data.context.stress}/10). Mulai dari kartu pertama di
              bawah ini selama beberapa menit sebelum melanjutkan aktivitas.
            </p>
          </AlertBanner>
        ) : null}
      </Card>

      {suggestions.length === 0 ? (
        <Card tone="white" className="text-center">
          <p className="text-base text-[var(--text-2)]">Belum ada saran coping yang tersedia.</p>
        </Card>
      ) : allFinished ? (
        <Card tone="white" className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
            Rangkaian langkah selesai
          </span>
          <h2 className="text-2xl font-bold text-[var(--text-1)]">
            Bagus, kamu sudah memberi ruang jeda untuk dirimu sendiri.
          </h2>
          <p className="text-base text-[var(--text-2)]">
            Kamu menyelesaikan {visibleCompletedCount} dari {suggestions.length} saran coping pada
            daftar ini
            {totalCompletedToday > visibleCompletedCount
              ? ` (total ${totalCompletedToday} selesai hari ini)`
              : ''}
            . Pilih kartu mana pun di bawah ini jika ingin mengulanginya, atau lanjutkan ke
            refleksi hari.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={handleRestart}>
              Ulangi dari kartu pertama
            </Button>
            <Link
              to="/refleksi"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
            >
              Lanjut ke refleksi
            </Link>
          </div>
        </Card>
      ) : currentItem ? (
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Card tone="white" className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
                    Kartu {activeIndex + 1} dari {suggestions.length}
                  </span>
                  {completedKeys.includes(currentItem.key) ? (
                    <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--accent-text)]">
                      Sudah selesai hari ini
                    </span>
                  ) : null}
                </div>
                <span className="rounded-full bg-[var(--surface-soft)] px-3.5 py-1 text-sm font-semibold text-[var(--text-slate)]">
                  ± {Math.max(1, Math.round(currentItem.durationSec / 60))} menit
                </span>
              </div>

              <h2 className="text-2xl font-bold text-[var(--text-1)]">{currentItem.title}</h2>

              {cardPhase === 'steps' ? (
                <>
                  <p className="text-sm text-[var(--text-2)]">
                    Centang tiap langkah sambil dijalani, lalu simpan penilaian mood sesudah
                    mencobanya.
                  </p>

                  <ol className="flex flex-col gap-2.5">
                    {currentItem.steps.map((step, stepIdx) => {
                      const isChecked = currentCheckedSteps.includes(stepIdx);
                      return (
                        <li key={step}>
                          <button
                            type="button"
                            aria-pressed={isChecked}
                            onClick={() => toggleStep(currentItem.key, stepIdx)}
                            className={[
                              'flex w-full min-h-[48px] items-start gap-3 rounded-2xl border p-4 text-left text-base transition-colors cursor-pointer',
                              isChecked
                                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-1)]'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--accent-tint)]/55',
                            ].join(' ')}
                          >
                            <span
                              aria-hidden="true"
                              className={[
                                'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                isChecked
                                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                                  : 'bg-white text-[var(--text-slate)] shadow-xs',
                              ].join(' ')}
                            >
                              {isChecked ? '✓' : stepIdx + 1}
                            </span>
                            <span className={isChecked ? 'line-through opacity-80' : undefined}>
                              {step}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : null}

              {cardPhase === 'checkin_needed' ? (
                <CopingCheckinNeededPanel onBack={() => setCardPhase('steps')} />
              ) : null}

              {cardPhase === 'rating' ? (
                <CopingRatingForm
                  selectedMoodAfter={selectedMoodAfter}
                  noteInput={noteInput}
                  ratingError={ratingError}
                  isPending={createRating.isPending}
                  onSelectMood={(value) => {
                    setSelectedMoodAfter(value);
                    setRatingError(null);
                  }}
                  onChangeNote={(value) => {
                    setNoteInput(value);
                    if (ratingError) setRatingError(null);
                  }}
                  onBack={() => {
                    setCardPhase('steps');
                    setRatingError(null);
                  }}
                  onSubmit={(e) => void handleSubmitRating(e)}
                />
              ) : null}

              {cardPhase === 'feedback' && ratingResult ? (
                <CopingFeedbackPanel
                  ratingResult={ratingResult}
                  isLast={isLast}
                  onRequestAnother={handleRequestAnotherSuggestion}
                  onAdvance={handleAdvanceAfterFeedback}
                />
              ) : null}
            </div>

            {cardPhase === 'steps' ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    disabled={activeIndex === 0}
                    onClick={() => {
                      resetRatingDraft();
                      setManualIndex(Math.max(0, activeIndex - 1));
                    }}
                  >
                    Sebelumnya
                  </Button>
                  <Button variant="ghost" onClick={handleSkipToNext}>
                    {isLast ? 'Selesai lihat semua' : 'Lewati kartu ini'}
                  </Button>
                </div>
                <Button onClick={handleStartCompletion}>Selesai, beri penilaian</Button>
              </div>
            ) : null}
          </Card>

          <div className="flex flex-col gap-4">
            <CopingQueueSidebar
              suggestions={suggestions}
              activeIndex={activeIndex}
              completedKeys={completedKeys}
              onOpenCard={handleOpenCard}
            />
            <CopingStatsCard
              compact
              stats={copingStats.data}
              isLoading={copingStats.isLoading}
              isError={copingStats.isError}
              onRetry={() => void copingStats.refetch()}
            />
          </div>
        </div>
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-2)]">
          Jika merasa butuh dukungan langsung, kamu selalu bisa membuka panduan darurat.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/refleksi"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-subtle)] bg-white px-5 py-2 text-base font-semibold text-[var(--text-slate)] hover:bg-[var(--accent-tint)]"
          >
            Tulis refleksi hari ini
          </Link>
          <Link
            to="/beranda"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </Card>
    </div>
  );
}
