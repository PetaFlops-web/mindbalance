import { useId } from 'react';

export interface SliderWithChipsProps {
  label: string;
  min: number;
  max: number;
  value: number;
  touched: boolean;
  minLabel: string;
  maxLabel: string;
  onChange: (nextValue: number) => void;
}

/**
 * Kontrol rentang angka selaras desain aplikasi (chip lingkaran bersih >= 44px)
 * dengan input range tersembunyi untuk aksesibilitas pembaca layar.
 */
export function SliderWithChips({
  label,
  min,
  max,
  value,
  touched,
  minLabel,
  maxLabel,
  onChange,
}: SliderWithChipsProps) {
  const sliderId = useId();
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <fieldset className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="text-base font-semibold text-[var(--text-1)]">{label}</legend>
        {touched ? (
          <span className="text-xs font-semibold text-[var(--accent-deep)]">
            {value}/{max}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5 xl:flex-nowrap" role="group" aria-label={label}>
        {options.map((num) => {
          const isSelected = touched && value === num;
          return (
            <button
              key={num}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(num)}
              className={[
                'min-h-[44px] min-w-[42px] rounded-full px-2 text-sm font-semibold transition-colors cursor-pointer',
                isSelected
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                  : 'border border-[var(--border-subtle)] bg-white text-[var(--text-slate)] hover:bg-[var(--surface-soft)]',
              ].join(' ')}
            >
              {num}
            </button>
          );
        })}
      </div>

      <label htmlFor={sliderId} className="sr-only">
        {label}
      </label>
      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sr-only"
      />

      <div className="flex justify-between text-xs font-medium text-[var(--text-2)]">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </fieldset>
  );
}
