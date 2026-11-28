import { api } from './client';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface Voucher {
  id: string;
  appProjectId: string;
  code: string;
  name: string;
  description: string;
  type: 'PERCENT' | 'CASH';
  value: number;
  minSpend: number;
  maxQty: number;
  usedQty: number;
  active: boolean;
  applicableTo: 'ALL' | 'TICKET' | 'MERCHANDISE';
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VoucherRedemption {
  id: string;
  voucherId: string;
  memberId: string;
  referenceType: string;
  referenceId: string | null;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  redeemedAt: string;
  voucher?: Voucher;
  member?: {
    id: string;
    memberNo: string;
    displayName: string;
    userAccount?: { email: string };
  };
}

export interface CreateVoucherPayload {
  code: string;
  name: string;
  description?: string;
  type: 'PERCENT' | 'CASH';
  value: number;
  minSpend?: number;
  maxQty?: number;
  active: boolean;
  applicableTo?: 'ALL' | 'TICKET' | 'MERCHANDISE';
  startsAt?: string | null;
  expiresAt?: string | null;
}

export interface UpdateVoucherPayload {
  name?: string;
  description?: string;
  minSpend?: number;
  maxQty?: number;
  active?: boolean;
  applicableTo?: 'ALL' | 'TICKET' | 'MERCHANDISE';
  startsAt?: string | null;
  expiresAt?: string | null;
}

export interface ValidateVoucherPayload {
  code: string;
  orderAmount: number;
  applicableTo?: 'ALL' | 'TICKET' | 'MERCHANDISE';
}

export interface ValidateVoucherResponse {
  valid: boolean;
  message: string;
  voucherId: string;
  discountAmount: number;
  finalAmount: number;
}

export interface RedeemVoucherPayload {
  voucherId: string;
  referenceType?: string;
  referenceId?: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

// ── API calls ─────────────────────────────────────────────────────────────────

export const vouchersApi = {
  create: (payload: CreateVoucherPayload) =>
    api.post<{ data: Voucher }>('/api/member/voucher', payload).then((r) => r.data.data),

  list: (page = 1, size = 20) =>
    api
      .get<{ data: Voucher[]; total: number; page: number; size: number }>(
        `/api/member/voucher?page=${page}&size=${size}`
      )
      .then((r) => r.data),

  get: (id: string) =>
    api.get<{ data: Voucher }>(`/api/member/voucher/${id}`).then((r) => r.data.data),

  update: (id: string, payload: UpdateVoucherPayload) =>
    api.put<{ data: Voucher }>(`/api/member/voucher/${id}`, payload).then((r) => r.data.data),

  delete: (id: string) => api.delete(`/api/member/voucher/${id}`),

  validate: (payload: ValidateVoucherPayload) =>
    api
      .post<{ data: ValidateVoucherResponse }>('/api/member/voucher/validate', payload)
      .then((r) => r.data.data),

  redeem: (payload: RedeemVoucherPayload) =>
    api
      .post<{ data: VoucherRedemption }>('/api/member/voucher/redeem', payload)
      .then((r) => r.data.data),

  listRedemptions: (page = 1, size = 20, voucherId?: string) => {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (voucherId) params.set('voucherId', voucherId);
    return api
      .get<{ data: VoucherRedemption[]; total: number; page: number; size: number }>(
        `/api/member/voucher/redemptions?${params}`
      )
      .then((r) => r.data);
  },
};
