import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { SAFETY_CONTENT } from '../../content/safety.id';
import { safetyStore } from '../lib/safetyStore';
import { Button, Dialog } from '../ui';

/**
 * Gerbang layar lembut dua tingkat:
 * - Tier 1 (gentle): pesan lembut non-blocking dengan tautan bantuan
 * - Tier 2 (crisis): layar lembut empatik selaras ui_ux_MindBalance.figcraft (id: 497)
 *   yang tetap memberi tombol kembali ke aplikasi tanpa memblokir pengguna.
 */
export function SafetyGate() {
  const navigate = useNavigate();
  const { active } = useSyncExternalStore(
    safetyStore.subscribe,
    safetyStore.getSnapshot,
    safetyStore.getSnapshot,
  );

  if (!active || !active.triggered) {
    return null;
  }

  const isCrisis = active.tier === 2 || active.screen === 'crisis';

  function handleOpenHelp(): void {
    safetyStore.dismiss();
    navigate('/bantuan/sekarang');
  }

  function handleDismiss(): void {
    safetyStore.dismiss();
  }

  if (!isCrisis) {
    return (
      <Dialog
        open
        title={SAFETY_CONTENT.tier1.title}
        onClose={handleDismiss}
        maxWidthClass="max-w-lg"
        zIndexClass="z-[60]"
      >
        <div className="flex flex-col gap-5">
          <p className="text-base leading-relaxed text-[var(--text-slate)]">
            {SAFETY_CONTENT.tier1.body}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={handleOpenHelp}>{SAFETY_CONTENT.tier1.primaryAction}</Button>
            <Button variant="outline" onClick={handleDismiss}>
              {SAFETY_CONTENT.tier1.secondaryAction}
            </Button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-shell)]/95 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-crisis-heading"
    >
      <div className="mb-card-white w-full max-w-xl rounded-[32px] p-6 text-center shadow-xl sm:p-10">
        <h2
          id="safety-crisis-heading"
          className="text-2xl font-normal text-[var(--text-1)] sm:text-3xl"
        >
          Kami <span className="font-extrabold">peduli</span> denganmu
        </h2>
        <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[var(--text-2)]">
          {SAFETY_CONTENT.tier2.body}
        </p>

        <div className="mt-6 flex flex-col gap-3 text-left">
          <div className="mb-card-soft px-5 py-4">
            <p className="text-base font-bold text-[var(--text-1)]">
              {SAFETY_CONTENT.tier2.callNowTitle}
            </p>
            <p className="mt-1 text-base text-[var(--text-2)]">
              {SAFETY_CONTENT.tier2.callNowFallback}
            </p>
          </div>

          <div className="rounded-[var(--radius-subcard)] border border-[var(--border-subtle)] bg-white px-5 py-4">
            <p className="text-base font-bold text-[var(--text-1)]">
              {SAFETY_CONTENT.tier2.trustedPersonTitle}
            </p>
            <p className="mt-1 text-base text-[var(--text-2)]">
              {SAFETY_CONTENT.tier2.trustedPersonBody}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={handleOpenHelp}>{SAFETY_CONTENT.tier2.helpButtonLabel}</Button>
          <Button variant="outline" onClick={handleDismiss}>
            {SAFETY_CONTENT.tier2.dismissButtonLabel}
          </Button>
        </div>

        <p className="mt-5 text-sm text-[var(--text-2)]">{SAFETY_CONTENT.tier2.footerNote}</p>
      </div>
    </div>
  );
}
