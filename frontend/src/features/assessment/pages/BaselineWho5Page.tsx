import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Card } from '../../../common/ui';
import { useMeQuery } from '../../auth/api';
import { useSubmitAssessmentMutation, useWho5CatalogQuery } from '../api';
import { Who5Form } from '../components/Who5Form';

export function BaselineWho5Page() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const { data: catalog, isLoading, isError, refetch } = useWho5CatalogQuery();
  const submitAssessment = useSubmitAssessmentMutation();

  if (me?.baselineDone) {
    return <Navigate to={me.onboardingDone ? '/beranda' : '/mulai/pengenalan'} replace />;
  }

  if (isLoading) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <p className="text-base text-[var(--text-2)]">Memuat pertanyaan WHO-5...</p>
      </Card>
    );
  }

  if (isError || !catalog) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <p className="text-base text-[var(--text-1)]">Belum berhasil memuat kuesioner awal.</p>
        <Button onClick={() => void refetch()}>Coba lagi</Button>
      </Card>
    );
  }

  return (
    <Who5Form
      title="Pengukuran Awal (WHO-5)"
      subtitle="Langkah singkat sebelum memulai agar kamu punya titik awal pembanding."
      catalog={catalog}
      isSubmitting={submitAssessment.isPending}
      submitLabel="Simpan titik awal"
      onSubmit={async (answers) => {
        await submitAssessment.mutateAsync({
          kind: 'baseline',
          instrumentVersion: catalog.instrumentVersion,
          answers,
        });
        navigate('/mulai/pengenalan', { replace: true });
      }}
    />
  );
}
