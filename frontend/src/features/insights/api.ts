import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { InsightExplanationData, InsightsDailyData } from '../../common/api/types';

export function useDailyInsightsQuery() {
  return useQuery({
    queryKey: queryKeys.insights,
    queryFn: async (): Promise<InsightsDailyData> => {
      const res = await apiRequest<InsightsDailyData>('/insights');
      return res.data;
    },
    retry: false,
  });
}

export function useInsightExplanationQuery(insightId: string | null) {
  return useQuery({
    queryKey: queryKeys.insightExplanation(insightId ?? ''),
    enabled: Boolean(insightId),
    queryFn: async (): Promise<InsightExplanationData> => {
      const res = await apiRequest<InsightExplanationData>(
        `/insights/${encodeURIComponent(insightId!)}/explanation`,
      );
      return res.data;
    },
  });
}
