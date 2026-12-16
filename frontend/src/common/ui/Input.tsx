import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, className = '', ...rest }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-base font-semibold text-[var(--text-1)]">
        {label}
      </label>
      <input
        id={inputId}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        aria-invalid={Boolean(error)}
        className={[
          'min-h-[46px] w-full rounded-2xl bg-white px-4 py-2.5 text-base text-[var(--text-1)]',
          'border border-[var(--border-subtle)] placeholder:text-[var(--text-2)]',
          'focus:border-[var(--accent)]',
          error ? 'border-amber-600' : '',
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
