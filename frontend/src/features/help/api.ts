import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { HelpGuideData } from '../../common/api/types';

export function useHelpGuideQuery() {
  return useQuery({
    queryKey: queryKeys.helpGuide,
    queryFn: async (): Promise<HelpGuideData> => {
      const res = await apiRequest<HelpGuideData>('/help/guide', { skipUnauthorizedHook: true });
      return res.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}
