import { AlertBanner } from '../ui';

export interface SampleDataBannerProps {
  isSample?: boolean;
}

export function SampleDataBanner({ isSample }: SampleDataBannerProps) {
  if (!isSample) return null;

  return (
    <AlertBanner tone="warm" title="Data contoh">
      <p>
        Akun ini memakai data contoh untuk simulasi dan demonstrasi, bukan catatan pengukuran pengguna nyata.
      </p>
    </AlertBanner>
  );
}
