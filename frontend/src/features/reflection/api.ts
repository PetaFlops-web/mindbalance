import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type {
  DaySummaryData,
  ReflectionItem,
  UpsertReflectionRequest,
} from '../../common/api/types';

export function useDaySummaryQuery(date: string) {
  return useQuery({
    queryKey: queryKeys.daySummary(date),
    queryFn: async (): Promise<DaySummaryData> => {
      const res = await apiRequest<DaySummaryData>(
        `/day-summary?date=${encodeURIComponent(date)}`,
      );
      return res.data;
    },
  });
}

export function useUpsertReflectionMutation(date: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpsertReflectionRequest): Promise<ReflectionItem> => {
      const res = await apiRequest<ReflectionItem>(`/reflections/${encodeURIComponent(date)}`, {
        method: 'PUT',
        body: payload,
      });
      return res.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.daySummary(date) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
      ]);
    },
  });
}
