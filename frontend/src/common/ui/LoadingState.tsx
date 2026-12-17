import { MoodDroplet } from './MoodDroplet';

export interface LoadingStateProps {
  message: string;
  hint?: string;
  fullPage?: boolean;
  className?: string;
}

export function LoadingState({
  message,
  hint,
  fullPage = false,
  className = '',
}: LoadingStateProps) {
  const card = (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex w-full flex-col items-center justify-center border border-[var(--border-subtle)]/80 bg-white text-center',
        fullPage
          ? 'max-w-md rounded-[28px] px-7 py-9 shadow-[0_14px_40px_rgba(11,31,46,0.08)] sm:px-9 sm:py-10'
          : 'rounded-[20px] px-6 py-8 shadow-[var(--shadow-card)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        aria-hidden="true"
        className={[
          'relative flex items-center justify-center',
          fullPage ? 'h-22 w-22' : 'h-16 w-16',
        ].join(' ')}
      >
        <span className="mb-animate-ripple absolute inset-1 rounded-full border-2 border-[#4fd1c5]/55 bg-[#e6f7f5]/60" />
        <span className="mb-animate-ripple-delay absolute inset-1 rounded-full border border-[#4fd1c5]/40" />
        <span
          className={[
            'relative inline-flex items-center justify-center rounded-full bg-[#e6f7f5]',
            fullPage ? 'h-15 w-15' : 'h-12 w-12',
          ].join(' ')}
        >
          <MoodDroplet
            mood="tenang"
            className={['mb-animate-float', fullPage ? 'h-9 w-7' : 'h-7 w-6'].join(' ')}
          />
        </span>
      </div>

      <p
        className={[
          'mt-4 font-bold tracking-tight text-[var(--text-1)]',
          fullPage ? 'text-lg sm:text-xl' : 'text-base',
        ].join(' ')}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {message}
      </p>

      {hint ? (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--text-2)]">{hint}</p>
      ) : null}

      <div aria-hidden="true" className="mt-5 flex w-full max-w-[220px] flex-col items-center gap-2">
        <span className="mb-animate-shimmer h-2 w-full rounded-full bg-[#e3f1f5]" />
        <span className="mb-animate-shimmer h-2 w-2/3 rounded-full bg-[#edf6f9]" />
      </div>
    </div>
  );

  if (!fullPage) {
    return card;
  }

  return (
    <div className="flex min-h-[65vh] w-full flex-1 items-center justify-center px-4 py-10">
      {card}
    </div>
  );
}
