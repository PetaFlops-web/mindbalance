export interface BrandLogoProps {
  size?: 'sm' | 'md';
  className?: string;
}

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-[34px] w-[34px]';

  return (
    <img
      src="/mindbalance-logo.png"
      alt=""
      aria-hidden="true"
      className={['shrink-0 object-contain', dim, className].filter(Boolean).join(' ')}
    />
  );
}
