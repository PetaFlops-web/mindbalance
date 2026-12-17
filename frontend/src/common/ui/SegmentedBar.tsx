export interface SegmentedBarProps {
  max: 5 | 10;
  value: number | null;
  fillColor?: string;
  emptyColor?: string;
  className?: string;
}

export function SegmentedBar({
  max,
  value,
  fillColor = '#4fd1c5',
  emptyColor = '#d5e1ea',
  className = '',
}: SegmentedBarProps) {
  const clamped = value === null ? 0 : Math.min(max, Math.max(0, Math.round(value)));

  return (
    <div
      aria-hidden="true"
      className={['grid gap-1.5', max === 10 ? 'grid-cols-10' : 'grid-cols-5', className]
        .filter(Boolean)
        .join(' ')}
    >
      {Array.from({ length: max }, (_, idx) => (
        <span
          key={idx}
          className="h-2 rounded-full transition-colors"
          style={{
            backgroundColor: idx < clamped ? fillColor : emptyColor,
          }}
        />
      ))}
    </div>
  );
}
