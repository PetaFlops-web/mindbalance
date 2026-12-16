import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  children: ReactNode;
}

export function Chip({ selected = false, className = '', children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={[
        'inline-flex min-h-[44px] items-center justify-center rounded-full px-4 py-2 text-sm transition-colors cursor-pointer',
        selected
          ? 'border border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-text)]'
          : 'border border-[var(--border-subtle)] bg-white font-medium text-[var(--text-2)] hover:bg-[var(--surface-soft)]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
