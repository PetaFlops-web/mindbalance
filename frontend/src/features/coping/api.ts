import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type {
  CopingStatsData,
  CopingSuggestionsData,
  CreateCopingRatingRequest,
  CreatedCopingRatingData,
  SafetyFlag,
} from '../../common/api/types';

export function useCopingSuggestionsQuery(recentKeys?: string[]) {
  const normalizedKeys =
    recentKeys && recentKeys.length > 0
      ? Array.from(new Set(recentKeys.map((k) => k.trim()).filter(Boolean)))
      : [];
  const qs =
    normalizedKeys.length > 0 ? `?recentKeys=${encodeURIComponent(normalizedKeys.join(','))}` : '';

  return useQuery({
    queryKey: queryKeys.copingSuggestions(normalizedKeys),
    queryFn: async (): Promise<CopingSuggestionsData> => {
      const res = await apiRequest<CopingSuggestionsData>(`/coping/suggestions${qs}`);
      return res.data;
    },
  });
}

export function useCreateCopingRatingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: CreateCopingRatingRequest,
    ): Promise<{ data: CreatedCopingRatingData; safety?: SafetyFlag }> => {
      return apiRequest<CreatedCopingRatingData>('/coping/ratings', {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['coping', 'stats'] }),
        queryClient.invalidateQueries({ queryKey: ['day-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['trends'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.insights }),
      ]);
    },
  });
}

export function useCopingStatsQuery(days = 30) {
  return useQuery({
    queryKey: queryKeys.copingStats(days),
    queryFn: async (): Promise<CopingStatsData> => {
      const res = await apiRequest<CopingStatsData>(
        `/coping/stats?days=${encodeURIComponent(String(days))}`,
      );
      return res.data;
    },
  });
}
