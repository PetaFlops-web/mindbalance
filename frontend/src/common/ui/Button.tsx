import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'deep' | 'secondary' | 'outline' | 'ghost' | 'soft';
export type ButtonSize = 'md' | 'sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)] shadow-xs border border-transparent',
  deep:
    'bg-[var(--accent-deep)] text-white hover:bg-[var(--accent-deep-hover)] shadow-xs border border-transparent',
  secondary:
    'bg-white text-[var(--text-1)] hover:bg-[var(--surface-soft)] border border-[var(--border-subtle)] shadow-xs',
  outline:
    'bg-white text-[var(--accent-deep)] hover:bg-[var(--accent-tint)] border border-[var(--accent-deep)]',
  ghost:
    'bg-transparent text-[var(--accent-deep)] hover:bg-[var(--surface-soft)] border border-transparent',
  soft:
    'bg-[var(--accent-tint)] text-[var(--accent-forest)] hover:bg-[#d5f0ec] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-[44px] px-5 py-2.5 text-base',
  sm: 'min-h-[44px] px-4 py-2 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors cursor-pointer',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {loading ? 'Memproses...' : children}
    </button>
  );
}
