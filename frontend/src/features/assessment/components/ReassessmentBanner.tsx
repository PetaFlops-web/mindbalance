import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, Button } from '../../../common/ui';
import { useMeQuery } from '../../auth/api';
import { useSkipFollowupPromptMutation } from '../api';

const SNOOZE_KEY = 'mb_reassessment_snoozed';

export function ReassessmentBanner() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const skipPrompt = useSkipFollowupPromptMutation();
  const [snoozed, setSnoozed] = useState<boolean>(
    () => typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SNOOZE_KEY) === '1',
  );

  if (!me?.reassessment.due || snoozed) {
    return null;
  }

  function handleLater(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SNOOZE_KEY, '1');
    }
    setSnoozed(true);
  }

  async function handleSkip(): Promise<void> {
    await skipPrompt.mutateAsync();
  }

  return (
    <AlertBanner
      tone="info"
      title="Sudah waktunya mengukur ulang kondisi dirimu"
      action={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => navigate('/pengukuran-ulang')}>
            Isi sekarang
          </Button>
          <Button size="sm" variant="secondary" onClick={handleLater}>
            Nanti
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={skipPrompt.isPending}
            onClick={() => void handleSkip()}
          >
            Lewati
          </Button>
        </div>
      }
    >
      <p>
        Kamu bisa mengisi ulang 5 pertanyaan WHO-5 untuk melihat perubahan kondisimu dibanding awal
        pemakaian.
      </p>
    </AlertBanner>
  );
}
