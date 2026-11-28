import { api } from './client';
import type {
  AffiliatePlan,
  AffiliateTransaction,
  AffiliateEarningsSummary,
  CreateAffiliatePlanRequest,
  UpdateAffiliatePlanRequest,
  PageableResponse,
} from '@/types';

export const affiliateApi = {
  listPlans: () =>
    api.get<{ data: AffiliatePlan[] }>('/api/affiliate/plans'),

  createPlan: (body: CreateAffiliatePlanRequest) =>
    api.post<{ data: AffiliatePlan }>('/api/affiliate/plans', body),

  updatePlan: (id: string, body: UpdateAffiliatePlanRequest) =>
    api.put<{ data: AffiliatePlan }>(`/api/affiliate/plans/${id}`, body),

  deletePlan: (id: string) =>
    api.delete(`/api/affiliate/plans/${id}`),

  getEarnings: (page = 1, pageSize = 20) =>
    api.get<{ data: PageableResponse<AffiliateTransaction> }>('/api/affiliate/earnings', {
      params: { page, pageSize },
    }),

  getEarningsSummary: () =>
    api.get<{ data: AffiliateEarningsSummary[] }>('/api/affiliate/earnings/summary'),
};
