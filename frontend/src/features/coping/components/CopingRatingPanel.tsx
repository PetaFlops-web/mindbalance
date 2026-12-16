import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { CreatedCopingRatingData } from '../../../common/api/types';
import { AlertBanner, Button } from '../../../common/ui';

export const MOOD_AFTER_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: 'Sangat buruk' },
  { value: 2, label: 'Buruk' },
  { value: 3, label: 'Netral' },
  { value: 4, label: 'Baik' },
  { value: 5, label: 'Sangat baik' },
];

export const MAX_COPING_NOTE_LENGTH = 280;

export function CopingCheckinNeededPanel({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-soft)] p-5">
      <h3 className="text-lg font-bold text-[var(--text-1)]">
        Check-in dulu untuk menyimpan progresmu
      </h3>
      <p className="text-base leading-relaxed text-[var(--text-2)]">
        Kamu tetap bisa membaca dan mencoba panduan di atas kapan saja. Untuk mencatat status
        selesai dan membandingkan suasana hatimu, lakukan check-in singkat terlebih dahulu.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          to="/checkin"
          className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
        >
          Check-in sekarang
        </Link>
        <Button variant="secondary" onClick={onBack}>
          Kembali ke langkah
        </Button>
      </div>
    </div>
  );
}

export interface CopingRatingFormProps {
  selectedMoodAfter: number | null;
  noteInput: string;
  ratingError: string | null;
  isPending: boolean;
  onSelectMood: (value: number) => void;
  onChangeNote: (value: string) => void;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function CopingRatingForm({
  selectedMoodAfter,
  noteInput,
  ratingError,
  isPending,
  onSelectMood,
  onChangeNote,
  onBack,
  onSubmit,
}: CopingRatingFormProps) {
  const trimmedNoteLength = noteInput.trim().length;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <p className="text-base font-semibold text-[var(--text-1)]">
          Bagaimana suasana hatimu setelah mencoba langkah ini?
        </p>
        <div
          role="group"
          aria-label="Mood sesudah coping"
          className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5"
        >
          {MOOD_AFTER_OPTIONS.map((opt) => {
            const isSelected = selectedMoodAfter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectMood(opt.value)}
                className={[
                  'flex min-h-[52px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-colors cursor-pointer',
                  isSelected
                    ? 'border-[var(--accent-deep)] bg-[var(--accent-tint)] text-[var(--text-1)] shadow-2xs'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--accent-tint)]/55',
                ].join(' ')}
              >
                <span className="text-base font-bold">{opt.value}</span>
                <span className="text-xs font-medium">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="coping-rating-note" className="text-sm font-semibold text-[var(--text-1)]">
            Catatan singkat (opsional)
          </label>
          <span
            className={[
              'text-xs font-medium',
              trimmedNoteLength > MAX_COPING_NOTE_LENGTH
                ? 'font-semibold text-[var(--text-1)]'
                : 'text-[var(--text-2)]',
            ].join(' ')}
          >
            {trimmedNoteLength}/{MAX_COPING_NOTE_LENGTH}
          </span>
        </div>
        <textarea
          id="coping-rating-note"
          rows={3}
          value={noteInput}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder="Apa yang paling terasa membantu atau masih mengganjal setelah mencobanya?"
          className="mt-2 w-full rounded-2xl border border-[var(--border-subtle)] bg-white px-4 py-3 text-base text-[var(--text-1)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--accent-deep)] focus:outline-none"
        />
      </div>

      {ratingError ? (
        <AlertBanner tone="warm">
          <p>{ratingError}</p>
        </AlertBanner>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <Button variant="secondary" type="button" disabled={isPending} onClick={onBack}>
          Kembali ke langkah
        </Button>
        <Button type="submit" disabled={selectedMoodAfter === null || isPending}>
          {isPending ? 'Menyimpan...' : 'Simpan penilaian'}
        </Button>
      </div>
    </form>
  );
}

export interface CopingFeedbackPanelProps {
  ratingResult: CreatedCopingRatingData;
  isLast: boolean;
  onRequestAnother: () => void;
  onAdvance: () => void;
}

export function CopingFeedbackPanel({
  ratingResult,
  isLast,
  onRequestAnother,
  onAdvance,
}: CopingFeedbackPanelProps) {
  return (
    <div aria-live="polite" className="flex flex-col gap-4">
      <div className="rounded-2xl bg-[var(--accent-tint)] p-5">
        <p className="text-sm font-semibold text-[var(--accent-forest)]">Penilaian tersimpan</p>
        <p className="mt-1 text-base font-medium leading-relaxed text-[var(--text-1)]">
          {ratingResult.improved
            ? `Mood-mu naik dari ${ratingResult.moodBefore} ke ${ratingResult.moodAfter} — senang teknik ini membantu.`
            : `Tidak apa-apa kalau cara ini belum terasa cocok (mood ${ratingResult.moodBefore} → ${ratingResult.moodAfter}). Kamu bisa mencoba langkah lain yang lebih sesuai.`}
        </p>
      </div>

      {ratingResult.considerProfessionalHelp ? (
        <AlertBanner tone="warm">
          <div className="flex flex-col gap-2">
            <p>
              Beberapa langkah terakhir belum banyak meringankan perasaanmu. Kalau beban terasa
              berat, kamu bisa pertimbangkan bantuan profesional atau buka panduan dukungan sekarang.
            </p>
            <div>
              <Link
                to="/bantuan/sekarang"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--text-1)]/20 bg-white px-4 py-2 text-sm font-semibold text-[var(--text-1)] hover:bg-[var(--surface-soft)]"
              >
                Buka bantuan sekarang
              </Link>
            </div>
          </div>
        </AlertBanner>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        {ratingResult.suggestAnother ? (
          <Button variant="secondary" onClick={onRequestAnother}>
            Coba saran lain
          </Button>
        ) : (
          <span />
        )}
        <Button onClick={onAdvance}>
          {isLast ? 'Lihat ringkasan selesai' : 'Lanjut ke saran berikutnya'}
        </Button>
      </div>
    </div>
  );
}
