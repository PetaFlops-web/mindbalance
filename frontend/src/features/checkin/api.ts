import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type {
  CheckinListData,
  CreateCheckinData,
  CreateCheckinRequest,
  LatestCheckinData,
  SafetyFlag,
  SetTriggersData,
  TriggerCategory,
} from '../../common/api/types';

export function useLatestCheckinQuery() {
  return useQuery({
    queryKey: queryKeys.latestCheckin,
    queryFn: async (): Promise<LatestCheckinData> => {
      const res = await apiRequest<LatestCheckinData>('/checkins/latest');
      return res.data;
    },
  });
}

export function useCheckinsRangeQuery(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.checkinsRange(from, to),
    enabled,
    queryFn: async (): Promise<CheckinListData> => {
      const res = await apiRequest<CheckinListData>(
        `/checkins?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      return res.data;
    },
  });
}

export function useCreateCheckinMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: CreateCheckinRequest,
    ): Promise<{ data: CreateCheckinData; safety?: SafetyFlag }> => {
      return apiRequest<CreateCheckinData>('/checkins', {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.latestCheckin }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
        queryClient.invalidateQueries({ queryKey: ['coping'] }),
        queryClient.invalidateQueries({ queryKey: ['trends'] }),
        queryClient.invalidateQueries({ queryKey: ['day-summary'] }),
      ]);
    },
  });
}

export function useSetCheckinTriggersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      checkinId: string;
      categories: TriggerCategory[];
      otherContext?: string;
    }): Promise<SetTriggersData> => {
      const res = await apiRequest<SetTriggersData>(`/checkins/${params.checkinId}/triggers`, {
        method: 'PUT',
        body: {
          categories: params.categories,
          ...(params.otherContext ? { otherContext: params.otherContext } : {}),
        },
      });
      return res.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.latestCheckin }),
        queryClient.invalidateQueries({ queryKey: ['coping'] }),
        queryClient.invalidateQueries({ queryKey: ['trends'] }),
      ]);
    },
  });
}
