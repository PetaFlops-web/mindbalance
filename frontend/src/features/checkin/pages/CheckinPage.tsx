import { useNavigate } from 'react-router-dom';
import { Card } from '../../../common/ui';
import { CheckinStepPanel } from '../components/CheckinFlowModal';

export function CheckinPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card tone="white" className="p-6 sm:p-8">
        <CheckinStepPanel
          onSuccess={(created) =>
            navigate(
              `/checkin/pemicu?checkinId=${encodeURIComponent(created.id)}${
                created.context.stressHigh ? '&stressHigh=1' : ''
              }`,
            )
          }
        />
      </Card>
    </div>
  );
}
