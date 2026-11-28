import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { BadgeCheck, CheckCircle2, AlertCircle, Wallet, Coins, CreditCard, X } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { membershipApi } from '@/api/membership';
import { walletApi } from '@/api/wallet';
import { pointsApi } from '@/api/members';
import { api, tokenStorage } from '@/api/client';
import { getApiErrorMessage } from '@/lib/apiError';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { DynamicWalletType, DynamicWallet } from '@/types';

type Period = 'monthly' | 'yearly';
type PayMethod = 'wallet' | 'points' | 'paypal';

async function refreshJwt() {
  const rt = tokenStorage.getRefreshToken();
  if (!rt) return;
  try {
    const res = await api.get<{ data?: { token: string; refreshToken: string } }>(
      `/api/auth/refresh-token/${rt}`
    );
    const d = (res as any).data?.data ?? (res as any).data;
    if (d?.token) tokenStorage.setTokens(d.token, d.refreshToken ?? rt);
  } catch {
    // silent — next auto-refresh will handle it
  }
}

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

function formatMoney(amount: number, currency: string) {
  return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
}

export default function MembershipPage() {
  const { activeProject, activeProjectMemberId, activeMembershipExpiry, isMembershipExpired, disableMembershipLocally, bumpJwtVersion } = useProject();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [period, setPeriod] = useState<Period>('monthly');
  const [payMethod, setPayMethod] = useState<PayMethod>('wallet');
  const [selectedWalletTypeId, setSelectedWalletTypeId] = useState('');
  const [successMsg, setSuccessMsg] = useState<ReactNode>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Auto-dismiss success banner after 8 seconds
  useEffect(() => {
    if (!successMsg) return;
    const t = setTimeout(() => setSuccessMsg(null), 8000);
    return () => clearTimeout(t);
  }, [successMsg]);

  // ── PayPal return: detect before queries run ────────────────────────────
  // PayPal appends ?token=ORDER_ID&PayerID=... to the return URL
  const pendingPaypalOrderId = searchParams.get('token');
  const pendingPaypalPeriod = (searchParams.get('period') as Period | null) ?? 'monthly';

  // ── Load membership status ───────────────────────────────────────────────
  const { data: statusRes, isLoading: statusLoading, refetch: refetchStatus } = useQuery({
    queryKey: ['membership-status', activeProject?.id],
    queryFn: () => membershipApi.getStatus(),
    enabled: !!activeProject,
  });
  const status = (statusRes as any)?.data?.data ?? (statusRes as any)?.data;

  // ── Load wallet types ─────────────────────────────────────────────────────
  // Gated on !pendingPaypalOrderId: never fire while capture is in-flight (avoids 402 spam)
  const { data: walletTypesRes } = useQuery({
    queryKey: ['walletTypes', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: !!activeProject && payMethod === 'wallet' && !pendingPaypalOrderId,
  });
  const walletTypes: DynamicWalletType[] = (walletTypesRes as any)?.data?.data ?? [];

  // ── Load member wallets (balances) ────────────────────────────────────────
  const { data: walletsRes } = useQuery({
    queryKey: ['memberWallets', activeProjectMemberId],
    queryFn: () => walletApi.listWallets({ projectMemberId: activeProjectMemberId! }),
    enabled: !!activeProjectMemberId && payMethod === 'wallet' && !pendingPaypalOrderId,
  });
  const memberWallets: DynamicWallet[] = (walletsRes as any)?.data?.data ?? (walletsRes as any)?.data ?? [];

  // ── Load points balance ───────────────────────────────────────────────────
  const { data: pointsRes } = useQuery({
    queryKey: ['pointsBalance', activeProjectMemberId],
    queryFn: () => pointsApi.getBalance(activeProjectMemberId!, activeProject!.id),
    enabled: !!activeProjectMemberId && !!activeProject && payMethod === 'points' && !pendingPaypalOrderId,
  });
  const pointsBalance: number = (pointsRes as any)?.data?.data?.totalPoints ?? (pointsRes as any)?.data?.totalPoints ?? 0;

  // ── If membership is remotely disabled, update local cache and navigate away
  // This avoids the isMembershipExpired → /membership → /dashboard infinite redirect loop
  useEffect(() => {
    if (!statusLoading && status && !status.membershipEnabled) {
      disableMembershipLocally();
      navigate('/dashboard', { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.membershipEnabled, statusLoading]);

  // ── Auto-select wallet type: prefer the project-configured one ──────────────
  useEffect(() => {
    if (!walletTypes.length) return;
    // If admin configured a specific wallet type for membership, use it
    const configuredId = status?.walletTypeId;
    if (configuredId && walletTypes.find((w) => w.id === configuredId)) {
      setSelectedWalletTypeId(configuredId);
    } else if (!selectedWalletTypeId) {
      setSelectedWalletTypeId(walletTypes[0].id);
    }
  }, [walletTypes, status?.walletTypeId]);

  // ── Auto-select the only available period ───────────────────────────────────
  useEffect(() => {
    if (!status) return;
    const allow = [
      ...(status.allowMonthly !== false ? ['monthly' as const] : []),
      ...(status.allowYearly !== false ? ['yearly' as const] : []),
    ];
    if (allow.length === 1 && allow[0] !== period) setPeriod(allow[0]);
  }, [status?.allowMonthly, status?.allowYearly]);
  // ── Auto-select first available payment method when enabled set changes ──────
  useEffect(() => {
    if (!status) return;
    const methods: PayMethod[] = [
      ...(status.allowOnline !== false ? ['paypal' as const] : []),
      ...(status.allowWallet !== false ? ['wallet' as const] : []),
      ...(status.allowPoints !== false ? ['points' as const] : []),
    ];
    if (methods.length > 0 && !methods.includes(payMethod)) {
      setPayMethod(methods[0]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.allowOnline, status?.allowWallet, status?.allowPoints]);
  // ── PayPal return: auto-capture ──────────────────────────────────────────

  const captureMutation = useMutation({
    mutationFn: () =>
      membershipApi.capturePayPalOrder({
        paypalOrderId: pendingPaypalOrderId!,
        period: pendingPaypalPeriod,
      }),
    onSuccess: async (res) => {
      const d = (res as any)?.data?.data ?? (res as any)?.data;
      await refreshJwt();
      bumpJwtVersion();
      refetchStatus();
      setSuccessMsg(
        <>
          <span>Membership renewed until {formatDate(d?.expiresAt ?? null)}.</span>
          <Link to="/dashboard/orders" className="block mt-0.5 text-xs font-normal underline hover:text-emerald-900">
            View receipt in Orders →
          </Link>
        </>
      );
      // Clear query params
      setSearchParams({}, { replace: true });
    },
    onError: () => {
      setErrorMsg('PayPal capture failed. Please try again or contact support.');
      setSearchParams({}, { replace: true });
    },
  });

  useEffect(() => {
    if (pendingPaypalOrderId && !captureMutation.isPending && !captureMutation.isSuccess) {
      captureMutation.mutate();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPaypalOrderId]);

  // ── Wallet/Points renew mutation ─────────────────────────────────────────
  const renewMutation = useMutation({
    mutationFn: () =>
      membershipApi.renew({
        period,
        paymentMethod: payMethod as 'wallet' | 'points',
        walletTypeId: payMethod === 'wallet' ? selectedWalletTypeId : undefined,
      }),
    onSuccess: async (res) => {
      const d = (res as any)?.data?.data ?? (res as any)?.data;
      await refreshJwt();
      bumpJwtVersion();
      refetchStatus();
      setSuccessMsg(
        <>
          <span>Membership renewed until {formatDate(d?.expiresAt ?? null)}.</span>
          <Link to="/dashboard/orders" className="block mt-0.5 text-xs font-normal underline hover:text-emerald-900">
            View receipt in Orders →
          </Link>
        </>
      );
      setErrorMsg('');
    },
    onError: (e: unknown) => {
      setErrorMsg(getApiErrorMessage(e, 'Renewal failed. Please check your balance and try again.'));
    },
  });

  // ── PayPal create order mutation ─────────────────────────────────────────
  const paypalOrderMutation = useMutation({
    mutationFn: () => {
      const returnUrl = `${window.location.origin}/dashboard/membership?period=${period}`;
      const cancelUrl = `${window.location.origin}/dashboard/membership`;
      return membershipApi.createPayPalOrder({ period, returnUrl, cancelUrl });
    },
    onSuccess: (res) => {
      const d = (res as any)?.data?.data ?? (res as any)?.data;
      if (d?.approveUrl) {
        window.location.href = d.approveUrl;
      } else {
        setErrorMsg('Could not get PayPal approval URL. Please try again.');
      }
    },
    onError: () => {
      setErrorMsg('Failed to create PayPal order. Please try again.');
    },
  });

  const handlePay = () => {
    setErrorMsg('');
    setSuccessMsg(null);
    if (payMethod === 'paypal') {
      paypalOrderMutation.mutate();
    } else {
      renewMutation.mutate();
    }
  };

  const currency = status?.defaultCurrency ?? activeProject?.defaultCurrency ?? 'MYR';
  const feeMonthly = status?.feeMonthly ?? 0;
  const feeYearly = status?.feeYearly ?? 0;
  const selectedFee = period === 'monthly' ? feeMonthly : feeYearly;

  // Only show periods the admin has enabled
  const allowMonthly = status?.allowMonthly ?? true;
  const allowYearly = status?.allowYearly ?? true;
  const availablePeriods = [
    ...(allowMonthly ? ['monthly' as const] : []),
    ...(allowYearly ? ['yearly' as const] : []),
  ];

  // Only show payment methods the admin has enabled
  const availableMethods: { key: PayMethod; icon: typeof Wallet; label: string }[] = [
    ...(status?.allowOnline !== false ? [{ key: 'paypal' as const, icon: CreditCard, label: 'Online' }] : []),
    ...(status?.allowWallet !== false ? [{ key: 'wallet' as const, icon: Wallet, label: 'Wallet' }] : []),
    ...(status?.allowPoints !== false ? [{ key: 'points' as const, icon: Coins, label: 'Points' }] : []),
  ];

  const walletBalance =
    memberWallets.find((w) => w.dynamicWalletTypeId === selectedWalletTypeId)?.balance ?? 0;

  const feePoints = period === 'monthly' ? (status?.feePointsMonthly ?? 0) : (status?.feePointsYearly ?? 0);

  const isPending = renewMutation.isPending || paypalOrderMutation.isPending || captureMutation.isPending;

  if (!activeProject) {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="p-8 text-center">
          <p className="text-gray-500">Select an association first.</p>
        </Card>
      </div>
    );
  }

  if (statusLoading || (pendingPaypalOrderId && captureMutation.isPending)) {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="p-10 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-gray-500 text-sm">
            {pendingPaypalOrderId ? 'Processing PayPal payment…' : 'Loading…'}
          </p>
        </Card>
      </div>
    );
  }

  if (!status?.membershipEnabled) {
    // Effect above will navigate — show nothing while it fires
    return null;
  }

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Membership</h1>
        <p className="text-sm text-gray-500 mt-0.5">{activeProject.name}</p>
      </div>

      {/* ── Status banner ─────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-5">
          {isMembershipExpired || status.isExpired ? (
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
              <AlertCircle size={20} className="text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-700">Your membership has expired</p>
                <p className="text-xs text-red-500 mt-0.5">
                  Expired on{' '}
                  {activeMembershipExpiry
                    ? activeMembershipExpiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
                    : formatDate(status.membershipExpiresAt)}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
              <BadgeCheck size={20} className="text-emerald-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-700">Membership Active</p>
                <p className="text-xs text-emerald-600 mt-0.5">
                  Valid until{' '}
                  {activeMembershipExpiry
                    ? activeMembershipExpiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
                    : formatDate(status.membershipExpiresAt)}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Success / Error messages ─────────────────────────────────────── */}
      {successMsg && (
        <div className="flex items-start gap-2 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm font-medium">
          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">{successMsg}</div>
          <button onClick={() => setSuccessMsg(null)} className="shrink-0 text-emerald-400 hover:text-emerald-600 ml-1">
            <X size={15} />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}

      {/* ── Renewal card ──────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BadgeCheck size={18} className="text-amber-500" />
            <h3 className="font-bold text-gray-900">Renew Membership</h3>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* Period selector — only show when more than one period is available */}
          {availablePeriods.length > 1 ? (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Select Period</p>
              <div className={`grid gap-3 ${availablePeriods.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {availablePeriods.map((p) => {
                  const fee = p === 'monthly' ? feeMonthly : feeYearly;
                  return (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`flex flex-col items-center justify-center py-4 rounded-xl border-2 transition-all cursor-pointer ${
                        period === p
                          ? 'border-amber-500 bg-amber-50 text-amber-700'
                          : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <span className="text-xs font-semibold uppercase tracking-wide mb-1 capitalize">{p}</span>
                      <span className="text-lg font-bold">{formatMoney(fee, currency)}</span>
                      {p === 'yearly' && feeMonthly > 0 && feeYearly < feeMonthly * 12 && (
                        <span className="text-xs mt-1 text-emerald-600 font-medium">
                          Save {formatMoney(feeMonthly * 12 - feeYearly, currency)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Payment method */}
          {availableMethods.length > 0 ? (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Payment Method</p>
              <div className={`grid gap-2 ${
                availableMethods.length === 1 ? 'grid-cols-1' :
                availableMethods.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
              }`}>
                {availableMethods.map(({ key, icon: Icon, label }) => (
                  <button
                    key={key}
                    onClick={() => setPayMethod(key)}
                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 transition-all cursor-pointer text-sm font-medium ${
                      payMethod === key
                        ? 'border-amber-500 bg-amber-50 text-amber-700'
                        : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-sm text-yellow-700">
              No payment methods are currently enabled for this association.
            </div>
          )}

          {/* Wallet type selector + balance */}
          {payMethod === 'wallet' && (() => {
            // If admin configured a specific wallet type, restrict to that one only
            const configuredId = status?.walletTypeId;
            const displayWallets = configuredId
              ? walletTypes.filter((w) => w.id === configuredId)
              : walletTypes;
            return (
              <div className="space-y-3">
                {displayWallets.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-2">
                    No wallet types configured for this association.
                  </p>
                ) : (
                  <>
                    {/* Show dropdown only when no specific wallet type is configured */}
                    {!configuredId && displayWallets.length > 1 && (
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                          Wallet Type
                        </label>
                        <select
                          value={selectedWalletTypeId}
                          onChange={(e) => setSelectedWalletTypeId(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                        >
                          {displayWallets.map((wt) => (
                            <option key={wt.id} value={wt.id}>{wt.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {configuredId && displayWallets[0] && (
                      <div className="flex items-center justify-between px-3 py-2 bg-amber-50 border border-amber-100 rounded-xl text-sm">
                        <span className="text-amber-700 font-medium">{displayWallets[0].name}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                      <span className="text-gray-500">Available balance</span>
                      <span className={`font-semibold ${walletBalance >= selectedFee ? 'text-emerald-700' : 'text-red-600'}`}>
                        {walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {walletBalance < selectedFee && (
                      <p className="text-xs text-red-500">
                        Insufficient balance. You need {formatMoney(selectedFee - walletBalance, currency)} more.
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {/* Points balance */}
          {payMethod === 'points' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                <span className="text-gray-500">Required</span>
                <span className="font-semibold text-gray-800">{feePoints.toLocaleString()} pts</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                <span className="text-gray-500">Your balance</span>
                <span className={`font-semibold ${pointsBalance >= feePoints ? 'text-emerald-700' : 'text-red-600'}`}>
                  {pointsBalance.toLocaleString()} pts
                </span>
              </div>
              {pointsBalance < feePoints && feePoints > 0 && (
                <p className="text-xs text-red-500">
                  Insufficient points. You need {(feePoints - pointsBalance).toLocaleString()} more.
                </p>
              )}
            </div>
          )}

          {/* PayPal info */}
          {payMethod === 'paypal' && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700">
              You will be redirected to complete an online payment of{' '}
              <strong>{formatMoney(selectedFee, currency)}</strong>.
            </div>
          )}

          {/* Summary */}
          <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm">
            <div>
              <p className="font-semibold text-gray-800">
                {period === 'monthly' ? '1 Month' : '1 Year'} Membership
              </p>
              <p className="text-xs text-gray-500 mt-0.5 capitalize">
                {payMethod === 'paypal' ? 'Online' : payMethod} payment
              </p>
            </div>
            <p className="text-lg font-bold text-amber-700">
              {payMethod === 'points' ? `${feePoints.toLocaleString()} pts` : formatMoney(selectedFee, currency)}
            </p>
          </div>

          <Button
            className="w-full"
            onClick={handlePay}
            loading={isPending}
            disabled={
              isPending ||
              (payMethod !== 'points' && selectedFee === 0) ||
              (payMethod === 'wallet' && (!selectedWalletTypeId || walletBalance < selectedFee)) ||
              (payMethod === 'points' && (feePoints === 0 || pointsBalance < feePoints))
            }
          >
            {payMethod === 'paypal'
              ? 'Continue to Online Payment'
              : payMethod === 'points'
              ? `Pay ${feePoints.toLocaleString()} pts`
              : `Pay ${formatMoney(selectedFee, currency)}`}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
