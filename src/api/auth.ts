import { api } from './client';
import type { AuthTokens, LoginRequest, RegisterRequest, InvitationInfo, LoginResponse, Setup2FAResponse } from '@/types';

export const authApi = {
  login: (body: LoginRequest) =>
    api.post<{ data: AuthTokens }>('/api/auth/login', body),

  register: (body: RegisterRequest) =>
    api.post('/api/auth/register', body),

  verifyToken: () =>
    api.get('/api/auth/verify-token'),

  getCustomClaim: (claimKey: string) =>
    api.get(`/api/auth/get-custom-claim-from-token/${claimKey}`),

  getInvitation: (token: string) =>
    api.get<{ data: InvitationInfo }>(`/api/auth/invitation/${token}`),

  verifyEmail: (token: string) =>
    api.post('/api/auth/verify-email', { token }),

  resendVerification: () =>
    api.post('/api/auth/resend-verification'),

  // ── User Profile ──────────────────────────────────────────────────────
  getProfile: () =>
    api.get('/api/user/profile'),

  updateProfile: (body: {
    firstName: string;
    lastName: string;
    phone?: string;
    dateOfBirth?: string;
    gender?: string;
    identityNumber?: string;
    incomeTaxNo?: string;
    nationality?: string;
  }) =>
    api.patch('/api/user/profile', body),

  changePassword: (body: { oldPassword: string; newPassword: string }) =>
    api.patch('/api/user/change-password', body),

  uploadAvatar: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/api/user/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },

  updateUITheme: (uiTheme: string) =>
    api.patch('/api/user/preferences', { uiTheme }),

  facebookLogin: (accessToken: string) =>
    api.post<{ data: LoginResponse }>('/api/auth/facebook', { accessToken }),

  googleLogin: (idToken: string) =>
    api.post<{ data: LoginResponse }>('/api/auth/google', { idToken }),

  // ── Two-Factor Authentication ──────────────────────────────────────────
  setup2FA: () =>
    api.post<{ data: Setup2FAResponse }>('/api/auth/setup-2fa'),

  confirm2FA: (code: string) =>
    api.post<{ message: string }>('/api/auth/confirm-2fa', { code }),

  disable2FA: (password: string, code: string) =>
    api.post<{ message: string }>('/api/auth/disable-2fa', { password, code }),

  verify2FA: (twoFAToken: string, code: string) =>
    api.post<{ data: AuthTokens }>('/api/auth/verify-2fa', { twoFAToken, code }),

  forgotPassword: (email: string) =>
    api.post('/api/auth/forgot-password', { email }),
};
