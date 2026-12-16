import type { HTMLAttributes, ReactNode } from 'react';

export type CardTone = 'glass' | 'white' | 'soft';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  children: ReactNode;
}

const TONE_CLASS: Record<CardTone, string> = {
  glass: 'mb-card',
  white: 'mb-card-white',
  soft: 'mb-card-soft',
};

export function Card({ tone = 'glass', className = '', children, ...rest }: CardProps) {
  return (
    <div className={[TONE_CLASS[tone], 'p-5 sm:p-6', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}
