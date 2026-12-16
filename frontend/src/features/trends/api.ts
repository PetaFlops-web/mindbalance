import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { TrendRange, TrendsData } from '../../common/api/types';

export function useTrendsQuery(range: TrendRange, end?: string) {
  const params = new URLSearchParams({ range });
  if (end) params.set('end', end);

  return useQuery({
    queryKey: queryKeys.trends(range, end),
    queryFn: async (): Promise<TrendsData> => {
      const res = await apiRequest<TrendsData>(`/trends?${params.toString()}`);
      return res.data;
    },
  });
}
