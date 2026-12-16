import type { CopingSuggestionItem } from '../../../common/api/types';

export interface CopingQueueSidebarProps {
  suggestions: readonly CopingSuggestionItem[];
  activeIndex: number;
  completedKeys: readonly string[];
  onOpenCard: (index: number) => void;
}

export function CopingQueueSidebar({
  suggestions,
  activeIndex,
  completedKeys,
  onOpenCard,
}: CopingQueueSidebarProps) {
  return (
    <aside className="flex flex-col gap-3" aria-label="Urutan kartu saran coping">
      <h2 className="px-1 text-base font-bold text-[var(--text-1)]">Urutan saran coping</h2>
      {suggestions.map((item, idx) => {
        const isOpen = idx === activeIndex;
        const isDone = completedKeys.includes(item.key);
        return (
          <button
            key={item.key}
            type="button"
            aria-current={isOpen ? 'step' : undefined}
            onClick={() => onOpenCard(idx)}
            className={[
              'flex w-full min-h-[64px] items-center justify-between gap-3 rounded-[20px] border p-4 text-left transition-colors cursor-pointer',
              isOpen
                ? 'border-[var(--accent-deep)] bg-white shadow-sm'
                : 'border-[var(--border-subtle)] bg-white/80 hover:bg-white',
            ].join(' ')}
          >
            <div>
              <p className="text-xs font-semibold text-[var(--text-2)]">
                Kartu {idx + 1} · ± {Math.max(1, Math.round(item.durationSec / 60))} menit
              </p>
              <p className="mt-0.5 text-base font-bold text-[var(--text-1)]">{item.title}</p>
            </div>
            <span
              className={[
                'shrink-0 rounded-full px-3 py-1 text-xs font-semibold',
                isDone
                  ? 'bg-[var(--accent-tint)] text-[var(--accent-forest)]'
                  : isOpen
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface-soft)] text-[var(--text-2)]',
              ].join(' ')}
            >
              {isDone ? 'Selesai' : isOpen ? 'Dibuka' : 'Buka'}
            </span>
          </button>
        );
      })}
    </aside>
  );
}
