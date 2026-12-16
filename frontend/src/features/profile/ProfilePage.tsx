import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { downloadExportJson } from '../../common/api/client';
import { getFriendlyErrorMessage } from '../../common/api/errors';
import { formatDateId } from '../../common/lib/date';
import { motionPrefStore, useReduceMotionSetting } from '../../common/lib/motionPrefStore';
import { AlertBanner, Button, Card } from '../../common/ui';
import { useLogoutMutation, useMeQuery } from '../auth/api';
import { useDeleteAccountMutation, useUpdateSettingsMutation } from './api';
import { ProfileDialogs } from './components/ProfileDialogs';

const REMINDER_STORAGE_KEY = 'mb_daily_reminder';

function readStoredReminder(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function ProfilePage() {
  const navigate = useNavigate();
  const { data: me } = useMeQuery();
  const updateSettings = useUpdateSettingsMutation();
  const deleteAccount = useDeleteAccountMutation();
  const logout = useLogoutMutation();

  const [dailyReminder, setDailyReminder] = useState<boolean>(() => readStoredReminder());
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reduceMotion = useReduceMotionSetting();

  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [displayModalOpen, setDisplayModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!me) return null;

  const avatarInitial = (me.email?.[0] ?? 'M').toUpperCase();
  const displayName = me.email ? me.email.split('@')[0] ?? 'Mahasiswa' : 'Mahasiswa';

  function handleToggleReminder(): void {
    const next = !dailyReminder;
    setDailyReminder(next);
    try {
      window.localStorage.setItem(REMINDER_STORAGE_KEY, next ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    setStatusMsg(
      next
        ? 'Pengingat check-in harian diaktifkan pada perangkat ini.'
        : 'Pengingat check-in harian dimatikan pada perangkat ini.',
    );
  }

  async function handleToggleAiReflection(): Promise<void> {
    if (!me) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const next = !me.aiReflectionConsent;
      await updateSettings.mutateAsync({ aiReflectionConsent: next });
      setStatusMsg(
        next
          ? 'Izin pemrosesan catatan refleksi oleh AI diaktifkan.'
          : 'Izin pemrosesan catatan refleksi oleh AI dimatikan.',
      );
      setConsentModalOpen(false);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  }

  async function handleExport(): Promise<void> {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { filename, blob } = await downloadExportJson();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatusMsg(`Data berhasil diunduh sebagai ${filename}.`);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  async function handleLogout(): Promise<void> {
    await logout.mutateAsync();
    navigate('/masuk', { replace: true });
  }

  async function handleConfirmDelete(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setDeleteError(null);

    if (confirmWord.trim() !== 'HAPUS') {
      setDeleteError('Ketik kata HAPUS dengan huruf besar untuk melanjutkan.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Masukkan kata sandimu untuk konfirmasi.');
      return;
    }

    try {
      await deleteAccount.mutateAsync({ password: deletePassword });
      setDeleteModalOpen(false);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(getFriendlyErrorMessage(err, 'Kata sandi tidak sesuai.'));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 sm:gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-[32px]">
          Profil
        </h1>
        <p className="mt-1 text-base text-[var(--text-2)]">Pengaturan dan ruang tenangmu</p>
      </header>

      {/* Kartu Ringkasan Akun */}
      <Card tone="white" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xl font-bold text-[var(--accent-text)]"
          >
            {avatarInitial}
          </span>
          <div>
            <p className="text-lg font-bold capitalize text-[var(--text-1)]">{displayName}</p>
            <p className="text-sm text-[var(--text-2)]">Ruang tenangmu · {me.email}</p>
            <p className="mt-0.5 text-xs text-[var(--text-2)]">
              Zona {me.timezone} · Kebijakan {me.policyVersion ?? me.activePolicyVersion}
              {me.lastActiveLocalDate
                ? ` · Terakhir aktif ${formatDateId(me.lastActiveLocalDate)}`
                : ''}
            </p>
          </div>
        </div>
      </Card>

      {statusMsg ? (
        <AlertBanner tone="info">
          <p>{statusMsg}</p>
        </AlertBanner>
      ) : null}

      {errorMsg ? (
        <AlertBanner tone="warm">
          <p>{errorMsg}</p>
        </AlertBanner>
      ) : null}

      {/* Grup Pengaturan */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-bold text-[var(--text-1)]">Pengaturan</h2>
        <Card tone="white" className="divide-y divide-[var(--border-subtle)] p-0 overflow-hidden">
          <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M10 3.5a4.5 4.5 0 0 0-4.5 4.5c0 2.5-.9 4-1.5 5h12c-.6-1-1.5-2.5-1.5-5A4.5 4.5 0 0 0 10 3.5Z" strokeLinejoin="round" />
                <path d="M8.5 15.5a1.5 1.5 0 0 0 3 0" strokeLinecap="round" />
              </svg>
              <span className="text-[15px] font-medium text-[var(--text-1)]">
                Pengingat check-in harian
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={dailyReminder}
              aria-label="Pengingat check-in harian"
              onClick={handleToggleReminder}
              className={[
                'relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer',
                dailyReminder ? 'bg-[var(--accent)]' : 'bg-[#cbd5e1]',
              ].join(' ')}
            >
              <span
                className={[
                  'inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform',
                  dailyReminder ? 'translate-x-6' : 'translate-x-0',
                ].join(' ')}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDisplayModalOpen(true)}
            className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[var(--surface-soft)] cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="10" cy="10" r="3.5" />
                <path d="M10 2.5v2m0 11v2m7.5-7.5h-2m-11 0h-2m12.8-5.3-1.4 1.4M6.1 13.9l-1.4 1.4m10.6 0-1.4-1.4M6.1 6.1 4.7 4.7" strokeLinecap="round" />
              </svg>
              <span className="text-[15px] font-medium text-[var(--text-1)]">Tampilan</span>
            </span>
            <span className="flex items-center gap-1.5 text-sm text-[var(--text-2)]">
              <span>{reduceMotion ? 'Terang · Kurangi gerak' : 'Terang'}</span>
              <span aria-hidden="true">›</span>
            </span>
          </button>

          <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="10" cy="10" r="7" />
                <path d="M3.2 10h13.6M10 3a11 11 0 0 1 0 14M10 3a11 11 0 0 0 0 14" />
              </svg>
              <span className="text-[15px] font-medium text-[var(--text-1)]">Bahasa</span>
            </div>
            <span className="text-sm text-[var(--text-2)]">Indonesia</span>
          </div>
        </Card>
      </section>

      {/* Grup Privasi & Data */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-bold text-[var(--text-1)]">Privasi & Data</h2>
        <Card tone="white" className="divide-y divide-[var(--border-subtle)] p-0 overflow-hidden">
          <Link
            to="/profil/dasar-bukti"
            className="flex min-h-[64px] items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--surface-soft)]"
          >
            <span className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M3.5 5.2A2.5 2.5 0 0 1 6 3h4v13.5H6a2.5 2.5 0 0 0-2.5 2.2V5.2Zm13 0A2.5 2.5 0 0 0 14 3h-4v13.5h4a2.5 2.5 0 0 1 2.5 2.2V5.2Z" strokeLinejoin="round" />
              </svg>
              <span>
                <span className="block text-[15px] font-medium text-[var(--text-1)]">
                  Dasar & Bukti
                </span>
                <span className="block text-xs text-[var(--text-2)]">
                  Sitasi WHO-5 dan landasan ilmiah
                </span>
              </span>
            </span>
            <span className="text-lg text-[var(--text-2)]" aria-hidden="true">
              ›
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setConsentModalOpen(true)}
            className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[var(--surface-soft)] cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M10 2.8 4 5.2v4.5c0 3.7 2.5 6.8 6 7.5 3.5-.7 6-3.8 6-7.5V5.2L10 2.8Z" strokeLinejoin="round" />
                <path d="m7.8 10 1.6 1.6 3-3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                <span className="block text-[15px] font-medium text-[var(--text-1)]">
                  Persetujuan privasi
                </span>
                <span className="block text-xs text-[var(--text-2)]">
                  Pemrosesan refleksi AI: {me.aiReflectionConsent ? 'Aktif' : 'Tidak aktif'}
                </span>
              </span>
            </span>
            <span className="text-lg text-[var(--text-2)]" aria-hidden="true">
              ›
            </span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[var(--surface-soft)] disabled:opacity-60 cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--accent-deep)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M10 3.5v8.5m0 0-3-3m3 3 3-3M4.5 14v1.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V14" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[15px] font-medium text-[var(--text-1)]">
                {exporting ? 'Menyiapkan ekspor JSON...' : 'Ekspor data catatan'}
              </span>
            </span>
            <span className="text-lg text-[var(--text-2)]" aria-hidden="true">
              ›
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[var(--surface-soft)] cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <svg className="h-5 w-5 shrink-0 text-[var(--text-2)]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M4.5 6h11m-9 0V4.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V6m-7 0 .6 9.5a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L13.5 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[15px] font-medium text-[var(--text-1)]">
                Hapus semua data
              </span>
            </span>
            <span className="text-lg text-[var(--text-2)]" aria-hidden="true">
              ›
            </span>
          </button>
        </Card>
      </section>

      <Button
        variant="outline"
        loading={logout.isPending}
        onClick={() => void handleLogout()}
        className="w-full"
      >
        Keluar
      </Button>

      <ProfileDialogs
        displayModalOpen={displayModalOpen}
        onCloseDisplay={() => setDisplayModalOpen(false)}
        reduceMotion={reduceMotion}
        onToggleReduceMotion={() => {
          const next = motionPrefStore.toggle();
          setStatusMsg(next ? 'Mode kurangi gerak diaktifkan.' : 'Mode kurangi gerak dimatikan.');
        }}
        consentModalOpen={consentModalOpen}
        onCloseConsent={() => setConsentModalOpen(false)}
        aiReflectionConsent={me.aiReflectionConsent}
        consentPending={updateSettings.isPending}
        onToggleConsent={() => void handleToggleAiReflection()}
        deleteModalOpen={deleteModalOpen}
        onCloseDelete={() => setDeleteModalOpen(false)}
        confirmWord={confirmWord}
        onChangeConfirmWord={setConfirmWord}
        deletePassword={deletePassword}
        onChangeDeletePassword={setDeletePassword}
        deleteError={deleteError}
        deletePending={deleteAccount.isPending}
        onConfirmDelete={(e) => void handleConfirmDelete(e)}
      />
    </div>
  );
}
