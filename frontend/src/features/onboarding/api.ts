import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { MeProfile } from '../../common/api/types';

export function useCompleteOnboardingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<MeProfile> => {
      const res = await apiRequest<MeProfile>('/me/onboarding/complete', {
        method: 'POST',
      });
      return res.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.me, profile);
    },
  });
}
