import { AlertBanner } from '../ui';

export interface WarmWelcomeProps {
  visible: boolean;
}

/**
 * Sapaan hangat ketika pengguna kembali setelah ada hari terlewat.
 * Sengaja tidak menghitung hari bolong atau menampilkan kata "gagal" (REQ-X-02).
 */
export function WarmWelcome({ visible }: WarmWelcomeProps) {
  if (!visible) return null;

  return (
    <AlertBanner tone="info" title="Senang melihatmu kembali">
      <p>
        Tidak apa-apa jika kemarin sempat terlewat. Mulai lagi dari kondisimu hari ini dengan satu check-in singkat.
      </p>
    </AlertBanner>
  );
}
