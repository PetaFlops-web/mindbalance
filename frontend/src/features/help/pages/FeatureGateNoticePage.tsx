import { Link } from 'react-router-dom';
import { Card } from '../../../common/ui';

export interface FeatureGateNoticePageProps {
  title: string;
  badge: string;
  description: string;
  backTo?: string;
  backLabel?: string;
}

export function FeatureGateNoticePage({
  title,
  badge,
  description,
  backTo = '/beranda',
  backLabel = 'Kembali ke Beranda',
}: FeatureGateNoticePageProps) {
  return (
    <Card tone="white" className="w-full p-6 sm:p-9">
      <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
        {badge}
      </span>
      <h1 className="mt-3 text-2xl font-bold text-[var(--text-1)]">{title}</h1>
      <p className="mt-2 text-base leading-relaxed text-[var(--text-2)]">{description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to={backTo}
          className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-5 py-2 text-base font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)]"
        >
          {backLabel}
        </Link>
        <Link
          to="/bantuan/sekarang"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--accent-border)] bg-white px-5 py-2 text-base font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)]"
        >
          Buka panduan bantuan sekarang
        </Link>
      </div>
    </Card>
  );
}
