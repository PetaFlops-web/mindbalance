import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { registerApiAuthHooks } from '../common/api/client';
import { isApiError } from '../common/api/errors';
import { queryKeys } from '../common/api/queryKeys';
import { applyReduceMotionClass, motionPrefStore } from '../common/lib/motionPrefStore';

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 1;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    applyReduceMotionClass(motionPrefStore.getSnapshot());
    registerApiAuthHooks({
      onUnauthorized: () => {
        queryClient.setQueryData(queryKeys.me, null);
      },
      onConsentRequired: () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.me });
      },
    });
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
