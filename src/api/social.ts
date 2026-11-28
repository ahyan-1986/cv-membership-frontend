import { api } from './client';

export interface MemberSocialLink {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  memberNo: string;
  channel: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialLinkClickSummary {
  channel: string;
  totalClicks: number;
}

export const socialLinkApi = {
  /** Upsert one social link for the calling member. */
  saveLink: (body: { channel: string; url: string }) =>
    api.post<{ data: MemberSocialLink }>('/api/member/social-link/save', body),

  /** Get all stored social links for the calling member. */
  getMyLinks: () =>
    api.get<{ data: MemberSocialLink[] }>('/api/member/social-link/my'),

  /** Get per-channel click counts for the calling member. */
  myClickSummary: () =>
    api.get<{ data: SocialLinkClickSummary[] }>('/api/member/social-link/click-summary'),
};
