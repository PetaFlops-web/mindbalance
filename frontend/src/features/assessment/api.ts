import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../common/api/client';
import { queryKeys } from '../../common/api/queryKeys';
import type {
  AssessmentItem,
  AssessmentsHistoryData,
  CreateAssessmentRequest,
  Who5CatalogData,
} from '../../common/api/types';

export function useWho5CatalogQuery() {
  return useQuery({
    queryKey: queryKeys.who5Catalog,
    queryFn: async (): Promise<Who5CatalogData> => {
      const res = await apiRequest<Who5CatalogData>('/assessments/who5');
      return res.data;
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useAssessmentsHistoryQuery() {
  return useQuery({
    queryKey: queryKeys.assessments,
    queryFn: async (): Promise<AssessmentsHistoryData> => {
      const res = await apiRequest<AssessmentsHistoryData>('/assessments');
      return res.data;
    },
  });
}

export function useSubmitAssessmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAssessmentRequest): Promise<AssessmentItem> => {
      const res = await apiRequest<AssessmentItem>('/assessments', {
        method: 'POST',
        body: payload,
      });
      return res.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
        queryClient.invalidateQueries({ queryKey: queryKeys.assessments }),
      ]);
    },
  });
}

export function useSkipFollowupPromptMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      await apiRequest('/assessments/followup-prompt', {
        method: 'POST',
        body: { action: 'skip' },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}
