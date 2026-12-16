import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'warm' | 'soft-alert';

export interface AlertBannerProps {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<AlertTone, string> = {
  info: 'bg-[var(--accent-tint)] border-[var(--accent-border)] text-[var(--text-1)]',
  warm: 'bg-[var(--warm-bg)] border-[var(--warm-border)] text-[var(--warm-text)]',
  'soft-alert':
    'bg-[var(--soft-alert-bg)] border-[var(--soft-alert-border)] text-[var(--soft-alert-text)]',
};

export function AlertBanner({
  tone = 'info',
  title,
  children,
  action,
  className = '',
}: AlertBannerProps) {
  return (
    <div
      role="status"
      className={[
        'flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between',
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex flex-col gap-1 text-base">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
