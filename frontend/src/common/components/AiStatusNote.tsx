import { AlertBanner } from '../ui';

export interface AiStatusNoteProps {
  message?: string;
}

export function AiStatusNote({ message }: AiStatusNoteProps) {
  return (
    <AlertBanner tone="info" title="Insight AI sedang beristirahat sejenak">
      <p>
        {message ??
          'Ringkasan insight belum tersedia saat ini. Grafik tren dan seluruh catatanmu tetap dapat dilihat seperti biasa.'}
      </p>
    </AlertBanner>
  );
}
