import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getFriendlyErrorMessage } from '../../../common/api/errors';
import { formatDateId, todayLocalDate } from '../../../common/lib/date';
import { AlertBanner, Button, Card, Textarea } from '../../../common/ui';
import { useDaySummaryQuery, useUpsertReflectionMutation } from '../api';

const reflectionSchema = z.object({
  hard: z.string().trim().max(280, 'Catatan maksimal 280 karakter.'),
  good: z.string().trim().max(280, 'Catatan maksimal 280 karakter.'),
});

export function ReflectionPage() {
  const navigate = useNavigate();
  const today = todayLocalDate();
  const { data: summary } = useDaySummaryQuery(today);
  const saveReflection = useUpsertReflectionMutation(today);

  const [hardDraft, setHardDraft] = useState<string | null>(null);
  const [goodDraft, setGoodDraft] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hard = hardDraft ?? summary?.reflection?.hard ?? '';
  const good = goodDraft ?? summary?.reflection?.good ?? '';

  function setHard(val: string): void {
    setHardDraft(val);
  }

  function setGood(val: string): void {
    setGoodDraft(val);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = reflectionSchema.safeParse({ hard, good });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Periksa panjang catatanmu.');
      return;
    }

    try {
      await saveReflection.mutateAsync({
        hard: parsed.data.hard.length > 0 ? parsed.data.hard : null,
        good: parsed.data.good.length > 0 ? parsed.data.good : null,
      });
      navigate('/ringkasan-hari', { replace: true });
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  return (
    <Card tone="white" className="w-full p-6 sm:p-9">
      <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
        Refleksi · {formatDateId(today)}
      </span>
      <h1 className="mt-3 text-2xl font-bold text-[var(--text-1)] sm:text-3xl">
        Refleksi Akhir Hari
      </h1>
      <p className="mt-1.5 text-base text-[var(--text-2)]">
        Cukup satu kalimat singkat. Keduanya opsional dan dienkripsi sebelum disimpan.
      </p>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-5">
        {errorMsg ? (
          <AlertBanner tone="warm">
            <p>{errorMsg}</p>
          </AlertBanner>
        ) : null}

        <Textarea
          label="Satu hal yang terasa berat hari ini"
          placeholder="Contoh: Kepala terasa penuh karena dua tenggat bersamaan."
          value={hard}
          onChange={(e) => setHard(e.target.value)}
          charCount={hard.length}
          maxLength={280}
        />

        <Textarea
          label="Satu hal yang berjalan baik hari ini"
          placeholder="Contoh: Tetap sempat istirahat sebentar dan minum air."
          value={good}
          onChange={(e) => setGood(e.target.value)}
          charCount={good.length}
          maxLength={280}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button variant="secondary" onClick={() => navigate('/ringkasan-hari')}>
            Lewati dulu
          </Button>
          <Button type="submit" loading={saveReflection.isPending}>
            Simpan refleksi
          </Button>
        </div>
      </form>
    </Card>
  );
}
