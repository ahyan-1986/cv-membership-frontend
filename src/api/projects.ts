import { api } from './client';
import type { AppProject, CreateAppProjectRequest, PublicProjectInfo } from '@/types';

export const projectsApi = {
  create: (body: CreateAppProjectRequest) =>
    api.post<{ data: AppProject }>('/api/system/app-project/create-app-project', body),

  listOwn: () =>
    api.get<{ data: AppProject[] }>('/api/system/app-project/list-own-app-projects'),

  updateSettings: (id: string, body: {
    allowPublicJoin?: boolean;
    // Branding
    name?: string;
    description?: string;
    logoUrl?: string;
    bannerUrl?: string;
    policyUrl?: string;
    // Contact & Location
    contactPhone?: string;
    contactEmail?: string;
    website?: string;
    address?: string;
    city?: string;
    state?: string;
    postcode?: string;
    // Legal & Social
    registrationNumber?: string;
    taxNumber?: string;
    facebookUrl?: string;
    instagramUrl?: string;
    timezone?: string;
    // Membership
    membershipEnabled?: boolean;
    membershipFeeMonthly?: number;
    membershipFeeYearly?: number;
    membershipCurrency?: string;
    membershipAllowMonthly?: boolean;
    membershipAllowYearly?: boolean;
    membershipAllowOnline?: boolean;
    membershipAllowWallet?: boolean;
    membershipAllowPoints?: boolean;
    membershipFeePointsMonthly?: number;
    membershipFeePointsYearly?: number;
    membershipWalletTypeId?: string;
    defaultCurrency?: string;
    defaultCountry?: string;
  }) =>
    api.patch<{ data: AppProject }>(`/api/system/app-project/${id}/settings`, body),

  uploadLogo: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ data: AppProject }>(`/api/system/app-project/${id}/logo`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  uploadBanner: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ data: AppProject }>(`/api/system/app-project/${id}/banner`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  uploadPolicy: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ data: AppProject }>(`/api/system/app-project/${id}/policy`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Public (no auth) — for the referral landing page
  getPublicInfo: (slug: string, refCode?: string) =>
    api.get<{ data: PublicProjectInfo }>(`/api/public/project/${slug}`, {
      params: refCode ? { ref: refCode } : undefined,
    }),

  publicJoin: (slug: string, body: { firstName: string; lastName: string; email: string; password: string; referralCode?: string }) =>
    api.post(`/api/public/project/${slug}/join`, body),
};
