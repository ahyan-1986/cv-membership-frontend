import { api } from './client';
import type {
  MembershipStatus,
  MembershipRenewRequest,
  MembershipPayPalOrderRequest,
  MembershipPayPalCaptureRequest,
  MembershipRenewResult,
  MembershipPayPalOrderResult,
} from '@/types';

export const membershipApi = {
  getStatus: () =>
    api.get<{ data: MembershipStatus }>('/api/member/membership/status'),

  renew: (body: MembershipRenewRequest) =>
    api.post<{ data: MembershipRenewResult }>('/api/member/membership/renew', body),

  createPayPalOrder: (body: MembershipPayPalOrderRequest) =>
    api.post<{ data: MembershipPayPalOrderResult }>('/api/member/membership/paypal-order', body),

  capturePayPalOrder: (body: MembershipPayPalCaptureRequest) =>
    api.post<{ data: MembershipRenewResult }>('/api/member/membership/paypal-capture', body),
};
