import { api } from './client';
import type {
  AddMemberRequest,
  MemberRanking,
  PageableRequest,
  SaveMemberRankingRequest,
} from '@/types';

export const membersApi = {
  // ── Rankings ──
  saveRanking: (body: SaveMemberRankingRequest) =>
    api.post<{ data: MemberRanking }>('/api/member/member-ranking/save', body),

  updateDefaultRanking: (id: string) =>
    api.post('/api/member/member-ranking/update-default', { id }),

  getRankings: (appProjectId: string) =>
    api.get<{ data: MemberRanking[] }>(
      `/api/member/member-ranking/find-by-app-project-id/${appProjectId}`
    ),

  deleteRanking: (id: string) =>
    api.post('/api/member/member-ranking/delete', { id }),

  uploadRankingBgImage: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ data: MemberRanking }>(`/api/member/member-ranking/${id}/bg-image`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // ── Project Members ──
  addMember: (body: AddMemberRequest) =>
    api.post('/api/member/project-member/add-new-member', body),

  listMembers: (params?: { search?: string; page?: number; pageSize?: number }) =>
    api.get('/api/member/project-member/list', { params }),

  /** Returns the calling user's project-level member role and member UUID. */
  getMyRole: () =>
    api.get<{ data: { memberRole: string; projectMemberId: string } }>(
      '/api/member/project-member/my-role'
    ),

  /** Bulk-update ranking display order (drag-and-drop). */
  reorderRankings: (items: import('@/types').RankingOrderItem[]) =>
    api.post('/api/member/member-ranking/reorder', { items }),

  /** Update a project member's ranking and/or role. */
  updateMember: (body: import('@/types').UpdateMemberRequest) =>
    api.post('/api/member/project-member/update-member', body),

  /** Direct admin reset password for a staff/member (project_admin only). */
  adminResetPassword: (body: { projectMemberId?: string; userId?: string; newPassword: string }) =>
    api.post<{ message: string }>('/api/member/project-member/admin-reset-password', body),

  /** Generate an invitation link for a project (email is optional). */
  generateInvite: (email?: string) =>
    api.post<{ data: { token: string; email: string; expiresAt: string } }>(
      '/api/member/project-member/generate-invite',
      { email: email ?? '' }
    ),

  /** Smart invite: existing user → notification, new user → link. */
  smartInvite: (email: string) =>
    api.post<{ data: { type: 'link' | 'notification'; email: string; link: string; expiresAt?: string } }>(
      '/api/member/project-member/smart-invite',
      { email }
    ),

  /** Accept an invitation token as an already-logged-in user. */
  acceptInvite: (token: string) =>
    api.post('/api/member/project-member/accept-invite', { token }),

  /** Lookup a member by email or member number (e.g. COLN00000001). */
  lookupMember: (q: string) =>
    api.get<{ data: import('@/types').ProjectMember }>('/api/member/project-member/lookup', {
      params: { q },
    }),

  /** Get the current user's own full member record (name, email, member no). */
  getMyMember: () =>
    api.get<{ data: import('@/types').ProjectMember }>('/api/member/project-member/me'),

  /** Update the current user's own member profile fields. */
  updateMyMember: (body: import('@/types').UpdateMyMemberRequest) =>
    api.patch('/api/member/project-member/me', body),
};

export const pointsApi = {
  getBalance: (projectMemberId: string, appProjectId: string) =>
    api.get(`/api/member/points/balance/${projectMemberId}`, {
      params: { appProjectId },
    }),

  getHistory: (body: PageableRequest) =>
    api.post('/api/member/points/history', body),

  award: (body: { projectMemberId: string; points: number; actionType: string; description: string }) =>
    api.post('/api/member/points/award', body),

  saveRule: (body: { actionType: string; points: number; description: string; appProjectId: string }) =>
    api.post('/api/member/points/rule/save', body),

  deleteRule: (id: string) =>
    api.delete(`/api/member/points/rule/${id}`),

  listRules: (appProjectId: string) =>
    api.post('/api/member/points/rule/list-by-property', {
      dslCriteria: { appProjectId },
    }),
};

export const referralApi = {
  generate: (projectMemberId: string) =>
    api.post('/api/member/referral-code/generate', { projectMemberId }),

  validate: (code: string) =>
    api.post('/api/member/referral-code/validate', { code }),

  /** Get or auto-generate the caller's referral code (idempotent). */
  getMyCode: (projectMemberId: string, appProjectId: string) =>
    api.get('/api/member/referral-code/my-code', {
      params: { projectMemberId, appProjectId },
    }),

  processSignup: (body: { referralCode: string; newMemberId: string }) =>
    api.post('/api/member/referral-code/process-signup', body),

  /** Returns enriched tracking with referrer/new-member names resolved. */
  listTracking: (body: import('@/types').PageableRequest) =>
    api.post('/api/member/referral-tracking/by-property-and-pageable', body),

  /** Returns click summary for the calling member's own referral link. */
  myClickSummary: () =>
    api.get('/api/member/referral-click/my-summary'),
};
