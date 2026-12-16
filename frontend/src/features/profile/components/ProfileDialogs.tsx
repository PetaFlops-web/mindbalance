import type { FormEvent } from 'react';
import { AlertBanner, Button, Dialog, Input } from '../../../common/ui';

export interface ProfileDialogsProps {
  displayModalOpen: boolean;
  onCloseDisplay: () => void;
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;

  consentModalOpen: boolean;
  onCloseConsent: () => void;
  aiReflectionConsent: boolean;
  consentPending: boolean;
  onToggleConsent: () => void;

  deleteModalOpen: boolean;
  onCloseDelete: () => void;
  confirmWord: string;
  onChangeConfirmWord: (value: string) => void;
  deletePassword: string;
  onChangeDeletePassword: (value: string) => void;
  deleteError: string | null;
  deletePending: boolean;
  onConfirmDelete: (e: FormEvent<HTMLFormElement>) => void;
}

export function ProfileDialogs({
  displayModalOpen,
  onCloseDisplay,
  reduceMotion,
  onToggleReduceMotion,
  consentModalOpen,
  onCloseConsent,
  aiReflectionConsent,
  consentPending,
  onToggleConsent,
  deleteModalOpen,
  onCloseDelete,
  confirmWord,
  onChangeConfirmWord,
  deletePassword,
  onChangeDeletePassword,
  deleteError,
  deletePending,
  onConfirmDelete,
}: ProfileDialogsProps) {
  return (
    <>
      <Dialog
        open={displayModalOpen}
        title="Pengaturan tampilan"
        onClose={onCloseDisplay}
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--text-2)]">
            MindBalance memakai tema tenang terang yang dirancang untuk kenyamanan membaca. Kamu
            juga bisa mengurangi gerak animasi di perangkat ini.
          </p>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-soft)] p-4">
            <div>
              <p className="text-sm font-bold text-[var(--text-1)]">Kurangi gerak</p>
              <p className="text-xs text-[var(--text-2)]">
                Status saat ini: {reduceMotion ? 'Aktif' : 'Otomatis'}
              </p>
            </div>
            <Button
              size="sm"
              variant={reduceMotion ? 'primary' : 'outline'}
              aria-pressed={reduceMotion}
              onClick={onToggleReduceMotion}
            >
              {reduceMotion ? 'Matikan' : 'Aktifkan'}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={consentModalOpen}
        title="Persetujuan privasi & layanan AI"
        onClose={onCloseConsent}
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-[var(--text-2)]">
            Secara bawaan, catatan refleksi harianmu tidak dikirim ke layanan AI. Mengaktifkan
            izin hanya mengizinkan perangkaian ringkasan pola yang lebih relevan tanpa identitas
            pribadi.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-soft)] p-4">
            <div>
              <p className="text-sm font-bold text-[var(--text-1)]">
                Pemrosesan refleksi oleh AI
              </p>
              <p className="text-xs text-[var(--text-2)]">
                Status: {aiReflectionConsent ? 'Aktif' : 'Tidak aktif'}
              </p>
            </div>
            <Button
              size="sm"
              variant={aiReflectionConsent ? 'outline' : 'primary'}
              loading={consentPending}
              onClick={onToggleConsent}
            >
              {aiReflectionConsent ? 'Matikan izin' : 'Aktifkan izin'}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={deleteModalOpen}
        title="Hapus semua data & akun secara permanen"
        onClose={onCloseDelete}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={onConfirmDelete} className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-[var(--text-2)]">
            Tindakan ini akan menghapus akun, seluruh check-in, refleksi, hasil WHO-5, dan insightmu
            secara permanen tanpa bisa dibatalkan.
          </p>

          {deleteError ? (
            <AlertBanner tone="warm">
              <p>{deleteError}</p>
            </AlertBanner>
          ) : null}

          <Input
            label='Ketik "HAPUS" untuk mengonfirmasi'
            value={confirmWord}
            onChange={(e) => onChangeConfirmWord(e.target.value)}
            placeholder="HAPUS"
            required
          />

          <Input
            label="Kata sandi akun"
            type="password"
            value={deletePassword}
            onChange={(e) => onChangeDeletePassword(e.target.value)}
            placeholder="Masukkan kata sandimu"
            required
          />

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={onCloseDelete}>
              Batal
            </Button>
            <Button type="submit" loading={deletePending}>
              Ya, hapus permanen
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
