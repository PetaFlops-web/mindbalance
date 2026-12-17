import type { HTMLAttributes, ReactNode } from 'react';

export type CardTone = 'glass' | 'white' | 'soft';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  noPadding?: boolean;
  children: ReactNode;
}

const TONE_CLASS: Record<CardTone, string> = {
  glass: 'mb-card',
  white: 'mb-card-white',
  soft: 'mb-card-soft',
};

export function Card({
  tone = 'glass',
  noPadding = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  const skipDefaultPadding = noPadding || /\bp-0\b/.test(className);
  return (
    <div
      className={[TONE_CLASS[tone], skipDefaultPadding ? '' : 'p-5 sm:p-6', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
