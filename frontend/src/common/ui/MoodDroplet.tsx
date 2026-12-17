export type MoodDropletVariant = 'tenang' | 'baik' | 'biasa' | 'capek' | 'cemas';

const DROPLET_FILL: Record<MoodDropletVariant, string> = {
  tenang: '#4fd1c5',
  baik: '#8fe7df',
  biasa: '#c2eef0',
  capek: '#cddbe8',
  cemas: '#f2a7a0',
};

export interface MoodDropletProps {
  mood: MoodDropletVariant;
  className?: string;
}

export function MoodDroplet({ mood, className = '' }: MoodDropletProps) {
  const fill = DROPLET_FILL[mood];

  return (
    <svg
      viewBox="0 0 160 200"
      aria-hidden="true"
      className={['shrink-0 select-none', className].filter(Boolean).join(' ')}
    >
      <path
        d="M80 12C80 12 18 82 18 130C18 164.24 45.76 192 80 192C114.24 192 142 164.24 142 130C142 82 80 12 80 12Z"
        fill={fill}
      />

      {mood === 'tenang' && (
        <g
          fill="none"
          stroke="#0b1f2e"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M51 117C54 108 66 108 69 117" />
          <path d="M91 117C94 108 106 108 109 117" />
          <path d="M56 138C63 151 97 151 104 138" />
        </g>
      )}

      {mood === 'baik' && (
        <g stroke="#0b1f2e" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="60" cy="116" r="4.5" fill="#0b1f2e" />
          <circle cx="100" cy="116" r="4.5" fill="#0b1f2e" />
          <path d="M58 137C66 149 94 149 102 137" fill="none" strokeWidth="6" />
        </g>
      )}

      {mood === 'biasa' && (
        <g stroke="#0b1f2e" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="60" cy="116" r="4.5" fill="#0b1f2e" />
          <circle cx="100" cy="116" r="4.5" fill="#0b1f2e" />
          <path d="M64 140C72 144 88 144 96 140" fill="none" strokeWidth="6" />
        </g>
      )}

      {mood === 'capek' && (
        <g
          fill="none"
          stroke="#0b1f2e"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M51 115C55 122 65 122 69 115" />
          <path d="M91 115C95 122 105 122 109 115" />
          <path d="M65 142H95" />
        </g>
      )}

      {mood === 'cemas' && (
        <g stroke="#0b1f2e" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 104L66 99" fill="none" strokeWidth="5" />
          <path d="M110 104L94 99" fill="none" strokeWidth="5" />
          <circle cx="60" cy="117" r="4.5" fill="#0b1f2e" />
          <circle cx="100" cy="117" r="4.5" fill="#0b1f2e" />
          <path
            d="M60 143C65 137 71 137 75 142C79 147 84 147 88 142C92 137 97 137 101 143"
            fill="none"
            strokeWidth="5.5"
          />
        </g>
      )}
    </svg>
  );
}
