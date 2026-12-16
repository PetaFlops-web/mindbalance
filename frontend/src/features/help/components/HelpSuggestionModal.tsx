import type { ReactNode } from 'react';
import { Button, Dialog } from '../../../common/ui';

export type HelpOptionId =
  | 'psikolog'
  | 'konselor_kampus'
  | 'puskesmas_klinik'
  | 'orang_tepercaya';

interface HelpSuggestionContent {
  id: HelpOptionId;
  label: string;
  title: string;
  body: string;
  smallStep: string;
  icon: ReactNode;
}

export const HELP_SUGGESTIONS: Record<HelpOptionId, HelpSuggestionContent> = {
  psikolog: {
    id: 'psikolog',
    label: 'Psikolog',
    title: 'Pertimbangkan ngobrol dengan psikolog',
    body: 'Kalau beban pikiran terasa menumpuk dan sulit diurai sendiri, bercerita dengan psikolog bisa jadi ruang aman untuk didengarkan tanpa dihakimi.',
    smallStep:
      'Tidak harus langsung sesi panjang—kamu bisa mulai dengan mencari info jadwal konsultasi atau menyiapkan satu hal yang ingin diceritakan.',
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M10 3.5a5 5 0 0 0-5 5c0 1.8.9 3.3 2.3 4.2L7 16.5h6l-.3-3.8A5 5 0 0 0 15 8.5a5 5 0 0 0-5-5Z" strokeLinejoin="round" />
        <circle cx="10" cy="8.5" r="1.5" />
      </svg>
    ),
  },
  konselor_kampus: {
    id: 'konselor_kampus',
    label: 'Konselor kampus',
    title: 'Coba sapa konselor kampusmu',
    body: 'Layanan konseling kampus akrab dengan tekanan kuliah, tugas, dan kehidupan mahasiswa. Berbagi cerita bisa membantu meringankan bebanmu.',
    smallStep:
      'Kamu bisa mulai perlahan—sekadar menanyakan jadwal konseling atau mengirim pesan singkat terlebih dahulu sudah jadi langkah baik.',
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="m2.5 8 7.5-3.5L17.5 8 10 11.5 2.5 8Z" strokeLinejoin="round" />
        <path d="M5.5 9.8v4c0 1.2 2 2.2 4.5 2.2s4.5-1 4.5-2.2v-4" strokeLinecap="round" />
      </svg>
    ),
  },
  puskesmas_klinik: {
    id: 'puskesmas_klinik',
    label: 'Puskesmas atau klinik terdekat',
    title: 'Kunjungi puskesmas atau klinik terdekat',
    body: 'Jika tubuh ikut terasa lelah atau sulit beristirahat, memeriksakan kondisi ke layanan kesehatan terdekat bisa membantumu mendapat dukungan yang tepat.',
    smallStep:
      'Tidak perlu terburu-buru. Kamu bisa datang saat waktu luang hanya untuk berkonsultasi ringan mengenai kondisimu akhir-akhir ini.',
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="3.5" y="4" width="13" height="12" rx="2" />
        <path d="M10 7.2v5.6M7.2 10h5.6" strokeLinecap="round" />
      </svg>
    ),
  },
  orang_tepercaya: {
    id: 'orang_tepercaya',
    label: 'Orang tepercaya',
    title: 'Berbagi cerita dengan orang tepercaya',
    body: 'Kadang kita tidak butuh solusi instan—cukup didengarkan oleh teman, keluarga, atau pasangan yang kamu percaya agar tidak merasa sendirian.',
    smallStep:
      'Tidak perlu cerita semuanya sekaligus. Cukup bilang, "Lagi agak capek hari ini, boleh ditemani ngobrol sebentar?"',
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M10 15.8S4 11.8 4 7.5A3.3 3.3 0 0 1 10 5.4a3.3 3.3 0 0 1 6 2.1c0 4.3-6 8.3-6 8.3Z" strokeLinejoin="round" />
      </svg>
    ),
  },
};

export interface HelpSuggestionModalProps {
  optionId: HelpOptionId | null;
  onClose: () => void;
  onConfirm?: (optionId: HelpOptionId) => void;
}

export function HelpSuggestionModal({
  optionId,
  onClose,
  onConfirm,
}: HelpSuggestionModalProps) {
  if (!optionId) return null;
  const item = HELP_SUGGESTIONS[optionId];

  return (
    <Dialog
      open={Boolean(optionId)}
      onClose={onClose}
      title={item.title}
      hideHeader
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-tint)] text-[var(--accent-deep)]">
              {item.icon}
            </span>
            <span className="rounded-full bg-[var(--accent-tint)] px-3 py-1 text-xs font-semibold text-[var(--accent-forest)]">
              Saran Langkah Kecil
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-10 min-h-[44px] w-10 min-w-[44px] items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-semibold text-[var(--text-1)] hover:bg-[var(--accent-tint)] cursor-pointer"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div>
          <h3 className="text-xl font-bold leading-snug text-[var(--text-1)]">{item.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)] sm:text-[15px]">
            {item.body}
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
          <p className="text-xs font-bold text-[var(--accent-deep)] sm:text-sm">
            Langkah kecil yang bisa dicoba
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-2)]">{item.smallStep}</p>
        </div>

        <div className="mt-1 flex items-center justify-end gap-3">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Nanti saja
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onConfirm?.(item.id);
              onClose();
            }}
            className="flex-1 sm:flex-initial"
          >
            Siap, aku pertimbangkan
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
