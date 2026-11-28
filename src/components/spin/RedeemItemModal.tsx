import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Gift, CheckCircle2, AlertCircle, X, Loader2, User, Calendar, Tag } from 'lucide-react';
import { spinApi, type ClaimItemRecord } from '@/api/spin';
import { useBackdropClose } from '@/hooks/useBackdropClose';
import { updateClaimInCache } from '@/utils/spinCache';

interface RedeemItemModalProps {
  claim: ClaimItemRecord;
  onClose: () => void;
  onSuccess?: (updated: ClaimItemRecord) => void;
}

export default function RedeemItemModal({ claim, onClose, onSuccess }: RedeemItemModalProps) {
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [redeemedClaim, setRedeemedClaim] = useState<ClaimItemRecord | null>(claim.isRedeemed ? claim : null);
  const [justRedeemed, setJustRedeemed] = useState(false);
  const queryClient = useQueryClient();
  const backdropCloseProps = useBackdropClose(onClose);

  const isAlreadyRedeemed = !!redeemedClaim?.isRedeemed;
  const isExpired = !!claim.expiresAt && new Date(claim.expiresAt).getTime() < Date.now();
  const isNotStarted = !!claim.validFrom && new Date(claim.validFrom).getTime() > Date.now();

  const redeemMutation = useMutation({
    mutationFn: () => spinApi.redeemClaim(claim.claimCode!, { remarks: remarks.trim() }),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      setRedeemedClaim(data);
      setJustRedeemed(true);

      // 1. Instantly update React Query cache in 0ms (no waiting for network refetch)
      updateClaimInCache(queryClient, data);

      // 2. Invalidate queries in background to guarantee database sync
      queryClient.invalidateQueries({ queryKey: ['member-item-prizes'] });
      queryClient.invalidateQueries({ queryKey: ['spin-history'] });
      queryClient.invalidateQueries({ queryKey: ['voucher-claims-master'] });
      queryClient.invalidateQueries({ queryKey: ['vouchers-master-list'] });
      queryClient.invalidateQueries({ queryKey: ['customer-voucher-summary'] });

      if (onSuccess) onSuccess(data);

      // 3. Smooth auto-close after 700ms so cashier/staff doesn't have to click "Close"
      setTimeout(() => {
        onClose();
      }, 700);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Failed to redeem voucher.';
      setError(msg);
    },
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in" {...backdropCloseProps}>
      <div
        className="bg-[var(--bg-surface)] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-[var(--border-subtle)] animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`p-5 text-white flex items-center justify-between ${
          isAlreadyRedeemed
            ? 'bg-gradient-to-r from-gray-700 to-gray-800'
            : isExpired
            ? 'bg-gradient-to-r from-red-600 via-rose-600 to-red-700'
            : isNotStarted
            ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700'
            : 'bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-500'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-xl">
              🎁
            </div>
            <div>
              <h3 className="font-black text-lg leading-tight">
                {isAlreadyRedeemed
                  ? 'Voucher Redemption Info'
                  : isExpired
                  ? 'Expired Voucher'
                  : isNotStarted
                  ? 'Voucher Not Yet Valid'
                  : 'Confirm Prize Redemption'}
              </h3>
              <p className="text-xs text-amber-100/90 font-medium">
                {isAlreadyRedeemed
                  ? 'This prize has already been claimed'
                  : isExpired
                  ? 'This voucher has passed its expiration date'
                  : isNotStarted
                  ? `Valid starting ${new Date(claim.validFrom!).toLocaleDateString()}`
                  : 'Verify and confirm item hand-out'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Prize Card */}
          <div className="p-4 rounded-2xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)] flex items-center gap-1">
                <Tag size={12} className="text-amber-500" /> Prize Item
              </span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold text-xs border ${
                isAlreadyRedeemed
                  ? 'bg-red-50 text-red-600 border-red-200'
                  : isExpired
                  ? 'bg-red-100 text-red-700 border-red-300'
                  : isNotStarted
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-emerald-50 text-emerald-600 border-emerald-200'
              }`}>
                {isAlreadyRedeemed ? '❌ Redeemed' : isExpired ? '⚠️ Expired' : isNotStarted ? '⏳ Valid Soon' : '🟢 Ready for Claim'}
              </span>
            </div>

            <h4 className="text-xl font-black text-[var(--text-1)]">
              {claim.prizeLabel}
            </h4>

            {claim.claimCode && (
              <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-4)]">Voucher Code:</span>
                <span className="font-mono font-black text-base text-amber-600 tracking-wider">
                  {claim.claimCode}
                </span>
              </div>
            )}
          </div>

          {/* Winner Details */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-4)] flex items-center gap-1.5">
                <User size={14} className="text-amber-500" /> Winner:
              </span>
              <span className="font-bold text-[var(--text-1)]">
                {claim.memberName || 'Valued Customer'} ({claim.memberPhone || '—'})
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-4)] flex items-center gap-1.5">
                <Calendar size={14} className="text-amber-500" /> Issued Date:
              </span>
              <span className="font-semibold text-[var(--text-2)]">
                {new Date(claim.createdAt).toLocaleString()}
              </span>
            </div>
            {claim.validFrom && (
              <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)] flex items-center gap-1.5">
                  <Calendar size={14} className="text-blue-500" /> Valid From:
                </span>
                <span className="font-semibold text-blue-600">
                  {new Date(claim.validFrom).toLocaleDateString()}
                </span>
              </div>
            )}
            {claim.expiresAt && (
              <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)] flex items-center gap-1.5">
                  <Calendar size={14} className={isExpired ? 'text-red-500' : 'text-amber-500'} /> Expiry Date:
                </span>
                <span className={`font-semibold ${isExpired ? 'text-red-600 font-bold' : 'text-[var(--text-2)]'}`}>
                  {new Date(claim.expiresAt).toLocaleDateString()} {isExpired ? '(Expired)' : ''}
                </span>
              </div>
            )}
            {claim.minSpend !== undefined && claim.minSpend > 0 && (
              <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Minimum Spend:</span>
                <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                  RM {claim.minSpend.toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-4)]">Source:</span>
              <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                {claim.source === 'BIRTHDAY' ? '🎂 Birthday Voucher' : claim.packageName || (claim.source === 'MANUAL' ? 'Manual Assignment' : 'Lucky Draw Wheel')}
              </span>
            </div>
          </div>

          {/* Redemption Status / Form */}
          {isAlreadyRedeemed ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-300 space-y-2 text-xs">
              <p className="font-bold text-amber-900 flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-emerald-600" />
                Redeemed on {redeemedClaim?.redeemedAt ? new Date(redeemedClaim.redeemedAt).toLocaleString() : '—'}
              </p>
              {redeemedClaim?.redeemedBy && (
                <p className="text-amber-800">
                  <strong>Handed out by:</strong> {redeemedClaim.redeemedBy}
                </p>
              )}
              {redeemedClaim?.remarks && (
                <p className="text-amber-800">
                  <strong>Remarks:</strong> {redeemedClaim.remarks}
                </p>
              )}
            </div>
          ) : isExpired ? (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-2 text-xs">
              <p className="font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <AlertCircle size={16} className="text-red-600 shrink-0" />
                This voucher expired on {new Date(claim.expiresAt!).toLocaleDateString()} and cannot be redeemed.
              </p>
            </div>
          ) : isNotStarted ? (
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2 text-xs">
              <p className="font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                <AlertCircle size={16} className="text-blue-600 shrink-0" />
                This voucher is not yet active. It is valid starting from {new Date(claim.validFrom!).toLocaleDateString()} and cannot be redeemed before that date.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[var(--text-3)] mb-1">
                  Redemption Remarks (Optional)
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Table 12 / Dine-in / Handed to customer"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-1)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 rounded-xl bg-[var(--hover-bg)] hover:bg-[var(--border-default)] text-[var(--text-3)] font-bold text-xs transition-colors border border-[var(--border-subtle)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => redeemMutation.mutate()}
                  disabled={redeemMutation.isPending || justRedeemed}
                  className={`flex-2 py-3 px-4 rounded-xl text-white font-bold text-xs transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 ${
                    justRedeemed
                      ? 'bg-emerald-600'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700'
                  }`}
                >
                  {redeemMutation.isPending ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Redeeming...</span>
                    </>
                  ) : justRedeemed ? (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Redeemed Successfully!</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Confirm Out / Mark Redeemed</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {(isAlreadyRedeemed || isExpired || isNotStarted) && (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-[var(--hover-bg)] hover:bg-[var(--border-default)] text-[var(--text-2)] font-bold text-xs transition-colors border border-[var(--border-subtle)] cursor-pointer"
            >
              Close
            </button>
          )}

        </div>
      </div>
    </div>
  );
}
