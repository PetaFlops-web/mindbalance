export const queryKeys = {
  meta: ['meta'] as const,
  me: ['me'] as const,
  who5Catalog: ['assessments', 'who5'] as const,
  assessments: ['assessments', 'history'] as const,
  latestCheckin: ['checkins', 'latest'] as const,
  checkinsRange: (from: string, to: string) => ['checkins', 'range', from, to] as const,
  copingSuggestions: (recentKeys?: string[]) =>
    ['coping', 'suggestions', ...(recentKeys && recentKeys.length > 0 ? recentKeys : ['default'])] as const,
  copingStats: (days?: number) => ['coping', 'stats', days ?? 30] as const,
  daySummary: (date: string) => ['day-summary', date] as const,
  trends: (range: 'week' | 'month', end?: string) => ['trends', range, end ?? 'today'] as const,
  insights: ['insights'] as const,
  insightExplanation: (id: string) => ['insights', id, 'explanation'] as const,
  helpGuide: ['help', 'guide'] as const,
} as const;
