import { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sparkles,
  Search,
  User,
  Play,
  Loader2,
  AlertCircle,
  RefreshCw,
  Trophy,
  Gift,
  CheckCircle2,
  Ticket,
  Check,
  Copy,
  Tag,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
  Filter,
  Package,
} from 'lucide-react';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import { spinApi, type MemberTicketPool, type ClaimItemRecord } from '@/api/spin';
import InteractiveSpinWheelModal from '@/components/spin/InteractiveSpinWheelModal';
import RedeemItemModal from '@/components/spin/RedeemItemModal';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';
import { copyToClipboard } from '@/utils/clipboard';

const formatDate = (isoStr?: string) => {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString('en-MY', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoStr;
  }
};

export default function ExecuteSpinPage() {
  const [activeTab, setActiveTab] = useState<'spin' | 'redeem'>('spin');

  // Spin Terminal State
  const [phone, setPhone] = useState('');
  const [customer, setCustomer] = useState<CustomerLookupResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [activeSpinModal, setActiveSpinModal] = useState<boolean>(false);
  const [selectedPool, setSelectedPool] = useState<MemberTicketPool | null>(null);
  const [, setLastResult] = useState<any | null>(null);

  // Voucher Code Redemption State
  const [voucherCode, setVoucherCode] = useState('');
  const [claimLookupLoading, setClaimLookupLoading] = useState(false);
  const [claimLookupError, setClaimLookupError] = useState('');
  const [verifiedClaim, setVerifiedClaim] = useState<ClaimItemRecord | null>(null);
  const [selectedClaimForRedeem, setSelectedClaimForRedeem] = useState<ClaimItemRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Voucher Master Listing State
  const [claimPage, setClaimPage] = useState(1);
  const [claimPageSize, setClaimPageSize] = useState(20);
  const [claimStatus, setClaimStatus] = useState<'all' | 'pending' | 'redeemed'>('all');
  const [claimSearch, setClaimSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const phoneRef = useRef<HTMLInputElement>(null);
  const voucherRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(claimSearch.trim());
      setClaimPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [claimSearch]);

  useEffect(() => {
    if (activeTab === 'spin') {
      phoneRef.current?.focus();
    } else {
      voucherRef.current?.focus();
    }
  }, [activeTab]);

  // Master claims query
  const {
    data: claimsData,
    isLoading: claimsLoading,
    isFetching: claimsFetching,
    refetch: refetchClaims,
  } = useQuery({
    queryKey: ['voucher-claims-master', claimPage, claimPageSize, claimStatus, debouncedSearch],
    queryFn: () =>
      spinApi.listClaims({
        page: claimPage,
        pageSize: claimPageSize,
        status: claimStatus,
        search: debouncedSearch,
      }),
    enabled: activeTab === 'redeem',
  });

  const claimsResponse = (claimsData?.data as any)?.data ?? claimsData?.data;
  const claimsList: ClaimItemRecord[] = claimsResponse?.data ?? [];
  const totalClaims = claimsResponse?.totalItems ?? 0;
  const totalPages = claimsResponse?.totalPages ?? 1;
  const summaryTotal = claimsResponse?.totalCount ?? totalClaims;
  const summaryPending = claimsResponse?.pendingCount ?? 0;
  const summaryRedeemed = claimsResponse?.redeemedCount ?? 0;

  // Fetch won item prizes for current customer
  const { data: memberPrizesData, refetch: refetchMemberPrizes } = useQuery({
    queryKey: ['member-item-prizes', customer?.memberId],
    queryFn: () => spinApi.getMemberPrizes(customer!.memberId!),
    enabled: !!customer?.memberId,
  });

  const memberPrizes: ClaimItemRecord[] = ((memberPrizesData?.data as any)?.data ?? memberPrizesData?.data ?? []);

  const handleLookup = async () => {
    if (!phone.trim()) return;
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await creditApi.lookupCustomer(phone.trim());
      const data = (res.data as any)?.data ?? res.data;
      setCustomer(data);
    } catch (err: any) {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Customer not found.';
      setLookupError(msg);
      setCustomer(null);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleReset = () => {
    setPhone('');
    setCustomer(null);
    setLookupError('');
    setLastResult(null);
    setSelectedPool(null);
    setTimeout(() => phoneRef.current?.focus(), 100);
  };

  const handleSpinSuccess = (result: any) => {
    setLastResult(result);
    // Refresh customer lookup to update available tickets & prizes
    if (customer?.phone) {
      creditApi.lookupCustomer(customer.phone).then((res) => {
        const data = (res.data as any)?.data ?? res.data;
        setCustomer(data);
      });
      refetchMemberPrizes();
    }
    queryClient.invalidateQueries({ queryKey: ['spin-history'] });
  };

  // Voucher Code lookup
  const handleVoucherLookup = async () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return;
    setClaimLookupLoading(true);
    setClaimLookupError('');
    setVerifiedClaim(null);
    try {
      const res = await spinApi.lookupClaim(code);
      const data = (res.data as any)?.data ?? res.data;
      setVerifiedClaim(data);
    } catch (err: any) {
      const msg = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Voucher code not found or invalid.';
      setClaimLookupError(msg);
    } finally {
      setClaimLookupLoading(false);
    }
  };

  // Derive pools list, falling back to pendingSpins if ticketPools not populated
  const ticketPools: MemberTicketPool[] =
    customer?.ticketPools && customer.ticketPools.length > 0
      ? customer.ticketPools
      : (customer?.pendingSpins ?? 0) > 0
      ? [{ packageName: 'Standard Draw', packagePrice: 0, totalTickets: customer?.pendingSpins ?? 0 }]
      : [];

  const totalTickets = customer?.pendingSpins ?? ticketPools.reduce((acc, p) => acc + p.totalTickets, 0);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shrink-0 shadow-md">
            <Trophy size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[var(--text-1)]">Spin Terminal & Voucher Redemption</h1>
            <p className="text-xs text-[var(--text-4)]">Customer spin execution & item prize voucher master redemption</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex rounded-xl bg-[var(--hover-bg)] p-1 border border-[var(--border-subtle)]">
          <button
            onClick={() => setActiveTab('spin')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'spin'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
            }`}
          >
            <Play size={14} />
            <span>Spin Terminal</span>
          </button>
          <button
            onClick={() => setActiveTab('redeem')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'redeem'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
            }`}
          >
            <Gift size={14} />
            <span>Voucher Redemption</span>
            {summaryPending > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'redeem' ? 'bg-white text-emerald-700' : 'bg-emerald-100 text-emerald-700'
              }`}>
                {summaryPending}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className={`${activeTab === 'spin' ? 'max-w-4xl' : 'max-w-7xl'} mx-auto space-y-6 transition-all duration-300`}>
        {/* ─── TAB 1: SPIN TERMINAL ─── */}
        {activeTab === 'spin' && (
          <>
            {/* Customer Phone Search Card */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-4)] mb-3 flex items-center gap-1.5">
                <Search size={14} className="text-amber-500" /> Member Phone Lookup
              </p>
              <div className="flex gap-2 items-center">
                <div className="flex-1">
                  <PhoneInputWithPrefix
                    value={phone}
                    onChange={setPhone}
                    placeholder="171234567"
                  />
                </div>
                <button
                  onClick={handleLookup}
                  disabled={!phone.trim() || lookupLoading}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-base flex items-center gap-2 hover:bg-amber-600 transition-colors disabled:opacity-50 cursor-pointer shadow-md shrink-0"
                >
                  {lookupLoading ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />} Lookup
                </button>
              </div>

              {lookupError && (
                <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
                  <AlertCircle size={16} className="shrink-0" />
                  {lookupError}
                </div>
              )}
            </div>

            {/* Customer Details & Spin Tickets */}
            {customer ? (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-amber-500/30 p-6 shadow-md space-y-6">
                {/* Customer Info Banner */}
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex items-center gap-4 min-w-0 flex-1 mr-4">
                    <div className="w-14 h-14 rounded-2xl bg-amber-500 flex items-center justify-center text-white text-xl font-black shrink-0 shadow-md">
                      {(customer.firstName?.[0] ?? '?').toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-black text-xl text-[var(--text-1)] truncate">
                        {customer.gender ? `${customer.gender} ` : ''}
                        {customer.firstName} {customer.lastName ?? ''}
                      </h2>
                      <p className="text-sm font-mono text-[var(--text-4)]">{customer.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs uppercase tracking-wider text-[var(--text-4)] font-bold">Credit Balance</p>
                      <p className="text-xl font-black text-emerald-600">RM {(customer.creditBalance ?? 0).toFixed(2)}</p>
                    </div>
                    <button
                      onClick={handleReset}
                      className="p-2.5 rounded-xl hover:bg-[var(--hover-bg)] text-[var(--text-4)] cursor-pointer"
                      title="Search Another Customer"
                    >
                      <RefreshCw size={18} />
                    </button>
                  </div>
                </div>

                {/* Tickets Status Box */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-black text-lg text-[var(--text-1)] flex items-center gap-2">
                      <Sparkles size={20} className="text-amber-500" /> Available Lucky Draw Spins
                    </h3>
                    <span
                      className={`px-4 py-1.5 rounded-full font-black text-sm border shadow-xs ${
                        totalTickets > 0
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-300'
                          : 'bg-gray-100 text-gray-400 border-gray-200'
                      }`}
                    >
                      🎟️ {totalTickets} Total Spin Chance{totalTickets === 1 ? '' : 's'}
                    </span>
                  </div>

                  {ticketPools.length > 0 ? (
                    <div className="space-y-4">
                      <p className="text-xs text-[var(--text-4)] font-medium">
                        Customer has tickets for the following package pools. Select a pool to launch its lucky draw wheel:
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {ticketPools.map((pool, idx) => (
                          <div
                            key={pool.topUpTierId || `pool-${idx}`}
                            className="bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent rounded-2xl border border-amber-500/30 p-5 flex flex-col justify-between shadow-sm hover:border-amber-500 transition-all group"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center text-2xl shadow-md group-hover:scale-105 transition-transform">
                                  🎡
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-lg text-[var(--text-1)]">
                                      {pool.packageName}
                                    </span>
                                  </div>
                                  {pool.packagePrice > 0 && (
                                    <p className="text-xs font-semibold text-amber-600">
                                      Package Price: RM {pool.packagePrice.toFixed(2)}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-300 text-xs font-black shrink-0">
                                🎟️ {pool.totalTickets} ticket{pool.totalTickets === 1 ? '' : 's'}
                              </span>
                            </div>

                            <button
                              onClick={() => {
                                setSelectedPool(pool);
                                setActiveSpinModal(true);
                              }}
                              className="mt-5 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
                            >
                              <Play size={18} className="fill-white" />
                              Spin {pool.packageName} Wheel
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[var(--hover-bg)] rounded-2xl border border-[var(--border-subtle)] p-8 text-center space-y-2">
                      <div className="w-12 h-12 rounded-xl bg-gray-200 text-gray-400 flex items-center justify-center mx-auto text-xl font-bold">
                        🎟️
                      </div>
                      <p className="font-bold text-[var(--text-2)] text-base">No Spin Chances Available</p>
                      <p className="text-xs text-[var(--text-4)]">Customer must top up eligible package to receive lucky draw spin tickets.</p>
                    </div>
                  )}
                </div>

                {/* Won Item Prizes Section */}
                {memberPrizes.length > 0 && (
                  <div className="pt-6 border-t border-[var(--border-subtle)] space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-lg text-[var(--text-1)] flex items-center gap-2">
                        <Gift size={20} className="text-emerald-500" /> Won Item Prizes & Vouchers
                      </h3>
                      <span className="text-xs text-[var(--text-4)] font-medium">
                        {memberPrizes.filter((p) => !p.isRedeemed).length} Unclaimed of {memberPrizes.length} Total
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--hover-bg)]">
                      {memberPrizes.map((p) => (
                        <div
                          key={p.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-surface)] transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-base text-[var(--text-1)]">
                                {p.prizeLabel}
                              </span>
                              {p.claimCode && (
                                <span className="font-mono font-bold text-xs bg-amber-500/10 text-amber-800 px-2.5 py-0.5 rounded-lg border border-amber-300">
                                  {p.claimCode}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                  p.isRedeemed
                                    ? 'bg-red-50 text-red-600 border-red-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                }`}
                              >
                                {p.isRedeemed ? '✓ Redeemed' : '🟢 Ready for Claim'}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-4)]">
                              Won on {new Date(p.createdAt).toLocaleDateString()}
                              {p.packageName ? ` · Pool: ${p.packageName}` : ''}
                              {p.isRedeemed && p.redeemedBy ? ` · Handed out by ${p.redeemedBy}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {p.claimCode && (
                              <button
                                onClick={async () => {
                                  const ok = await copyToClipboard(p.claimCode!);
                                  if (ok) {
                                    setCopiedCode(p.claimCode!);
                                    setTimeout(() => setCopiedCode(null), 2000);
                                  }
                                }}
                                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center gap-1.5 ${
                                  copiedCode === p.claimCode
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                    : 'bg-[var(--bg-surface)] hover:bg-[var(--border-default)] text-[var(--text-3)] border-[var(--border-subtle)]'
                                }`}
                                title="Copy Voucher Code"
                              >
                                {copiedCode === p.claimCode ? <Check size={14} /> : <Copy size={14} />}
                                <span>{copiedCode === p.claimCode ? 'Copied' : 'Copy'}</span>
                              </button>
                            )}

                            {!p.isRedeemed ? (
                              <button
                                onClick={() => setSelectedClaimForRedeem(p)}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1.5"
                              >
                                <CheckCircle2 size={15} />
                                <span>Redeem Item</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedClaimForRedeem(p)}
                                className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-4)] hover:text-[var(--text-2)] font-semibold text-xs border border-[var(--border-subtle)] cursor-pointer"
                              >
                                View Info
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-12 text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-[var(--hover-bg)] flex items-center justify-center mx-auto text-amber-500">
                  <User size={32} />
                </div>
                <h3 className="font-bold text-lg text-[var(--text-2)]">No Customer Selected</h3>
                <p className="text-sm text-[var(--text-4)] max-w-sm mx-auto">
                  Enter customer's phone number above to check available spin chances and launch the spin wheel!
                </p>
              </div>
            )}
          </>
        )}

        {/* ─── TAB 2: VOUCHER REDEMPTION & MASTER LISTING ─── */}
        {activeTab === 'redeem' && (
          <div className="space-y-6">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Total Prize Vouchers</p>
                  <p className="text-2xl font-black text-[var(--text-1)] mt-1">{summaryTotal}</p>
                  <p className="text-xs text-[var(--text-4)] mt-0.5">Item prizes won from spin wheel</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Ticket size={24} />
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] rounded-2xl border border-emerald-500/30 p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Ready for Claim</p>
                  <p className="text-2xl font-black text-emerald-600 mt-1">{summaryPending}</p>
                  <p className="text-xs text-[var(--text-4)] mt-0.5">Unclaimed item vouchers</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <Gift size={24} />
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Already Redeemed</p>
                  <p className="text-2xl font-black text-[var(--text-1)] mt-1">{summaryRedeemed}</p>
                  <p className="text-xs text-[var(--text-4)] mt-0.5">Claimed prizes at counter</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                  <CheckCircle2 size={24} />
                </div>
              </div>
            </div>

            {/* Voucher Code Quick Verification Card */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-4)] flex items-center gap-1.5">
                    <Ticket size={14} className="text-emerald-500" /> Fast Voucher Code Verification
                  </p>
                  <p className="text-xs text-[var(--text-4)] mt-0.5">
                    Enter customer's 6-character voucher code from WhatsApp (e.g. CLM-8K4N2P) to verify or claim immediately
                  </p>
                </div>
                {verifiedClaim && (
                  <button
                    onClick={() => {
                      setVerifiedClaim(null);
                      setVoucherCode('');
                    }}
                    className="text-xs font-bold text-[var(--text-4)] hover:text-[var(--text-2)] flex items-center gap-1 cursor-pointer"
                  >
                    <X size={14} /> Clear Result
                  </button>
                )}
              </div>

              <div className="flex gap-2 items-center">
                <input
                  ref={voucherRef}
                  type="text"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleVoucherLookup()}
                  placeholder="CLM-XXXXXX"
                  className="flex-1 px-4 py-3 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] font-mono text-lg font-black text-[var(--text-1)] uppercase tracking-wider focus:outline-none focus:border-emerald-500 transition-colors"
                />
                <button
                  onClick={handleVoucherLookup}
                  disabled={!voucherCode.trim() || claimLookupLoading}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-sm flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-md shrink-0"
                >
                  {claimLookupLoading ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />} Verify Code
                </button>
              </div>

              {claimLookupError && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">
                  <AlertCircle size={16} className="shrink-0" />
                  {claimLookupError}
                </div>
              )}

              {/* Verified Result Card in-place */}
              {verifiedClaim && (
                <div className="mt-4 p-5 rounded-2xl border border-emerald-500/40 bg-emerald-50/20 space-y-4 animate-scale-up">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-500/20 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center text-2xl shadow-xs">
                        🎁
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                          Verified Item Prize
                        </span>
                        <h3 className="text-xl font-black text-[var(--text-1)]">
                          {verifiedClaim.prizeLabel}
                        </h3>
                        {verifiedClaim.packageName && (
                          <span className="inline-block mt-0.5 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            🎰 {verifiedClaim.packageName} Pool
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full font-black text-xs border ${
                          verifiedClaim.isRedeemed
                            ? 'bg-red-50 text-red-600 border-red-200'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-300'
                        }`}
                      >
                        {verifiedClaim.isRedeemed ? '❌ Already Redeemed' : '🟢 Ready for Claim'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                      <span className="text-[var(--text-4)] flex items-center gap-1 font-semibold">
                        <User size={12} /> Winner Customer:
                      </span>
                      <p className="text-sm font-bold text-[var(--text-1)]">
                        {verifiedClaim.memberName || 'Valued Customer'}
                      </p>
                      <p className="font-mono text-[var(--text-3)]">{verifiedClaim.memberPhone || '—'}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                      <span className="text-[var(--text-4)] flex items-center gap-1 font-semibold">
                        <Calendar size={12} /> Won On:
                      </span>
                      <p className="text-sm font-bold text-[var(--text-1)]">
                        {formatDate(verifiedClaim.createdAt)}
                      </p>
                      <p className="font-mono text-[var(--text-3)]">Ref: {verifiedClaim.topUpRefNo || '—'}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                      <span className="text-[var(--text-4)] flex items-center gap-1 font-semibold">
                        <Tag size={12} /> Voucher Code:
                      </span>
                      <p className="font-mono text-base font-black text-amber-700">
                        {verifiedClaim.claimCode}
                      </p>
                    </div>
                  </div>

                  {verifiedClaim.isRedeemed ? (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1 text-xs">
                      <p className="font-bold text-red-900 flex items-center gap-1.5 text-sm">
                        <AlertCircle size={16} className="text-red-600" />
                        Prize already redeemed on {formatDate(verifiedClaim.redeemedAt)}
                      </p>
                      {verifiedClaim.redeemedBy && (
                        <p className="text-red-700">
                          <strong>Redeemed by:</strong> {verifiedClaim.redeemedBy}
                        </p>
                      )}
                      {verifiedClaim.remarks && (
                        <p className="text-red-700">
                          <strong>Remarks:</strong> {verifiedClaim.remarks}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="pt-1">
                      <button
                        onClick={() => setSelectedClaimForRedeem(verifiedClaim)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-sm transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 size={18} />
                        <span>Confirm Out / Redeem Prize Item</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ─── Voucher Redemption Master Listing Table ─── */}
            <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-sm overflow-hidden space-y-4 p-5">
              {/* Table Header & Controls */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                    <Gift size={18} />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-[var(--text-1)] flex items-center gap-2">
                      Voucher Redemption Master Listing
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--hover-bg)] text-[var(--text-3)] border border-[var(--border-subtle)]">
                        {totalClaims} record{totalClaims === 1 ? '' : 's'}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--text-4)]">
                      Comprehensive log of all customer won prize vouchers and counter redemption statuses
                    </p>
                  </div>
                </div>

                {/* Status Filter Buttons */}
                <div className="inline-flex rounded-xl bg-[var(--hover-bg)] p-1 border border-[var(--border-subtle)] self-start md:self-auto shrink-0">
                  <button
                    onClick={() => {
                      setClaimStatus('all');
                      setClaimPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      claimStatus === 'all'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-1)] shadow-xs'
                        : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                    }`}
                  >
                    All ({summaryTotal})
                  </button>
                  <button
                    onClick={() => {
                      setClaimStatus('pending');
                      setClaimPage(1);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      claimStatus === 'pending'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-emerald-600 hover:text-emerald-700'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Ready for Claim ({summaryPending})
                  </button>
                  <button
                    onClick={() => {
                      setClaimStatus('redeemed');
                      setClaimPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      claimStatus === 'redeemed'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-1)] shadow-xs'
                        : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                    }`}
                  >
                    Redeemed ({summaryRedeemed})
                  </button>
                </div>
              </div>

              {/* Search & Actions Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-4)]" />
                  <input
                    type="text"
                    value={claimSearch}
                    onChange={(e) => setClaimSearch(e.target.value)}
                    placeholder="Search voucher code (CLM-...), customer phone, name, prize..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-1)] placeholder-[var(--text-4)] focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  {claimSearch && (
                    <button
                      onClick={() => setClaimSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-4)] hover:text-[var(--text-2)] cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <select
                    value={claimPageSize}
                    onChange={(e) => {
                      setClaimPageSize(Number(e.target.value));
                      setClaimPage(1);
                    }}
                    className="px-2.5 py-2 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-2)] focus:outline-none cursor-pointer"
                  >
                    <option value={10}>10 / page</option>
                    <option value={20}>20 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>

                  <button
                    onClick={() => refetchClaims()}
                    disabled={claimsFetching}
                    className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--hover-bg)] text-[var(--text-3)] transition-colors cursor-pointer"
                    title="Refresh List"
                  >
                    <RefreshCw size={16} className={claimsFetching ? 'animate-spin text-emerald-600' : ''} />
                  </button>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--hover-bg)] border-b border-[var(--border-subtle)]">
                    <tr>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Voucher Code
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Prize Item
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Winner Customer
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Won Date & Ref
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Status
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px]">
                        Redemption Info
                      </th>
                      <th className="py-3 px-4 font-bold uppercase tracking-wider text-[var(--text-4)] text-[10px] text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {claimsLoading ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-[var(--text-4)]">
                          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-emerald-600" />
                          <span>Loading voucher redemption records...</span>
                        </td>
                      </tr>
                    ) : claimsList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-[var(--text-4)]">
                          <Ticket size={28} className="mx-auto mb-2 opacity-30 text-emerald-600" />
                          <p className="font-bold text-[var(--text-2)] text-sm">No Voucher Records Found</p>
                          <p className="text-xs text-[var(--text-4)] mt-1">
                            {debouncedSearch
                              ? `No vouchers match "${debouncedSearch}". Try clearing your search filter.`
                              : claimStatus !== 'all'
                              ? `No ${claimStatus} vouchers found.`
                              : 'No item prize vouchers have been won yet.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      claimsList.map((claim) => (
                        <tr
                          key={claim.id}
                          className="hover:bg-[var(--hover-bg)] transition-colors group"
                        >
                          {/* Voucher Code */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-black text-xs text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 tracking-wider">
                                {claim.claimCode}
                              </span>
                              <button
                                onClick={() => {
                                  if (claim.claimCode) {
                                    copyToClipboard(claim.claimCode).then(() => {
                                      setCopiedCode(claim.claimCode!);
                                      setTimeout(() => setCopiedCode(null), 2000);
                                    });
                                  }
                                }}
                                className="p-1 rounded-md text-[var(--text-4)] hover:text-amber-700 hover:bg-amber-100/50 transition-colors cursor-pointer"
                                title="Copy voucher code"
                              >
                                {copiedCode === claim.claimCode ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* Prize Item */}
                          <td className="py-3 px-4">
                            <div className="font-bold text-[var(--text-1)] text-xs flex items-center gap-1.5">
                              <span>🎁</span>
                              <span>{claim.prizeLabel}</span>
                            </div>
                            {claim.packageName && (
                              <span className="inline-block mt-0.5 text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                🎰 {claim.packageName}
                              </span>
                            )}
                          </td>

                          {/* Winner Customer */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-[var(--text-1)]">
                              {claim.memberName || 'Valued Member'}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-3)] mt-0.5">
                              {claim.memberPhone || '—'}
                            </p>
                          </td>

                          {/* Won Date & Ref */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="text-[var(--text-2)]">{formatDate(claim.createdAt)}</p>
                            {claim.topUpRefNo && (
                              <p className="font-mono text-[10px] text-[var(--text-4)] mt-0.5">
                                Ref: {claim.topUpRefNo}
                              </p>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {claim.isRedeemed ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-600 border border-gray-200">
                                <CheckCircle2 size={12} className="text-gray-500" /> Redeemed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Ready for Claim
                              </span>
                            )}
                          </td>

                          {/* Redemption Info */}
                          <td className="py-3 px-4">
                            {claim.isRedeemed ? (
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-medium text-[var(--text-2)]">
                                  {formatDate(claim.redeemedAt)}
                                </p>
                                <p className="text-[10px] text-[var(--text-4)]">
                                  By: {claim.redeemedBy || 'Staff'}
                                </p>
                                {claim.remarks && (
                                  <p
                                    className="text-[10px] text-amber-700 italic truncate max-w-[140px]"
                                    title={claim.remarks}
                                  >
                                    Note: {claim.remarks}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-[var(--text-4)] text-[11px] font-mono">—</span>
                            )}
                          </td>

                          {/* Action Button */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {claim.isRedeemed ? (
                              <button
                                onClick={() => setVerifiedClaim(claim)}
                                className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--hover-bg)] text-[var(--text-3)] text-xs font-medium transition-colors cursor-pointer"
                              >
                                View Info
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedClaimForRedeem(claim)}
                                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                              >
                                <CheckCircle2 size={13} /> Redeem
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-[var(--text-3)]">
                  <div>
                    Showing {(claimPage - 1) * claimPageSize + 1} to{' '}
                    {Math.min(claimPage * claimPageSize, totalClaims)} of {totalClaims} vouchers
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setClaimPage((p) => Math.max(1, p - 1))}
                      disabled={claimPage <= 1 || claimsLoading}
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--hover-bg)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      title="Previous Page"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    <span className="px-3 py-1 font-bold text-[var(--text-1)]">
                      Page {claimPage} of {totalPages}
                    </span>

                    <button
                      onClick={() => setClaimPage((p) => Math.min(totalPages, p + 1))}
                      disabled={claimPage >= totalPages || claimsLoading}
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--hover-bg)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      title="Next Page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Wheel Modal */}
      {activeSpinModal && customer && selectedPool && (
        <InteractiveSpinWheelModal
          phone={customer.phone}
          customerName={`${customer.firstName} ${customer.lastName ?? ''}`.trim()}
          topUpTierId={selectedPool.topUpTierId}
          packageName={selectedPool.packageName}
          initialTickets={selectedPool.totalTickets}
          onClose={() => {
            setActiveSpinModal(false);
            setSelectedPool(null);
          }}
          onSpinComplete={(result) => {
            handleSpinSuccess(result);
          }}
        />
      )}

      {/* Confirm Redemption Modal */}
      {selectedClaimForRedeem && (
        <RedeemItemModal
          claim={selectedClaimForRedeem}
          onClose={() => setSelectedClaimForRedeem(null)}
          onSuccess={(updated) => {
            if (verifiedClaim && verifiedClaim.id === updated.id) {
              setVerifiedClaim(updated);
            }
            refetchMemberPrizes();
            refetchClaims();
            queryClient.invalidateQueries({ queryKey: ['voucher-claims-master'] });
            queryClient.invalidateQueries({ queryKey: ['spin-history'] });
          }}
        />
      )}
    </div>
  );
}
