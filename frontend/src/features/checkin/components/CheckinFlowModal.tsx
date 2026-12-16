import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage, isApiError } from '../../../common/api/errors';
import type { CreateCheckinData, TriggerCategory } from '../../../common/api/types';
import { AlertBanner, Button, Chip, Dialog } from '../../../common/ui';
import { useMetaQuery } from '../../auth/api';
import {
  useCreateCheckinMutation,
  useLatestCheckinQuery,
  useSetCheckinTriggersMutation,
} from '../api';
import {
  clearCheckinDraft,
  createFreshDraft,
  loadCheckinDraft,
  saveCheckinDraft,
  type CheckinDraft,
} from '../draftStorage';

function MoodFaceIcon({ value }: { value: number }): ReactNode {
  switch (value) {
    case 1:
      return (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 9.5l2 1-2 1M15.5 9.5l-2 1 2 1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 16c1-1.5 2.2-2 3.5-2s2.5.5 3.5 2" strokeLinecap="round" />
        </svg>
      );
    case 2:
      return (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9" cy="10" r="0.9" fill="currentColor" />
          <circle cx="15" cy="10" r="0.9" fill="currentColor" />
          <path d="M9 15.5c.9-1 1.9-1.5 3-1.5s2.1.5 3 1.5" strokeLinecap="round" />
        </svg>
      );
    case 3:
      return (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9" cy="10" r="0.9" fill="currentColor" />
          <circle cx="15" cy="10" r="0.9" fill="currentColor" />
          <line x1="9" y1="15" x2="15" y2="15" strokeLinecap="round" />
        </svg>
      );
    case 4:
      return (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9" cy="10" r="0.9" fill="currentColor" />
          <circle cx="15" cy="10" r="0.9" fill="currentColor" />
          <path d="M9 14.5c.9 1.1 1.9 1.6 3 1.6s2.1-.5 3-1.6" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M8 10.5c.4-.7 1-.9 1.6-.5M14.4 10c.6-.4 1.2-.2 1.6.5" strokeLinecap="round" />
          <path d="M8.5 14c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2" strokeLinecap="round" />
        </svg>
      );
  }
}

export const MOOD_OPTIONS_V2: { value: number; label: string }[] = [
  { value: 1, label: 'Sangat buruk' },
  { value: 2, label: 'Buruk' },
  { value: 3, label: 'Netral' },
  { value: 4, label: 'Baik' },
  { value: 5, label: 'Sangat baik' },
];

export interface CheckinStepPanelProps {
  onSuccess: (created: CreateCheckinData) => void;
  onClose?: () => void;
  headingId?: string;
}

export function CheckinStepPanel({ onSuccess, onClose, headingId }: CheckinStepPanelProps) {
  const { data: meta } = useMetaQuery();
  const { data: latest } = useLatestCheckinQuery();
  const createCheckin = useCreateCheckinMutation();

  const [draft, setDraft] = useState<CheckinDraft>(() => loadCheckinDraft());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);

  const maxPerDay = meta?.limits.maxCheckinsPerDay ?? latest?.maxPerDay ?? 1;
  const todayCount = latest?.todayCount ?? 0;
  const isAlreadyAtLimit = todayCount >= maxPerDay;

  useEffect(() => {
    saveCheckinDraft(draft);
  }, [draft]);

  const allTouched = draft.touchedMood && draft.touchedEnergy && draft.touchedStress;

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMsg(null);
    if (!allTouched) {
      setErrorMsg('Pilih suasana hati, tingkat energi, dan stres dulu sebelum lanjut.');
      return;
    }

    try {
      const res = await createCheckin.mutateAsync({
        clientId: draft.clientId,
        mood: draft.mood,
        energy: draft.energy,
        stress: draft.stress,
      });
      onSuccess(res.data);
    } catch (err) {
      if (isApiError(err) && (err.status === 409 || err.code === 'MAX_CHECKINS_PER_DAY')) {
        setLimitReached(true);
        return;
      }
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={headingId} className="text-xl font-bold text-[var(--text-1)] sm:text-2xl">
            Check-in Harian
          </h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">Cukup 30 detik ya.</p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-10 min-h-[44px] w-10 min-w-[44px] items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-semibold text-[var(--text-1)] hover:bg-[var(--accent-tint)] cursor-pointer"
          >
            <span aria-hidden="true">×</span>
          </button>
        ) : null}
      </div>

      {isAlreadyAtLimit || limitReached ? (
        <AlertBanner
          tone="warm"
          title={`Kamu sudah mencatat ${maxPerDay} check-in hari ini`}
          action={
            <Link
              to="/ringkasan-hari"
              className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--text-1)] shadow-xs hover:bg-[var(--surface-soft)]"
            >
              Lihat ringkasan
            </Link>
          }
        >
          Check-in harian hanya dilakukan satu kali per hari agar refleksi tetap ringan dan tidak
          membebani. Kamu tetap bisa membaca saran coping atau menulis refleksi akhir hari.
        </AlertBanner>
      ) : null}

      {errorMsg ? <AlertBanner tone="warm">{errorMsg}</AlertBanner> : null}

      {/* 1. Suasana hati */}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="text-sm font-bold text-[var(--text-1)]">Suasana hati</legend>
        <div className="grid grid-cols-5 gap-2">
          {MOOD_OPTIONS_V2.map((opt) => {
            const isSelected = draft.touchedMood && draft.mood === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${opt.label} (${opt.value}/5)`}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    mood: opt.value,
                    touchedMood: true,
                  }))
                }
                className={[
                  'flex min-h-[82px] flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2.5 text-center transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent)] font-bold text-[var(--accent-text)] shadow-xs'
                    : 'bg-[var(--surface-soft)] text-[var(--text-2)] hover:bg-[var(--accent-tint)]',
                ].join(' ')}
              >
                <MoodFaceIcon value={opt.value} />
                <span className="text-[11px] font-semibold leading-tight">{opt.value}</span>
                <span className="text-[11px] leading-tight">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 2. Energi */}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="text-sm font-bold text-[var(--text-1)]">Energi</legend>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((num) => {
            const isSelected = draft.touchedEnergy && draft.energy === num;
            return (
              <button
                key={num}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    energy: num,
                    touchedEnergy: true,
                  }))
                }
                className={[
                  'min-h-[44px] rounded-full text-sm font-semibold transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                    : 'border border-[#a8c2d1] bg-white text-[var(--text-1)] hover:bg-[var(--surface-soft)]',
                ].join(' ')}
              >
                {num}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 3. Stres */}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="text-sm font-bold text-[var(--text-1)]">Stres</legend>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
            const isSelected = draft.touchedStress && draft.stress === num;
            return (
              <button
                key={num}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    stress: num,
                    touchedStress: true,
                  }))
                }
                className={[
                  'min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                    : 'bg-[var(--surface-soft)] text-[var(--text-2)] hover:bg-[var(--accent-tint)]',
                ].join(' ')}
              >
                {num}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Button
        type="submit"
        loading={createCheckin.isPending}
        disabled={!allTouched || isAlreadyAtLimit || limitReached}
        className="w-full"
      >
        Lanjut
      </Button>
    </form>
  );
}

export interface TriggerStepPanelProps {
  checkinId: string;
  initialTriggers?: TriggerCategory[];
  initialOtherContext?: string | null;
  onBack?: () => void;
  onFinish: () => void;
}

export function TriggerStepPanel({
  checkinId,
  initialTriggers = [],
  initialOtherContext = '',
  onBack,
  onFinish,
}: TriggerStepPanelProps) {
  const { data: meta } = useMetaQuery();
  const setTriggers = useSetCheckinTriggersMutation();

  const [selected, setSelected] = useState<TriggerCategory[]>(initialTriggers);
  const [otherContext, setOtherContext] = useState(initialOtherContext ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const maxTriggers = meta?.limits.maxTriggersPerCheckin ?? 3;
  const maxOtherLen = meta?.limits.maxOtherTriggerContextLength ?? 100;

  function toggleCategory(key: TriggerCategory): void {
    setErrorMsg(null);
    setSelected((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key);
      }
      if (prev.length >= maxTriggers) return prev;
      return [...prev, key];
    });
  }

  async function handleSave(): Promise<void> {
    setErrorMsg(null);
    if (selected.length === 0) {
      setErrorMsg(`Pilih minimal 1 pemicu (maksimal ${maxTriggers}), atau klik Lewati.`);
      return;
    }

    try {
      const trimmedNote = otherContext.trim();
      await setTriggers.mutateAsync({
        checkinId,
        categories: selected,
        ...(trimmedNote ? { otherContext: trimmedNote } : {}),
      });
      clearCheckinDraft();
      onFinish();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  function handleSkip(): void {
    clearCheckinDraft();
    onFinish();
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header langkah 2 dari 2 */}
      <div className="flex items-center justify-between gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke langkah sebelumnya"
            className="inline-flex h-10 min-h-[44px] w-10 min-w-[44px] items-center justify-center rounded-full text-[var(--text-1)] hover:bg-[var(--surface-soft)] cursor-pointer"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M15 10H5m0 0 4-4m-4 4 4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <span className="w-10" />
        )}

        <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-2)]">
          <span>Langkah 2 dari 2</span>
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-1.5 w-4 rounded-full bg-[var(--accent)]" />
            <span className="h-1.5 w-4 rounded-full bg-[var(--accent)]" />
          </span>
        </div>

        <span className="w-10" />
      </div>

      <div>
        <h2 className="text-2xl font-bold leading-tight text-[var(--text-1)]">
          Apa yang paling membebani?
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-2)]">
          Pilih hingga {maxTriggers} hal yang paling terasa hari ini. Boleh dilewati jika tidak
          yakin.
        </p>
      </div>

      {errorMsg ? <AlertBanner tone="warm">{errorMsg}</AlertBanner> : null}

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-2)]">Pemicu stres</span>
          <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 text-xs font-semibold text-[var(--accent-deep)]">
            {selected.length}/{maxTriggers} dipilih
          </span>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {(meta?.triggers ?? []).map((trigger) => (
            <Chip
              key={trigger.code}
              selected={selected.includes(trigger.code)}
              onClick={() => toggleCategory(trigger.code)}
            >
              {trigger.label}
            </Chip>
          ))}
        </div>

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
          <label htmlFor="trigger-other-context" className="sr-only">
            Ceritakan singkat jika mau
          </label>
          <textarea
            id="trigger-other-context"
            maxLength={maxOtherLen}
            rows={3}
            value={otherContext}
            onChange={(e) => setOtherContext(e.target.value)}
            placeholder="Ceritakan singkat jika mau..."
            className="w-full resize-none rounded-2xl border border-[#b9d0dc] bg-white px-4 py-3 text-sm text-[var(--text-1)] placeholder:text-[var(--text-2)] focus:border-[var(--accent-deep)]"
          />
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[var(--text-2)]">
            <span className="inline-flex items-center gap-1.5">
              <svg className="h-4 w-4 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="4.5" y="8.5" width="11" height="8" rx="2" />
                <path d="M7 8.5V6.2a3 3 0 1 1 6 0v2.3" />
              </svg>
              <span>Hindari menulis nama lengkap atau data pribadi.</span>
            </span>
            <span className="shrink-0 tabular-nums">
              {otherContext.length}/{maxOtherLen}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Button loading={setTriggers.isPending} onClick={() => void handleSave()} className="w-full">
          Lanjut
        </Button>
        <Button variant="ghost" onClick={handleSkip} className="w-full">
          Lewati
        </Button>
      </div>
    </div>
  );
}

export interface CheckinFlowModalProps {
  open: boolean;
  onClose: () => void;
}

export function CheckinFlowModal({ open, onClose }: CheckinFlowModalProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [createdCheckin, setCreatedCheckin] = useState<CreateCheckinData | null>(null);

  function handleStep1Success(created: CreateCheckinData): void {
    setCreatedCheckin(created);
    setStep(2);
  }

  function handleClose(): void {
    setStep(1);
    setCreatedCheckin(null);
    onClose();
  }

  function handleComplete(): void {
    const stressHigh = Boolean(createdCheckin?.context.stressHigh);
    saveCheckinDraft(createFreshDraft());
    setStep(1);
    setCreatedCheckin(null);
    onClose();
    if (stressHigh) {
      navigate('/coping');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={step === 1 ? 'Check-in Harian' : 'Apa yang paling membebani?'}
      hideHeader
      maxWidthClass="max-w-lg"
    >
      {step === 1 || !createdCheckin ? (
        <CheckinStepPanel onSuccess={handleStep1Success} onClose={handleClose} />
      ) : (
        <TriggerStepPanel
          checkinId={createdCheckin.id}
          initialTriggers={createdCheckin.triggers}
          onBack={() => setStep(1)}
          onFinish={handleComplete}
        />
      )}
    </Dialog>
  );
}
