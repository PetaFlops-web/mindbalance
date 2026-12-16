import { useNavigate } from 'react-router-dom';
import { Button, Card } from '../../../common/ui';
import { useSubmitAssessmentMutation, useWho5CatalogQuery } from '../api';
import { Who5Form } from '../components/Who5Form';

export function FollowupWho5Page() {
  const navigate = useNavigate();
  const { data: catalog, isLoading, isError, refetch } = useWho5CatalogQuery();
  const submitAssessment = useSubmitAssessmentMutation();

  if (isLoading) {
    return (
      <Card className="w-full text-center">
        <p className="text-base text-[var(--text-2)]">Memuat pertanyaan pengukuran ulang...</p>
      </Card>
    );
  }

  if (isError || !catalog) {
    return (
      <Card className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-base text-[var(--text-1)]">Belum berhasil memuat kuesioner.</p>
        <Button onClick={() => void refetch()}>Coba lagi</Button>
      </Card>
    );
  }

  return (
    <Who5Form
      title="Pengukuran Ulang (WHO-5)"
      subtitle="Bandingkan kondisimu sekarang dengan titik awal yang pernah kamu catat."
      catalog={catalog}
      isSubmitting={submitAssessment.isPending}
      submitLabel="Simpan pengukuran ulang"
      onSubmit={async (answers) => {
        await submitAssessment.mutateAsync({
          kind: 'followup',
          instrumentVersion: catalog.instrumentVersion,
          answers,
        });
        navigate('/perkembangan/pengukuran', { replace: true });
      }}
    />
  );
}
