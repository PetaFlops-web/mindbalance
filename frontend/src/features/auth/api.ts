import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { ApiError } from '../../common/api/errors';
import { queryKeys } from '../../common/api/queryKeys';
import type {
  AuthUser,
  LoginRequest,
  MeProfile,
  MetaData,
  RegisterRequest,
} from '../../common/api/types';

export async function fetchMeta(): Promise<MetaData> {
  const res = await apiRequest<MetaData>('/meta', { skipUnauthorizedHook: true });
  return res.data;
}

export async function fetchMeOrNull(): Promise<MeProfile | null> {
  try {
    const res = await apiRequest<MeProfile>('/me', { skipUnauthorizedHook: true });
    return res.data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export function useMetaQuery() {
  return useQuery({
    queryKey: queryKeys.meta,
    queryFn: fetchMeta,
    staleTime: 10 * 60 * 1000,
  });
}

export function useMeQuery() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: fetchMeOrNull,
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RegisterRequest): Promise<{ user: AuthUser }> => {
      const res = await apiRequest<{ user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: payload,
        skipUnauthorizedHook: true,
      });
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: LoginRequest): Promise<{ user: AuthUser }> => {
      const res = await apiRequest<{ user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: payload,
        skipUnauthorizedHook: true,
      });
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<{ loggedOut: boolean }> => {
      const res = await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
        method: 'POST',
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.me, null);
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== 'meta' && q.queryKey[0] !== 'help',
      });
    },
  });
}
