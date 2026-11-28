import { api } from './client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CustomerRegistrationRequest {
  phone: string;
  firstName: string;
  lastName?: string;
  gender?: string;
  email?: string;
  dateOfBirth?: string;
  securityPin: string;
}

import type { MemberTicketPool } from './spin';

export interface CustomerLookupResponse {
  id: string;
  memberId?: string;
  phone: string;
  firstName: string;
  lastName: string;
  gender?: string;
  email?: string;
  dateOfBirth?: string;
  memberNo: string;
  creditBalance: number;
  totalTopup: number;
  totalSpend: number;
  pendingSpins?: number;
  ticketPools?: MemberTicketPool[];
  activeVouchers?: number;
  totalVouchers?: number;
  createdAt: string;
}

export interface CreditTopUpRequest {
  phone: string;
  amount?: number;
  topUpTierId?: string;
  quantity?: number;
  refNo?: string;
  description?: string;
}

export interface CreditSpendRequest {
  phone: string;
  amount: number;
  securityPin: string;
  description?: string;
}

export interface CreditTransactionResult {
  transactionId: string;
  phone: string;
  newBalance: number;
  amount: number;
  type: 'topup' | 'spend';
  createdAt: string;
}

export interface DailyCreditTrend {
  date: string;
  label: string;
  topup: number;
  spend: number;
}

export interface CreditDashboardStats {
  totalCustomers: number;
  allTimeCustomers?: number;
  allTimeMembers?: number;
  todayNewCustomers?: number;
  todayNewMembers?: number;
  weekNewCustomers?: number;
  weekNewMembers?: number;
  monthNewCustomers?: number;
  monthNewMembers?: number;
  todayTopupCount: number;
  todayTopupAmount: number;
  todaySpendCount: number;
  todaySpendAmount: number;
  weekTopupCount?: number;
  weekTopupAmount?: number;
  weekSpendCount?: number;
  weekSpendAmount?: number;
  totalCreditsIssued: number;
  totalCreditsRedeemed: number;
  monthTopupAmount: number;
  monthSpendAmount: number;
  dailyTrend?: DailyCreditTrend[];
}

export interface CreditPromotion {
  id: string;
  appProjectId: string;
  name: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSpend: number;
  maxDiscount?: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
}

export interface SaveCreditPromotionRequest {
  id?: string;
  name: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSpend?: number;
  maxDiscount?: number;
  validFrom: string;
  validUntil: string;
  isActive?: boolean;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const creditApi = {
  /** Register a new customer by phone number. */
  registerCustomer: (body: CustomerRegistrationRequest) =>
    api.post<{ data: CustomerLookupResponse }>('/api/credit/register', body),

  /** Reset a customer's security PIN. */
  resetPin: (phone: string, securityPin: string) =>
    api.post('/api/credit/reset-pin', { phone, securityPin }),

  /** Terminate customer account and release phone number. */
  terminateCustomer: (phone: string) =>
    api.post('/api/credit/terminate', { phone }),

  /** Look up a customer by phone number. Returns balance + profile. */
  lookupCustomer: (phone: string) =>
    api.get<{ data: CustomerLookupResponse }>(`/api/credit/lookup/${encodeURIComponent(phone)}`),

  /** Search customers by partial phone or name (for autocomplete). */
  searchCustomers: (query: string) =>
    api.get<{ data: CustomerLookupResponse[] }>(`/api/credit/search?q=${encodeURIComponent(query)}`),

  /** Get credit balance for a phone number. */
  getBalance: (phone: string) =>
    api.get<{ data: { phone: string; balance: number } }>(`/api/credit/balance/${encodeURIComponent(phone)}`),

  /** Top-up credits for a customer. */
  topUp: (body: CreditTopUpRequest) =>
    api.post<{ data: CreditTransactionResult }>('/api/credit/topup', body),

  /** Spend/redeem credits (requires security PIN). */
  spend: (body: CreditSpendRequest) =>
    api.post<{ data: CreditTransactionResult }>('/api/credit/spend', body),

  /** Dashboard statistics (today, month, totals). */
  getDashboardStats: () =>
    api.get<{ data: CreditDashboardStats }>('/api/credit/dashboard-stats'),

  /** List all promotions for the active project. */
  listPromotions: () =>
    api.get<{ data: CreditPromotion[] }>('/api/credit/promotions'),

  /** Create or update a promotion. */
  savePromotion: (body: SaveCreditPromotionRequest) =>
    api.post<{ data: CreditPromotion }>('/api/credit/promotions', body),

  /** Delete a promotion by ID. */
  deletePromotion: (id: string) =>
    api.delete(`/api/credit/promotions/${id}`),

  /** Resend account balance notification via WhatsApp. */
  resendBalanceWhatsApp: (params: { phone?: string; memberId?: string }) =>
    api.post<{ message: string }>('/api/credit/resend-balance', params),
};
