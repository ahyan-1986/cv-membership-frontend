import type { QueryClient } from '@tanstack/react-query';
import type { ClaimItemRecord } from '@/api/spin';

/**
 * Optimistically updates the React Query cache across all voucher/claims queries
 * immediately upon redemption, so the UI updates with 0ms network latency.
 */
export function updateClaimInCache(
  queryClient: QueryClient,
  updatedClaim: Partial<ClaimItemRecord> & { claimCode?: string; id?: string }
) {
  if (!updatedClaim.claimCode && !updatedClaim.id) return;

  const nowIso = new Date().toISOString();

  // 1. Update all 'vouchers-master-list' queries
  queryClient.setQueriesData({ queryKey: ['vouchers-master-list'] }, (old: any) => {
    if (!old) return old;

    const transformPayload = (payload: any) => {
      if (!payload) return payload;
      const list = Array.isArray(payload.data) ? payload.data : Array.isArray(payload) ? payload : null;
      if (!list) return payload;

      let found = false;
      const updatedList = list.map((item: ClaimItemRecord) => {
        if (
          (updatedClaim.claimCode && item.claimCode === updatedClaim.claimCode) ||
          (updatedClaim.id && item.id === updatedClaim.id)
        ) {
          found = true;
          return {
            ...item,
            ...updatedClaim,
            isRedeemed: true,
            redeemedAt: updatedClaim.redeemedAt || item.redeemedAt || nowIso,
            redeemedBy: updatedClaim.redeemedBy || item.redeemedBy || 'Staff',
          };
        }
        return item;
      });

      if (!found) return payload;

      const updatedPending = Math.max(0, (payload.pendingCount ?? 1) - 1);
      const updatedRedeemed = (payload.redeemedCount ?? 0) + 1;

      if (Array.isArray(payload)) {
        return updatedList;
      }

      return {
        ...payload,
        data: updatedList,
        pendingCount: updatedPending,
        redeemedCount: updatedRedeemed,
      };
    };

    if (old.data?.data) {
      return {
        ...old,
        data: {
          ...old.data,
          data: transformPayload(old.data.data),
        },
      };
    }
    if (old.data) {
      return {
        ...old,
        data: transformPayload(old.data),
      };
    }
    return transformPayload(old);
  });

  // 2. Update all 'customer-voucher-summary' queries
  queryClient.setQueriesData({ queryKey: ['customer-voucher-summary'] }, (old: any) => {
    if (!old) return old;

    const transformRoot = (root: any) => {
      if (!root || !Array.isArray(root.vouchers)) return root;

      let found = false;
      const updatedVouchers = root.vouchers.map((v: ClaimItemRecord) => {
        if (
          (updatedClaim.claimCode && v.claimCode === updatedClaim.claimCode) ||
          (updatedClaim.id && v.id === updatedClaim.id)
        ) {
          found = true;
          return {
            ...v,
            ...updatedClaim,
            isRedeemed: true,
            redeemedAt: updatedClaim.redeemedAt || v.redeemedAt || nowIso,
            redeemedBy: updatedClaim.redeemedBy || v.redeemedBy || 'Staff',
          };
        }
        return v;
      });

      if (!found) return root;

      return {
        ...root,
        vouchers: updatedVouchers,
        activeCount: Math.max(0, (root.activeCount ?? 1) - 1),
        redeemedCount: (root.redeemedCount ?? 0) + 1,
      };
    };

    if (old.data?.data) {
      return { ...old, data: { ...old.data, data: transformRoot(old.data.data) } };
    }
    if (old.data) {
      return { ...old, data: transformRoot(old.data) };
    }
    return transformRoot(old);
  });
}
