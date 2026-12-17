import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type { DeleteMeRequest, MeProfile, UpdateSettingsRequest } from '../../common/api/types';

export function useUpdateSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateSettingsRequest): Promise<MeProfile> => {
      const res = await apiRequest<MeProfile>('/me/settings', {
        method: 'PATCH',
        body: payload,
      });
      return res.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.me, profile);
    },
  });
}

export function useDeleteAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: DeleteMeRequest): Promise<void> => {
      await apiRequest<void>('/me', {
        method: 'DELETE',
        body: payload,
      });
    },
    onSuccess: () => {
      // Hapus cache data sensitif tanpa mengosongkan `me` dulu agar RequireOnboarded
      // tidak membalap ke /masuk sebelum redirect penuh ke /.
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== 'me',
      });
    },
  });
}
