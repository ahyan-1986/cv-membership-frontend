import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Cake, CheckCircle2, AlertCircle, AlertTriangle, X, Loader2, Calendar, Gift, Send, ExternalLink } from 'lucide-react';
import { birthdayApi, type BirthdayEligibility } from '@/api/birthday';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import type { ProjectMember } from '@/types';

interface SendBirthdayVoucherModalProps {
  member: ProjectMember;
  onClose: () => void;
  onEditMember?: () => void;
}

export default function SendBirthdayVoucherModal({
  member,
  onClose,
  onEditMember,
}: SendBirthdayVoucherModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [issuedCode, setIssuedCode] = useState<string | null>(null);

  const fullName = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.phone || 'Customer';

  const { data: eligibilityRes, isLoading, error: queryError, refetch } = useQuery({
    queryKey: ['birthdayEligibility', member.id],
    queryFn: () => birthdayApi.checkEligibility(member.id),
  });

  const eligibility: BirthdayEligibility | undefined = (eligibilityRes?.data as any)?.data ?? eligibilityRes?.data;

  const issueMutation = useMutation({
    mutationFn: () => birthdayApi.manualIssue(member.id),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      setIssuedCode(data?.claimCode || 'BV-SUCCESS');
      toast(`Birthday voucher successfully issued to ${fullName}!`, 'success');
      queryClient.invalidateQueries({ queryKey: ['vouchers-master-list'] });
      queryClient.invalidateQueries({ queryKey: ['voucher-claims-master'] });
      queryClient.invalidateQueries({ queryKey: ['customer-voucher-summary'] });
      refetch();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error || 'Failed to issue birthday voucher.';
      toast(msg, 'error');
    },
  });

  const formatDate = (d?: string) => {
    if (!d) return '—';
    const dt = new Date(d);
    return isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-[var(--bg-surface)] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-[var(--border-default)] animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-xl">
              🎂
            </div>
            <div>
              <h3 className="font-black text-lg leading-tight">Send Birthday Voucher</h3>
              <p className="text-xs text-pink-100 font-medium">Issue birthday voucher & send WhatsApp</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Member brief */}
          <div className="p-3.5 rounded-xl bg-pink-50/60 border border-pink-100 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Customer</p>
              <p className="text-sm font-bold text-gray-900">{fullName}</p>
              <p className="text-xs font-mono text-pink-600">{member.phone || 'No phone'}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Date of Birth</p>
              <p className="text-xs font-semibold text-gray-800">{formatDate(member.dateOfBirth)}</p>
            </div>
          </div>

          {isLoading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-gray-400">
              <Loader2 size={24} className="animate-spin text-pink-500" />
              <p className="text-xs">Checking birthday voucher eligibility...</p>
            </div>
          ) : queryError ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Failed to check eligibility</p>
                <p className="mt-0.5 text-red-600">Please try again or check network connection.</p>
              </div>
            </div>
          ) : issuedCode ? (
            /* Success State */
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-3 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} />
              </div>
              <div>
                <h4 className="font-bold text-base">Birthday Voucher Issued!</h4>
                <p className="text-xs text-emerald-700 mt-1">
                  Voucher code generated and WhatsApp message queued successfully.
                </p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-emerald-100 font-mono text-base font-bold text-emerald-700 tracking-wider">
                {issuedCode}
              </div>
              <Button onClick={onClose} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                Done
              </Button>
            </div>
          ) : !eligibility?.hasDateOfBirth ? (
            /* No DOB State */
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-amber-900">Date of Birth Missing</p>
                  <p className="mt-1 text-amber-700">
                    This customer does not have a birth date saved in their profile. A birth date is required to calculate the voucher validity window.
                  </p>
                </div>
              </div>
              {onEditMember && (
                <Button
                  onClick={() => {
                    onClose();
                    onEditMember();
                  }}
                  variant="outline"
                  size="sm"
                  className="w-full border-amber-300 text-amber-900 hover:bg-amber-100/50"
                >
                  Edit Member & Add Birth Date
                </Button>
              )}
            </div>
          ) : !eligibility?.isEligible && (eligibility?.alreadyIssuedYear || eligibility?.existingVoucher) ? (
            /* Already Issued State */
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle size={18} className="shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-amber-900">
                    Already Issued for {eligibility.alreadyIssuedYear || new Date().getFullYear()}
                  </p>
                  <p className="mt-1 text-amber-700">
                    This member has already been issued a birthday voucher for this birthday cycle.
                  </p>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-amber-100 space-y-1">
                {eligibility.existingVoucher?.claimCode && (
                  <div className="flex justify-between">
                    <span className="text-gray-400">Voucher Code:</span>
                    <span className="font-mono font-bold text-gray-800">{eligibility.existingVoucher.claimCode}</span>
                  </div>
                )}
                {eligibility.existingVoucher?.expiresAt && (
                  <div className="flex justify-between">
                    <span className="text-gray-400">Expires:</span>
                    <span className="font-medium text-gray-700">{formatDate(eligibility.existingVoucher.expiresAt)}</span>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-amber-600">
                Rule: Maximum 1 birthday voucher per member per calendar year.
              </p>

              <Button onClick={onClose} variant="outline" size="sm" className="w-full">
                Close
              </Button>
            </div>
          ) : (
            /* Eligible State */
            <div className="space-y-4">
              <div className="p-3.5 bg-gray-50 rounded-xl space-y-2 text-xs">
                {eligibility?.windowStart && eligibility?.windowEnd && (
                  <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                    <span className="text-gray-500">Validity Period</span>
                    <span className="font-semibold text-indigo-700">
                      {formatDate(eligibility.windowStart)} – {formatDate(eligibility.windowEnd)}
                    </span>
                  </div>
                )}
                {eligibility?.birthdayThisYear && (
                  <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                    <span className="text-gray-500">Birthday This Year</span>
                    <span className="font-semibold text-gray-800">
                      {formatDate(eligibility.birthdayThisYear)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Status</span>
                  <span className="font-bold text-emerald-600">Ready to Issue</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-pink-50/70 border border-pink-100 text-[11px] text-pink-900 flex items-start gap-2">
                <Send size={14} className="text-pink-600 shrink-0 mt-0.5" />
                <span>
                  Issuing will automatically create the voucher and send WhatsApp message template <strong>loyalty_sys_birthday_cn_voucher</strong> to <strong>{member.phone}</strong>.
                </span>
              </div>

              {issueMutation.isError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{(issueMutation.error as any)?.response?.data?.error || 'Failed to issue voucher.'}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <Button variant="outline" onClick={onClose} className="flex-1 text-xs">
                  Cancel
                </Button>
                <Button
                  onClick={() => issueMutation.mutate()}
                  loading={issueMutation.isPending}
                  className="flex-1 bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs"
                >
                  <Cake size={14} className="mr-1.5" />
                  Issue & Send Now
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
