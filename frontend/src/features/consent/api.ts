import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { ConsentRequest, MeProfile } from '../../common/api/types';

export function useSubmitConsentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: ConsentRequest): Promise<MeProfile> => {
      const res = await apiRequest<MeProfile>('/me/consent', {
        method: 'POST',
        body: payload,
      });
      return res.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.me, profile);
    },
  });
}
