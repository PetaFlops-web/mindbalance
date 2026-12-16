import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../../common/ui';
import { useLatestCheckinQuery } from '../api';
import { TriggerStepPanel } from '../components/CheckinFlowModal';

export function TriggerPickerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: latest, isLoading } = useLatestCheckinQuery();

  const checkinId = searchParams.get('checkinId') ?? latest?.checkin?.id ?? null;
  const stressHigh =
    searchParams.get('stressHigh') === '1' || Boolean(latest?.checkin?.context.stressHigh);

  useEffect(() => {
    if (!isLoading && !checkinId) {
      navigate('/checkin', { replace: true });
    }
  }, [isLoading, checkinId, navigate]);

  if (!checkinId) {
    return (
      <Card tone="white" className="mx-auto max-w-xl text-center">
        <p className="text-base text-[var(--text-2)]">Memuat data check-in...</p>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <Card tone="white" className="p-6 sm:p-8">
        <TriggerStepPanel
          checkinId={checkinId}
          initialTriggers={latest?.checkin?.triggers ?? []}
          onBack={() => navigate('/checkin')}
          onFinish={() => navigate(stressHigh ? '/coping' : '/beranda', { replace: true })}
        />
      </Card>
    </div>
  );
}
