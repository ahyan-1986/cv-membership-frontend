import { api } from './client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SpinConfig {
  id: string;
  appProjectId: string;
  topUpPerSpin: number;
  isActive: boolean;
  // legacy fields
  isEnabled?: boolean;
  spinCostCredits?: number;
  maxSpinsPerDay?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SpinPrize {
  id: string;
  appProjectId: string;
  topUpTierId?: string;
  name: string;       // mapped from label on backend
  label: string;
  description?: string;
  prizeType: 'CREDIT' | 'VOUCHER' | 'PHYSICAL' | 'NONE' | 'credits' | 'voucher' | 'merchandise' | 'no_prize';
  prizeValue: number;   // mapped from creditAmount on backend
  creditAmount: number;
  probability: number;  // mapped from weight on backend
  weight: number;
  wheelSlices?: number; // number of slices on the wheel (default 1)
  color: string;
  icon: string;
  quantity?: number;
  usedQty?: number;
  isActive: boolean;
  sortOrder: number;
  isManualOnly?: boolean;
}

export interface TopUpTier {
  id?: string;
  appProjectId?: string;
  label: string;
  minTopUp: number;
  earnsSpin: boolean;
  cashBonus: number;
  maxSpinBonusPct?: number;  // e.g. 10 = 10%
  isActive: boolean;
  sortOrder?: number;
}

export interface MemberTicketPool {
  topUpTierId?: string;
  packageName: string;
  packagePrice: number;
  totalTickets: number;
}

export interface SpinResult {
  spinPrizeId?: string;
  prizeLabel: string;
  prizeName: string;
  prizeType: string;
  creditAmount: number;
  prizeValue: number;
  prizeColor: string;
  prizeIndex: number;
  spinsLeft: number;
  topUpTierId?: string;
  packageName?: string;
  poolTicketsLeft?: number;
  claimCode?: string;
  isItemPrize?: boolean;
}

export interface SpinHistoryItem {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  topUpTierId?: string;
  packageName?: string;
  memberName?: string;
  memberPhone?: string;
  prizeLabel: string;
  prizeType: string;
  creditAmount: number;
  claimCode?: string;
  isRedeemed?: boolean;
  redeemedAt?: string;
  redeemedBy?: string;
  remarks?: string;
  createdAt: string;
}

export interface ClaimItemRecord {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  spinPrizeId?: string;
  topUpTierId?: string;
  packageName?: string;
  prizeLabel: string;
  prizeType: string;
  creditAmount: number;
  topUpRefNo?: string;
  claimCode?: string;
  source?: 'SPIN' | 'MANUAL' | string;
  assignedBy?: string;
  minSpend?: number;
  validFrom?: string;
  expiresAt?: string;
  isRedeemed: boolean;
  redeemedAt?: string;
  redeemedBy?: string;
  remarks?: string;
  createdAt: string;
  memberName?: string;
  memberPhone?: string;
}

export interface AssignVoucherRequest {
  memberPhone?: string;
  projectMemberId?: string;
  title: string;
  voucherType: 'VOUCHER' | 'PHYSICAL' | 'CREDIT' | string;
  value?: number;
  quantity: number;
  remarks?: string;
  expiresAt?: string;
  sendWhatsApp?: boolean;
}

export interface CustomerVoucherSummary {
  projectMemberId: string;
  memberName: string;
  memberPhone: string;
  totalCount: number;
  activeCount: number;
  redeemedCount: number;
  vouchers: ClaimItemRecord[];
}

export interface SaveSpinPrizeRequest {
  id?: string;
  topUpTierId?: string;
  name?: string;
  label?: string;
  prizeType: string;
  prizeValue?: number;
  creditAmount?: number;
  probability?: number;
  weight?: number;
  wheelSlices?: number;
  color?: string;
  icon?: string;
  isActive?: boolean;
  sortOrder?: number;
  isManualOnly?: boolean;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const spinApi = {
  /** Get current spin wheel configuration. */
  getConfig: () =>
    api.get<{ data: SpinConfig }>('/api/spin/config'),

  /** Save spin wheel configuration. */
  saveConfig: (body: Partial<SpinConfig> & { topUpPerSpin?: number; isActive?: boolean }) =>
    api.post<{ data: SpinConfig }>('/api/spin/config', body),

  /** List all spin prizes, optionally filtered by tierId (package pool) and activeOnly. */
  listPrizes: (params?: { tierId?: string; activeOnly?: boolean }) =>
    api.get<{ data: SpinPrize[] }>('/api/spin/prizes', { params }),

  /** Create or update a prize. */
  savePrize: (body: SaveSpinPrizeRequest) =>
    api.post<{ data: SpinPrize }>('/api/spin/prizes', body),

  /** Delete a prize by ID. */
  deletePrize: (id: string) =>
    api.delete(`/api/spin/prizes/${id}`),

  /** Execute a spin for a member, optionally targeting a specific package/pool. */
  executeSpin: (body: { memberPhone?: string; projectMemberId?: string; topUpTierId?: string }) =>
    api.post<{ data: SpinResult }>('/api/spin/execute', body),

  /** Get pending (unawarded) spins for a member. */
  getPendingSpins: (memberId: string) =>
    api.get<{ data: number }>(`/api/spin/pending/${memberId}`),

  /** Get ticket pools grouped by package for a member. */
  getMemberTicketPools: (memberId: string) =>
    api.get<{ data: MemberTicketPool[] }>(`/api/spin/tickets/${memberId}`),

  /** Get spin history with optional filters. */
  getHistory: (params?: {
    page?: number;
    pageSize?: number;
    size?: number;
    memberId?: string;
    search?: string;
    outcome?: 'all' | 'won' | 'no_prize' | string;
    status?: 'all' | 'pending' | 'redeemed' | string;
    tierId?: string;
    period?: 'all' | 'today' | 'week' | 'month' | string;
  }) => {
    const size = params?.size ?? params?.pageSize ?? 20;
    return api.get<{
      data: SpinHistoryItem[];
      totalItems: number;
      totalPages: number;
      page: number;
      pageSize: number;
    }>('/api/spin/history', {
      params: {
        ...params,
        size,
        pageSize: size,
      },
    });
  },

  /** List top-up tiers / packages. */
  listTopUpTiers: () =>
    api.get<{ data: TopUpTier[] }>('/api/spin/tiers'),

  /** Save a top-up tier / package. */
  saveTopUpTier: (body: TopUpTier) =>
    api.post<{ data: TopUpTier }>('/api/spin/tiers', body),

  /** Delete a top-up tier / package. */
  deleteTopUpTier: (id: string) =>
    api.delete(`/api/spin/tiers/${id}`),

  /** List all prize voucher claims with filters and pagination. */
  listClaims: (params?: {
    page?: number;
    pageSize?: number;
    size?: number;
    status?: 'all' | 'pending' | 'redeemed' | 'expiring' | 'expired' | string;
    source?: 'all' | 'SPIN' | 'MANUAL' | string;
    sortBy?: 'created_at' | 'expires_at' | string;
    sortOrder?: 'asc' | 'desc';
    memberId?: string;
    search?: string;
  }) => {
    const size = params?.size ?? params?.pageSize ?? 20;
    return api.get<{ data: ClaimListResponse }>('/api/spin/claims', {
      params: {
        ...params,
        pageSize: size,
        size,
      },
    });
  },

  /** Assign voucher manually to a member */
  assignVoucher: (body: AssignVoucherRequest) =>
    api.post<{ data: ClaimItemRecord[] }>('/api/spin/claims/assign', body),

  /** Get customer voucher summary portfolio */
  getCustomerVoucherSummary: (memberId: string) =>
    api.get<{ data: CustomerVoucherSummary }>(`/api/spin/claims/customer/${memberId}/summary`),

  /** Resend WhatsApp notification for a voucher code */
  resendVoucherWhatsApp: (code: string) =>
    api.post<{ message: string }>(`/api/spin/claims/${encodeURIComponent(code.trim())}/resend-whatsapp`),

  /** Resend WhatsApp notification for a lucky draw result ID */
  resendResultWhatsApp: (resultId: string) =>
    api.post<{ message: string }>(`/api/spin/results/${resultId}/resend-whatsapp`),

  /** Lookup prize details by voucher claim code. */
  lookupClaim: (code: string) =>
    api.get<{ data: ClaimItemRecord }>(`/api/spin/claims/${encodeURIComponent(code.trim())}`),

  /** Redeem an item prize voucher code. */
  redeemClaim: (code: string, body?: { remarks?: string }) =>
    api.post<{ data: ClaimItemRecord }>(`/api/spin/claims/${encodeURIComponent(code.trim())}/redeem`, body ?? {}),

  /** List all prize claims won by a member. */
  getMemberPrizes: (memberId: string) =>
    api.get<{ data: ClaimItemRecord[] }>(`/api/spin/claims/member/${memberId}`),

  /** Get aggregated lucky draw statistics. */
  getStats: () =>
    api.get<{ data: SpinStats }>('/api/spin/stats'),
};

export interface ClaimListResponse {
  data: ClaimItemRecord[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
  totalCount: number;
  pendingCount: number;
  redeemedCount: number;
  expiringSoonCount?: number;
  expiredCount?: number;
}

export interface SpinStats {
  totalSpins: number;
  prizeWins: number;
  winRate: number;
  totalPrizeValue: number;
  totalItemPrizes: number;
  redeemedItems: number;
  unclaimedItems: number;
  todaySpins: number;
  todayPrizeWins: number;
  todayPrizeValue: number;
}

