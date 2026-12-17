import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        className="h-[18px] w-[18px]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-5 0-9.27-3.11-11-7.5a11.05 11.05 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 7.5a11.05 11.05 0 0 1-1.67 2.68" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="2" y1="2" x2="22" y2="22" />
      </svg>
    );
  }

  return (
    <svg
      className="h-[18px] w-[18px]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-7.5 11-7.5S23 12 23 12s-4 7.5-11 7.5S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, type, className = '', ...rest }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';
  const effectiveType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-base font-semibold text-[var(--text-1)]">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type={effectiveType}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          aria-invalid={Boolean(error)}
          className={[
            'min-h-[46px] w-full rounded-2xl bg-white py-2.5 text-base text-[var(--text-1)]',
            isPassword ? 'pl-4 pr-12' : 'px-4',
            'border border-[var(--border-subtle)] placeholder:text-[var(--text-2)]',
            'focus:border-[var(--accent)]',
            error ? 'border-amber-600' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            aria-pressed={showPassword}
            className="group absolute inset-y-0 right-1 my-auto inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-2)] transition-colors hover:text-[var(--text-1)] cursor-pointer"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors group-hover:bg-[var(--surface-soft)]">
              <EyeIcon open={showPassword} />
            </span>
          </button>
        ) : null}
      </div>
      {hint && !error ? (
        <p id={hintId} className="text-sm text-[var(--text-2)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-[var(--warm-text)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  charCount?: number;
  maxLength?: number;
}

export function Textarea({
  label,
  hint,
  error,
  charCount,
  maxLength,
  id,
  className = '',
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-base font-semibold text-[var(--text-1)]">
          {label}
        </label>
        {typeof charCount === 'number' && typeof maxLength === 'number' ? (
          <span className="text-sm text-[var(--text-2)]">
            {charCount}/{maxLength}
          </span>
        ) : null}
      </div>
      <textarea
        id={inputId}
        maxLength={maxLength}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        aria-invalid={Boolean(error)}
        className={[
          'min-h-[96px] w-full rounded-2xl bg-white px-4 py-3 text-base text-[var(--text-1)]',
          'border border-[var(--border-subtle)] placeholder:text-[var(--text-2)]',
          'focus:border-[var(--accent)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
      {hint && !error ? (
        <p id={hintId} className="text-sm text-[var(--text-2)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-[var(--warm-text)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
