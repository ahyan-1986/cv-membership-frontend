import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ticket,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  User,
  Phone,
  Calendar,
  AlertCircle,
  Copy,
  Check,
  Sparkles,
  QrCode,
  Tag,
  Gift,
  ArrowRight,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  MessageSquare,
  X,
  FileText,
  BadgeAlert,
  SlidersHorizontal,
  ArrowUpDown,
  Cake,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { spinApi, type ClaimItemRecord, type AssignVoucherRequest, type CustomerVoucherSummary, type SpinPrize } from '@/api/spin';
import { creditApi, type CustomerLookupResponse } from '@/api/credit';
import { membersApi } from '@/api/members';
import type { ProjectMember } from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { getApiErrorMessage } from '@/lib/apiError';
import { copyToClipboard as robustCopyToClipboard } from '@/utils/clipboard';
import RedeemItemModal from '@/components/spin/RedeemItemModal';
import { updateClaimInCache } from '@/utils/spinCache';

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(s: string | null | undefined) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtShortDate(s: string | null | undefined) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtMYR(n: number | undefined) {
  if (n === undefined || n === null) return 'RM 0.00';
  return `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function VouchersPage() {
  const { activeProject } = useProject();
  const projectId = activeProject?.id;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // ── Filters & Search ────────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'expiring' | 'redeemed' | 'expired'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'MANUAL' | 'SPIN' | 'BIRTHDAY'>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'expires_at'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [memberIdFilter, setMemberIdFilter] = useState<string>('');
  const [memberFilterName, setMemberFilterName] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const handleToggleExpirySort = () => {
    if (sortBy !== 'expires_at') {
      setSortBy('expires_at');
      setSortOrder('asc'); // earliest expiring first
    } else if (sortOrder === 'asc') {
      setSortOrder('desc'); // latest expiring first
    } else {
      setSortBy('created_at');
      setSortOrder('desc'); // reset to default
    }
    setPage(1);
  };

  // Handle URL search params on mount
  useEffect(() => {
    const urlMemberId = searchParams.get('memberId');
    const urlMemberName = searchParams.get('memberName');
    const urlAction = searchParams.get('action');
    const urlPhone = searchParams.get('phone');

    if (urlMemberId) {
      setMemberIdFilter(urlMemberId);
      if (urlMemberName) setMemberFilterName(urlMemberName);
    }
    if (urlAction === 'assign') {
      setShowAssignModal(true);
      if (urlPhone) setAssignPhone(urlPhone);
    }
  }, [searchParams]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // ── Modals State ────────────────────────────────────────────────────────────
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [portfolioMemberId, setPortfolioMemberId] = useState<string | null>(null);
  const [portfolioFilter, setPortfolioFilter] = useState<'active' | 'redeemed' | 'all'>('active');
  const [selectedClaimForRedeem, setSelectedClaimForRedeem] = useState<ClaimItemRecord | null>(null);

  // Assign Voucher Form - Member Lookup & Typeahead
  const [memberSearchQ, setMemberSearchQ] = useState('');
  const [debouncedMemberQ, setDebouncedMemberQ] = useState('');
  const [showMemberSuggestions, setShowMemberSuggestions] = useState(false);
  const [selectedMember, setSelectedMember] = useState<ProjectMember | null>(null);
  const memberSearchBoxRef = useRef<HTMLDivElement>(null);

  const [assignPhone, setAssignPhone] = useState('');
  const [assignCustomer, setAssignCustomer] = useState<CustomerLookupResponse | null>(null);
  const [assignLookupLoading, setAssignLookupLoading] = useState(false);
  const [assignLookupError, setAssignLookupError] = useState('');

  // Assign Voucher Form - Lucky Draw Prize / Item Selection
  const [selectedPrize, setSelectedPrize] = useState<SpinPrize | null>(null);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignType, setAssignType] = useState<'VOUCHER' | 'PHYSICAL' | 'CREDIT'>('VOUCHER');
  const [assignValue, setAssignValue] = useState<number>(0);
  const [assignQuantity, setAssignQuantity] = useState<number>(1);
  const [assignRemarks, setAssignRemarks] = useState('');
  const [assignExpiresAt, setAssignExpiresAt] = useState<string>(() => {
    // Default 30 days ahead
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [assignSendWhatsApp, setAssignSendWhatsApp] = useState(true);

  // Fast Redeem Modal Form
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [redeemLookupLoading, setRedeemLookupLoading] = useState(false);
  const [redeemLookupError, setRedeemLookupError] = useState('');
  const [lookupClaimResult, setLookupClaimResult] = useState<ClaimItemRecord | null>(null);
  const [redeemRemarks, setRedeemRemarks] = useState('');

  // Copied code feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = async (text: string) => {
    if (!text) return;
    const ok = await robustCopyToClipboard(text);
    if (ok) {
      setCopiedCode(text);
      toast(`Copied ${text} to clipboard!`, 'info');
      setTimeout(() => setCopiedCode(null), 2000);
    } else {
      toast('Failed to copy to clipboard', 'error');
    }
  };

  // Debounce member typeahead search query
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedMemberQ(memberSearchQ.trim());
    }, 200);
    return () => clearTimeout(t);
  }, [memberSearchQ]);

  // Query: member suggestions for autocomplete search
  const { data: memberSuggestionsData, isFetching: searchingMembers } = useQuery({
    queryKey: ['member-suggest-assign', projectId, debouncedMemberQ],
    queryFn: () => membersApi.listMembers({ search: debouncedMemberQ, page: 1, pageSize: 8 }),
    enabled: !!projectId && showAssignModal && debouncedMemberQ.length >= 1 && !selectedMember,
    staleTime: 15_000,
  });
  const memberSuggestions: ProjectMember[] = (memberSuggestionsData?.data?.data as any)?.data ?? [];

  // Query: Lucky Draw prizes (for item selection, excluding cash/money)
  const { data: prizesData, isLoading: prizesLoading } = useQuery({
    queryKey: ['spin-prizes-for-assign', projectId],
    queryFn: () => spinApi.listPrizes(),
    enabled: !!projectId,
  });

  const eligibleVoucherPrizes: SpinPrize[] = useMemo(() => {
    const raw: SpinPrize[] = ((prizesData?.data as any)?.data ?? (prizesData?.data as any) ?? []);
    // Exclude money/credits and no_prize
    const filtered = raw.filter((p) => {
      const type = (p.prizeType || '').toUpperCase();
      return (
        p.isActive !== false &&
        type !== 'CREDIT' &&
        type !== 'CREDIT_PCT' &&
        type !== 'CREDITS' &&
        type !== 'PERCENTAGE' &&
        type !== 'NONE' &&
        type !== 'NO_PRIZE'
      );
    });
    // Sort manual vouchers (isManualOnly) first, followed by package merchandise/vouchers
    return filtered.sort((a, b) => {
      if (a.isManualOnly && !b.isManualOnly) return -1;
      if (!a.isManualOnly && b.isManualOnly) return 1;
      return (a.name || a.label || '').localeCompare(b.name || b.label || '');
    });
  }, [prizesData]);

  // Click outside to close member search dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (memberSearchBoxRef.current && !memberSearchBoxRef.current.contains(e.target as Node)) {
        setShowMemberSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Prize selection handler
  const handleSelectPrize = (prize: SpinPrize) => {
    setSelectedPrize(prize);
    const title = prize.label || prize.name || 'Voucher';
    setAssignTitle(title);
    const type = (prize.prizeType || '').toUpperCase();
    const vType = (type === 'PHYSICAL' || type === 'MERCHANDISE') ? 'PHYSICAL' : 'VOUCHER';
    setAssignType(vType);
    setAssignValue(prize.creditAmount || prize.prizeValue || 0);
  };

  // Auto-select first eligible item when modal opens or prizes load
  useEffect(() => {
    if (showAssignModal && !selectedPrize && eligibleVoucherPrizes.length > 0) {
      handleSelectPrize(eligibleVoucherPrizes[0]);
    }
  }, [showAssignModal, eligibleVoucherPrizes, selectedPrize]);

  // Member selection handler
  const handleSelectMember = async (member: ProjectMember) => {
    setSelectedMember(member);
    setShowMemberSuggestions(false);
    setAssignPhone(member.phone || '');
    setMemberSearchQ('');
    setAssignLookupError('');

    if (member.phone) {
      setAssignLookupLoading(true);
      try {
        const res = await creditApi.lookupCustomer(member.phone);
        const data = (res.data as any)?.data ?? res.data;
        setAssignCustomer(data);
      } catch {
        setAssignCustomer({
          id: member.id,
          memberId: member.id,
          phone: member.phone || '',
          firstName: member.firstName || '',
          lastName: member.lastName || '',
          memberNo: member.memberNo || '',
          creditBalance: 0,
          totalTopup: 0,
          totalSpend: 0,
          activeVouchers: 0,
          totalVouchers: 0,
          createdAt: member.createdAt || '',
        });
      } finally {
        setAssignLookupLoading(false);
      }
    } else {
      setAssignCustomer({
        id: member.id,
        memberId: member.id,
        phone: '',
        firstName: member.firstName || '',
        lastName: member.lastName || '',
        memberNo: member.memberNo || '',
        creditBalance: 0,
        totalTopup: 0,
        totalSpend: 0,
        activeVouchers: 0,
        totalVouchers: 0,
        createdAt: member.createdAt || '',
      });
    }
  };

  const handleClearMember = () => {
    setSelectedMember(null);
    setAssignCustomer(null);
    setAssignPhone('');
    setMemberSearchQ('');
    setShowMemberSuggestions(false);
  };

  const resetAssignForm = () => {
    handleClearMember();
    setAssignLookupError('');
    if (eligibleVoucherPrizes.length > 0) {
      handleSelectPrize(eligibleVoucherPrizes[0]);
    } else {
      setSelectedPrize(null);
      setAssignTitle('');
      setAssignType('VOUCHER');
      setAssignValue(0);
    }
    setAssignQuantity(1);
    setAssignRemarks('');
  };

  // ── Query: Master Claims / Vouchers ─────────────────────────────────────────
  const {
    data: claimsQueryData,
    isLoading: claimsLoading,
    isFetching: claimsFetching,
    refetch: refetchClaims,
  } = useQuery({
    queryKey: ['vouchers-master-list', page, pageSize, statusFilter, sourceFilter, sortBy, sortOrder, memberIdFilter, debouncedSearch],
    queryFn: () =>
      spinApi.listClaims({
        page,
        pageSize,
        status: statusFilter,
        source: sourceFilter === 'all' ? undefined : sourceFilter,
        sortBy,
        sortOrder,
        memberId: memberIdFilter || undefined,
        search: debouncedSearch || undefined,
      }),
    enabled: !!projectId,
  });

  const claimsResponse = (claimsQueryData?.data as any)?.data ?? claimsQueryData?.data;
  const claimsList: ClaimItemRecord[] = claimsResponse?.data ?? [];
  const totalClaims = claimsResponse?.totalItems ?? 0;
  const totalPages = claimsResponse?.totalPages ?? 1;
  const summaryTotal = claimsResponse?.totalCount ?? totalClaims;
  const summaryPending = claimsResponse?.pendingCount ?? 0;
  const summaryRedeemed = claimsResponse?.redeemedCount ?? 0;
  const summaryExpiringSoon = claimsResponse?.expiringSoonCount ?? 0;
  const summaryExpired = claimsResponse?.expiredCount ?? 0;

  // ── Query: Customer Portfolio Summary Modal ─────────────────────────────────
  const {
    data: portfolioData,
    isLoading: portfolioLoading,
    refetch: refetchPortfolio,
  } = useQuery({
    queryKey: ['customer-voucher-summary', portfolioMemberId],
    queryFn: () => spinApi.getCustomerVoucherSummary(portfolioMemberId!),
    enabled: !!portfolioMemberId && showPortfolioModal,
  });

  const customerSummary: CustomerVoucherSummary | null = (portfolioData?.data as any)?.data ?? portfolioData?.data ?? null;

  // ── Code Lookup for Fast Redeem Modal ────────────────────────────────────────
  const lookupCodeForRedeem = async (codeToLookup: string) => {
    const clean = codeToLookup.trim().toUpperCase();
    if (!clean) return;
    setRedeemLookupLoading(true);
    setRedeemLookupError('');
    setLookupClaimResult(null);
    try {
      const res = await spinApi.lookupClaim(clean);
      const data = (res.data as any)?.data ?? res.data;
      setLookupClaimResult(data);
    } catch (err: any) {
      setRedeemLookupError(err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Voucher code not found or invalid.');
    } finally {
      setRedeemLookupLoading(false);
    }
  };

  // ── Mutation: Assign Voucher ────────────────────────────────────────────────
  const assignVoucherMutation = useMutation({
    mutationFn: (body: AssignVoucherRequest) => spinApi.assignVoucher(body),
    onSuccess: (res) => {
      toast(`Successfully issued ${assignQuantity} voucher(s) to customer!`, 'success');
      qc.invalidateQueries({ queryKey: ['vouchers-master-list'] });
      qc.invalidateQueries({ queryKey: ['customer-voucher-summary'] });
      qc.invalidateQueries({ queryKey: ['members'] });
      setShowAssignModal(false);
      resetAssignForm();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Failed to assign voucher.';
      toast(msg, 'error');
    },
  });

  // ── Mutation: Redeem Claim ──────────────────────────────────────────────────
  const redeemClaimMutation = useMutation({
    mutationFn: ({ code, remarks }: { code: string; remarks?: string }) =>
      spinApi.redeemClaim(code, { remarks }),
    onSuccess: (res, vars) => {
      const redeemedItem = (res.data as any)?.data ?? res.data ?? { claimCode: vars.code, isRedeemed: true };
      updateClaimInCache(qc, redeemedItem);
      toast(`Voucher [${vars.code}] redeemed successfully!`, 'success');
      qc.invalidateQueries({ queryKey: ['vouchers-master-list'] });
      qc.invalidateQueries({ queryKey: ['customer-voucher-summary'] });
      if (showRedeemModal) {
        setShowRedeemModal(false);
        setLookupClaimResult(null);
        setRedeemCodeInput('');
      }
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Failed to redeem voucher.';
      toast(msg, 'error');
    },
  });

  // ── Mutation: Resend WhatsApp ───────────────────────────────────────────────
  const resendWhatsAppMutation = useMutation({
    mutationFn: (code: string) => spinApi.resendVoucherWhatsApp(code),
    onSuccess: () => {
      toast('WhatsApp voucher confirmation message resent to customer!', 'success');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? err?.response?.data?.message ?? 'Failed to send WhatsApp message.';
      toast(msg, 'error');
    },
  });

  // Open portfolio modal for a member
  const handleOpenPortfolio = (memberId: string) => {
    setPortfolioMemberId(memberId);
    setPortfolioFilter('active');
    setShowPortfolioModal(true);
  };

  const displayedPortfolioVouchers = useMemo(() => {
    if (!customerSummary?.vouchers) return [];
    if (portfolioFilter === 'active') {
      return customerSummary.vouchers.filter((v) => !v.isRedeemed);
    }
    if (portfolioFilter === 'redeemed') {
      return customerSummary.vouchers.filter((v) => v.isRedeemed);
    }
    return customerSummary.vouchers;
  }, [customerSummary?.vouchers, portfolioFilter]);

  return (
    <div className="space-y-6 pb-12">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20">
              <Ticket className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-1)]">Vouchers & Claims Management</h1>
              <p className="text-sm text-[var(--text-3)] mt-0.5">
                Issue manual vouchers, track customer voucher holding status, view claim histories, and perform counter redemptions.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            onClick={() => {
              setRedeemCodeInput('');
              setLookupClaimResult(null);
              setRedeemLookupError('');
              setShowRedeemModal(true);
            }}
            variant="outline"
            className="flex items-center gap-2 border-[var(--border-default)] hover:bg-[var(--hover-bg)]"
          >
            <QrCode className="w-4 h-4 text-emerald-600" />
            <span>Fast Code Redeem</span>
          </Button>

          <Button
            onClick={() => {
              resetAssignForm();
              setShowAssignModal(true);
            }}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Voucher to Member</span>
          </Button>
        </div>
      </div>

      {/* ── KPI Stat Summary Cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Card
          onClick={() => { setStatusFilter('all'); setPage(1); }}
          className={`border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm cursor-pointer hover:shadow-md transition-all ${
            statusFilter === 'all' ? 'ring-2 ring-blue-500 bg-blue-50/20' : ''
          }`}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[var(--text-4)] uppercase tracking-wider">Total Claims</p>
              <p className="text-2xl font-bold text-[var(--text-1)] mt-1">{summaryTotal}</p>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Wheel & manual</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => { setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending'); setPage(1); }}
          className={`border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm border-l-4 border-l-emerald-500 cursor-pointer hover:shadow-md transition-all ${
            statusFilter === 'pending' ? 'ring-2 ring-emerald-500 bg-emerald-50/30' : ''
          }`}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Active & Ready</p>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{summaryPending}</p>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Valid vouchers</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => {
            if (statusFilter === 'expiring') {
              setStatusFilter('all');
            } else {
              setStatusFilter('expiring');
              setSortBy('expires_at');
              setSortOrder('asc');
            }
            setPage(1);
          }}
          className={`border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm border-l-4 border-l-amber-500 cursor-pointer hover:shadow-md transition-all ${
            statusFilter === 'expiring' ? 'ring-2 ring-amber-500 bg-amber-50/40 dark:bg-amber-950/20' : ''
          }`}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Expiring Soon</p>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                  ≤ 7d
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{summaryExpiringSoon}</p>
                {summaryExpiringSoon > 0 && (
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Click to view</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => { setStatusFilter(statusFilter === 'redeemed' ? 'all' : 'redeemed'); setPage(1); }}
          className={`border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm cursor-pointer hover:shadow-md transition-all ${
            statusFilter === 'redeemed' ? 'ring-2 ring-gray-500 bg-gray-50/50' : ''
          }`}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[var(--text-4)] uppercase tracking-wider">Total Redeemed</p>
              <p className="text-2xl font-bold text-[var(--text-1)] mt-1">{summaryRedeemed}</p>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Claimed at counter</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 text-[var(--text-3)] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => { setSourceFilter(sourceFilter === 'MANUAL' ? 'all' : 'MANUAL'); setPage(1); }}
          className={`border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm cursor-pointer hover:shadow-md transition-all ${
            sourceFilter === 'MANUAL' ? 'ring-2 ring-purple-500 bg-purple-50/30' : ''
          }`}
        >
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wider">Manual Issuance</p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                {claimsList.filter(c => c.source === 'MANUAL').length}
                <span className="text-xs font-normal text-[var(--text-4)] ml-1">in view</span>
              </p>
              <p className="text-xs text-[var(--text-4)] mt-0.5">Staff assigned</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Toolbar: Filters & Search ─────────────────────────────────────── */}
      <Card className="border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Bar */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-4)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by customer phone, name, voucher code (VCH-...), or title..."
                className="w-full pl-10 pr-4 py-2 rounded-xl text-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] placeholder-[var(--text-4)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-4)] hover:text-[var(--text-2)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Status Filter */}
              <div className="flex items-center rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border-default)] text-xs font-medium flex-wrap">
                <button
                  onClick={() => { setStatusFilter('all'); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-[var(--bg-surface)] font-bold text-[var(--text-1)] shadow-xs'
                      : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
                  }`}
                >
                  All Status
                </button>
                <button
                  onClick={() => { setStatusFilter('pending'); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    statusFilter === 'pending'
                      ? 'bg-emerald-500 text-white font-bold shadow-xs'
                      : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
                  }`}
                >
                  Active ({summaryPending})
                </button>
                <button
                  onClick={() => {
                    if (statusFilter === 'expiring') {
                      setStatusFilter('all');
                    } else {
                      setStatusFilter('expiring');
                      setSortBy('expires_at');
                      setSortOrder('asc');
                    }
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === 'expiring'
                      ? 'bg-amber-500 text-white font-bold shadow-xs'
                      : 'text-amber-700 dark:text-amber-400 hover:text-amber-800'
                  }`}
                >
                  <span>Expiring Soon</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    statusFilter === 'expiring' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60'
                  }`}>
                    {summaryExpiringSoon}
                  </span>
                </button>
                <button
                  onClick={() => { setStatusFilter('redeemed'); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    statusFilter === 'redeemed'
                      ? 'bg-gray-700 text-white font-bold shadow-xs'
                      : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
                  }`}
                >
                  Redeemed
                </button>
                {summaryExpired > 0 && (
                  <button
                    onClick={() => { setStatusFilter('expired'); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      statusFilter === 'expired'
                        ? 'bg-red-600 text-white font-bold shadow-xs'
                        : 'text-red-600 hover:text-red-700'
                    }`}
                  >
                    Expired ({summaryExpired})
                  </button>
                )}
              </div>

              {/* Sort Dropdown */}
              <select
                value={`${sortBy}_${sortOrder}`}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'expires_at_asc') {
                    setSortBy('expires_at');
                    setSortOrder('asc');
                  } else if (val === 'expires_at_desc') {
                    setSortBy('expires_at');
                    setSortOrder('desc');
                  } else if (val === 'created_at_asc') {
                    setSortBy('created_at');
                    setSortOrder('asc');
                  } else {
                    setSortBy('created_at');
                    setSortOrder('desc');
                  }
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                title="Sort voucher order"
              >
                <option value="created_at_desc">📅 Issued: Newest First</option>
                <option value="created_at_asc">📅 Issued: Oldest First</option>
                <option value="expires_at_asc">⏳ Expiry: Expiring Soonest First</option>
                <option value="expires_at_desc">⏳ Expiry: Expiring Latest First</option>
              </select>

              {/* Source Filter */}
              <select
                value={sourceFilter}
                onChange={(e) => { setSourceFilter(e.target.value as any); setPage(1); }}
                className="px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="all">All Sources</option>
                <option value="MANUAL">Manual Admin Assigned</option>
                <option value="SPIN">Lucky Draw Spin</option>
                <option value="BIRTHDAY">🎂 Birthday Voucher</option>
              </select>

              {/* Refresh Button */}
              <Button
                onClick={() => refetchClaims()}
                variant="outline"
                size="sm"
                className="p-2 border-[var(--border-default)] hover:bg-[var(--hover-bg)]"
                title="Refresh list"
              >
                <RefreshCw className={`w-4 h-4 text-[var(--text-3)] ${claimsFetching ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          {/* Active Filter Pill (if filtering by customer) */}
          {memberIdFilter && (
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[var(--text-4)]">Filtered by Customer:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 font-semibold border border-emerald-200">
                <User className="w-3 h-3" />
                <span>{memberFilterName || memberIdFilter}</span>
                <button
                  onClick={() => {
                    setMemberIdFilter('');
                    setMemberFilterName('');
                    searchParams.delete('memberId');
                    searchParams.delete('memberName');
                    setSearchParams(searchParams);
                  }}
                  className="hover:text-emerald-900 cursor-pointer ml-1"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Claims / Vouchers Table ─────────────────────────────────────── */}
      <Card className="border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-3)] text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">Voucher Code</th>
                <th className="py-3.5 px-4">Title & Details</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Source</th>
                <th
                  onClick={handleToggleExpirySort}
                  className="py-3.5 px-4 cursor-pointer select-none group/th hover:bg-[var(--hover-bg)] transition-colors"
                  title="Click to sort by expiry date (soonest / latest)"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Issued & Expiry</span>
                    {sortBy === 'expires_at' ? (
                      sortOrder === 'asc' ? (
                        <span className="inline-flex items-center text-amber-700 dark:text-amber-300 font-bold text-[10px] bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-300">
                          ⏳ Soonest ↑
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-amber-700 dark:text-amber-300 font-bold text-[10px] bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-300">
                          ⏳ Latest ↓
                        </span>
                      )
                    ) : (
                      <span className="text-[var(--text-4)] opacity-50 group-hover/th:opacity-100 transition-opacity">
                        <ArrowUpDown className="w-3.5 h-3.5 inline" />
                      </span>
                    )}
                  </div>
                </th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {claimsLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[var(--text-4)]">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                        <span>Loading vouchers & claims...</span>
                      </td>
                    </tr>
                  ) : claimsList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[var(--text-4)]">
                        <Ticket className="w-10 h-10 mx-auto mb-2 text-[var(--text-4)] opacity-40" />
                        <p className="font-semibold text-base text-[var(--text-2)]">No vouchers found</p>
                        <p className="text-xs text-[var(--text-4)] mt-1">
                          {debouncedSearch || statusFilter !== 'all' || sourceFilter !== 'all' || memberIdFilter
                            ? 'Try clearing your filters or search terms.'
                            : 'Click "Assign Voucher to Member" above to issue your first voucher!'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    claimsList.map((claim) => {
                      const now = new Date();
                      const expDate = claim.expiresAt ? new Date(claim.expiresAt) : null;
                      const isExpired = expDate ? expDate < now : false;
                      const diffDays = expDate ? Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;
                      const isExpiringSoon = !claim.isRedeemed && expDate && !isExpired && diffDays !== null && diffDays <= 7;
                      const isManual = claim.source === 'MANUAL';
                      const isBirthday = claim.source === 'BIRTHDAY';
                      const isNotStarted = !claim.isRedeemed && !!claim.validFrom && new Date(claim.validFrom) > now;

                      return (
                        <tr key={claim.id} className="hover:bg-[var(--hover-bg)] transition-colors group">
                          {/* Code */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-sm font-bold tracking-wider text-[var(--text-1)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded border border-[var(--border-default)]">
                                {claim.claimCode}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyToClipboard(claim.claimCode || '');
                                }}
                                className="p-1 rounded text-[var(--text-4)] hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                                title="Copy voucher code"
                              >
                                {copiedCode === claim.claimCode ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* Title & Details */}
                          <td className="py-3.5 px-4">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[var(--text-1)]">{claim.prizeLabel}</span>
                                {claim.creditAmount > 0 && (
                                  <span className="px-1.5 py-0.2 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200">
                                    {fmtMYR(claim.creditAmount)}
                                  </span>
                                )}
                                {claim.minSpend !== undefined && claim.minSpend > 0 && (
                                  <span className="px-1.5 py-0.2 rounded text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200" title="Minimum spend required">
                                    Min {fmtMYR(claim.minSpend)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-xs text-[var(--text-4)]">
                                <span className="uppercase text-[10px] font-mono tracking-wide px-1.5 py-0.5 bg-[var(--bg-subtle)] rounded">
                                  {claim.prizeType}
                                </span>
                                {claim.remarks && (
                                  <span className="truncate max-w-[200px]" title={claim.remarks}>
                                    Note: {claim.remarks}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Customer */}
                          <td className="py-3.5 px-4">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-sm text-[var(--text-1)]">
                                  {claim.memberName || 'Customer'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="font-mono text-xs text-emerald-600 font-medium">
                                  {claim.memberPhone || '—'}
                                </span>
                                {claim.projectMemberId && (
                                  <button
                                    onClick={() => handleOpenPortfolio(claim.projectMemberId)}
                                    className="text-[11px] text-blue-600 hover:text-blue-700 underline font-medium cursor-pointer"
                                  >
                                    View Holdings
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Source */}
                          <td className="py-3.5 px-4">
                            {isBirthday ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-400 border border-pink-200">
                                  <Cake className="w-3 h-3 text-pink-500" />
                                  Birthday Voucher
                                </span>
                                {claim.assignedBy && (
                                  <p className="text-[11px] text-[var(--text-4)] mt-0.5">by {claim.assignedBy}</p>
                                )}
                              </div>
                            ) : isManual ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-400 border border-purple-200">
                                  <Gift className="w-3 h-3" />
                                  Manual Assign
                                </span>
                                {claim.assignedBy && (
                                  <p className="text-[11px] text-[var(--text-4)] mt-0.5">by {claim.assignedBy}</p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200">
                                  <Sparkles className="w-3 h-3" />
                                  Lucky Draw
                                </span>
                                {claim.packageName && (
                                  <p className="text-[11px] text-[var(--text-4)] mt-0.5">{claim.packageName}</p>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Issued & Expiry */}
                          <td className="py-3.5 px-4">
                            <div>
                              <p className="text-xs text-[var(--text-2)]">{fmtShortDate(claim.createdAt)}</p>
                              {claim.validFrom && (
                                <p className="text-[11px] text-blue-600 font-medium mt-0.5">
                                  From: {fmtShortDate(claim.validFrom)}
                                </p>
                              )}
                              {claim.expiresAt ? (
                                isExpired && !claim.isRedeemed ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 px-1.5 py-0.2 rounded mt-0.5">
                                    Exp: {fmtShortDate(claim.expiresAt)} (Expired)
                                  </span>
                                ) : isExpiringSoon ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 border border-amber-300 px-1.5 py-0.2 rounded mt-0.5">
                                    <Clock className="w-3 h-3 text-amber-600 shrink-0 inline" />
                                    Exp: {fmtShortDate(claim.expiresAt)} ({diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : `${diffDays}d left`})
                                  </span>
                                ) : (
                                  <p className="text-[11px] text-[var(--text-4)] mt-0.5">
                                    Exp: {fmtShortDate(claim.expiresAt)}
                                  </p>
                                )
                              ) : (
                                <p className="text-[11px] text-[var(--text-4)] mt-0.5">No Expiry</p>
                              )}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4">
                            {claim.isRedeemed ? (
                              <div>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                  <Check className="w-3 h-3 text-gray-500" />
                                  Redeemed
                                </span>
                                {claim.redeemedAt && (
                                  <p className="text-[11px] text-[var(--text-4)] mt-0.5">
                                    {fmtShortDate(claim.redeemedAt)} {claim.redeemedBy ? `by ${claim.redeemedBy}` : ''}
                                  </p>
                                )}
                              </div>
                            ) : isExpired ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400">
                                <XCircle className="w-3 h-3" />
                                Expired
                              </span>
                            ) : isNotStarted ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                Starts {fmtShortDate(claim.validFrom)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                Active / Ready
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {!claim.isRedeemed && (
                                <>
                                  {!isExpired && !isNotStarted ? (
                                    <Button
                                      size="sm"
                                      onClick={() => setSelectedClaimForRedeem(claim)}
                                      className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                                    >
                                      Redeem
                                    </Button>
                                  ) : isNotStarted ? (
                                    <span className="inline-flex items-center text-[11px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-1 rounded-md" title={`Voucher becomes redeemable on ${fmtShortDate(claim.validFrom)}`}>
                                      Starts {fmtShortDate(claim.validFrom)}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center text-[11px] font-semibold text-red-600 bg-red-50 dark:bg-red-950/40 border border-red-200 px-2 py-1 rounded-md">
                                      Expired
                                    </span>
                                  )}

                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      if (claim.claimCode) {
                                        resendWhatsAppMutation.mutate(claim.claimCode);
                                      }
                                    }}
                                    disabled={resendWhatsAppMutation.isPending}
                                    className="h-8 px-2 text-xs border-[var(--border-default)] hover:bg-[var(--hover-bg)]"
                                    title="Resend WhatsApp voucher confirmation"
                                  >
                                    <Send className="w-3 h-3 text-emerald-600" />
                                  </Button>
                                </>
                              )}

                              {claim.projectMemberId && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleOpenPortfolio(claim.projectMemberId)}
                                  className="h-8 px-2 text-xs text-[var(--text-3)] hover:text-[var(--text-1)]"
                                  title="View customer all vouchers"
                                >
                                  <User className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-3)]">
                <div>
                  Showing page <span className="font-bold text-[var(--text-1)]">{page}</span> of{' '}
                  <span className="font-bold text-[var(--text-1)]">{totalPages}</span> ({totalClaims} total items)
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 text-xs border-[var(--border-default)]"
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 text-xs border-[var(--border-default)]"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>

      {/* ── MODAL 1: Assign Voucher to Member ─────────────────────────────────── */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[var(--bg-surface)] rounded-2xl shadow-2xl w-full max-w-xl border border-[var(--border-default)] my-8 overflow-hidden animate-in fade-in-50 zoom-in-95">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--border-default)] flex items-center justify-between bg-[var(--bg-subtle)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <Gift className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-1)] text-base">Assign Voucher to Customer</h3>
                  <p className="text-xs text-[var(--text-4)]">Direct staff issuance with verification code & WhatsApp alert</p>
                </div>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-[var(--hover-bg)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const phoneToUse = assignPhone.trim() || selectedMember?.phone || '';
                if (!phoneToUse && !selectedMember) {
                  toast('Please search and select a customer first.', 'error');
                  return;
                }
                if (!assignTitle.trim()) {
                  toast('Please select a lucky draw voucher / item.', 'error');
                  return;
                }
                assignVoucherMutation.mutate({
                  memberPhone: phoneToUse,
                  projectMemberId: selectedMember?.id || assignCustomer?.memberId,
                  title: assignTitle.trim(),
                  voucherType: assignType,
                  value: assignValue || 0,
                  quantity: assignQuantity,
                  remarks: assignRemarks.trim(),
                  expiresAt: assignExpiresAt ? `${assignExpiresAt}T23:59:59Z` : undefined,
                  sendWhatsApp: assignSendWhatsApp,
                });
              }}
              className="p-6 space-y-4"
            >
              {/* Step 1: Customer Search / Selection (Autocomplete) */}
              <div className="relative" ref={memberSearchBoxRef}>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                    1. Select Customer <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-[var(--text-4)]">
                    Type a few letters to search by name, phone or Member No
                  </span>
                </div>

                {!selectedMember ? (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-4)]" />
                    <input
                      type="text"
                      value={memberSearchQ}
                      onChange={(e) => {
                        setMemberSearchQ(e.target.value);
                        setShowMemberSuggestions(true);
                      }}
                      onFocus={() => {
                        if (memberSearchQ.length >= 1) setShowMemberSuggestions(true);
                      }}
                      placeholder="Search member by name, phone number, email or Member No..."
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl text-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] placeholder-[var(--text-4)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      autoFocus
                    />
                    {searchingMembers && (
                      <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-4)] animate-spin" />
                    )}

                    {/* Autocomplete Suggestions Dropdown */}
                    {showMemberSuggestions && memberSearchQ.trim().length >= 1 && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl shadow-xl max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)] animate-in fade-in-50">
                        {searchingMembers && memberSuggestions.length === 0 ? (
                          <div className="p-3.5 text-center text-xs text-[var(--text-4)]">
                            Searching members...
                          </div>
                        ) : memberSuggestions.length === 0 ? (
                          <div className="p-3.5 text-center text-xs text-[var(--text-4)]">
                            No registered members found matching &quot;{memberSearchQ}&quot;
                          </div>
                        ) : (
                          memberSuggestions.map((m) => {
                            const fullName = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email || 'Customer';
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelectMember(m)}
                                className="w-full flex items-center justify-between p-3 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 text-left transition-colors cursor-pointer group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold text-xs">
                                    {(m.firstName?.[0] || m.phone?.[0] || '?').toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-sm text-[var(--text-1)] truncate group-hover:text-emerald-700">
                                      {fullName}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-[var(--text-4)]">
                                      {m.phone && <span className="font-mono text-emerald-600 font-semibold">{m.phone}</span>}
                                      {m.email && <span className="truncate">{m.email}</span>}
                                    </div>
                                  </div>
                                </div>
                                {m.memberNo && (
                                  <span className="font-mono text-xs text-[var(--text-4)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded shrink-0">
                                    {m.memberNo}
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Selected Member Card */
                  <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {(selectedMember.firstName?.[0] || selectedMember.phone?.[0] || 'C').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[var(--text-1)] truncate">
                          {[selectedMember.firstName, selectedMember.lastName].filter(Boolean).join(' ') || selectedMember.phone || 'Customer'}
                        </p>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                            {selectedMember.phone || 'No phone'}
                          </span>
                          {selectedMember.memberNo && (
                            <span className="text-[var(--text-4)] font-mono">({selectedMember.memberNo})</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {assignLookupLoading ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                      ) : assignCustomer ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          <Ticket className="w-3 h-3" />
                          {assignCustomer.activeVouchers ?? 0} Active Vouchers
                        </span>
                      ) : null}

                      <button
                        type="button"
                        onClick={handleClearMember}
                        className="p-1 rounded-lg hover:bg-emerald-200/50 text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer"
                        title="Change customer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {assignLookupError && (
                  <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {assignLookupError}
                  </p>
                )}
              </div>

              {/* Step 2: Select Voucher or Lucky Draw Item */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[var(--text-2)] uppercase tracking-wider">
                    2. Select Voucher / Item to Issue <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-[var(--text-4)]">
                    Includes manual vouchers & lucky draw non-cash items
                  </span>
                </div>

                {prizesLoading ? (
                  <div className="py-6 text-center text-xs text-[var(--text-4)] border border-[var(--border-default)] rounded-xl bg-[var(--bg-subtle)]">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1 text-emerald-500" />
                    Loading available vouchers...
                  </div>
                ) : eligibleVoucherPrizes.length === 0 ? (
                  <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      No vouchers or non-cash items configured yet.
                    </p>
                    <p className="mt-1">
                      Configure manual vouchers or lucky draw prizes under{' '}
                      <a href="/dashboard/spin-wheel" className="underline font-bold text-amber-900 dark:text-amber-200">
                        Lucky Draw & Vouchers Setup
                      </a>.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Quick Dropdown Picker */}
                    <div className="mb-2">
                      <select
                        value={selectedPrize?.id || ''}
                        onChange={(e) => {
                          const p = eligibleVoucherPrizes.find((item) => item.id === e.target.value);
                          if (p) handleSelectPrize(p);
                        }}
                        className="w-full px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                      >
                        <option value="" disabled>-- Select a Voucher / Item --</option>
                        {eligibleVoucherPrizes.map((p) => {
                          const isPhysical = (p.prizeType || '').toUpperCase() === 'PHYSICAL' || (p.prizeType || '').toUpperCase() === 'MERCHANDISE';
                          const valStr = (p.creditAmount > 0 || p.prizeValue > 0) ? ` (RM ${(p.creditAmount || p.prizeValue).toFixed(2)})` : '';
                          const tag = p.isManualOnly ? '[🎟️ Manual Voucher]' : '[📦 Lucky Draw Item]';
                          return (
                            <option key={p.id} value={p.id}>
                              {tag} {p.icon || (isPhysical ? '🍽️' : '🎟️')} {p.label || p.name} — [{isPhysical ? 'Food / Dish' : 'Voucher'}]{valStr}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Interactive Item Cards Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[200px] overflow-y-auto p-0.5">
                      {eligibleVoucherPrizes.map((prize) => {
                        const isSelected = selectedPrize?.id === prize.id;
                        const isPhysical = (prize.prizeType || '').toUpperCase() === 'PHYSICAL' || (prize.prizeType || '').toUpperCase() === 'MERCHANDISE';

                        return (
                          <div
                            key={prize.id}
                            onClick={() => handleSelectPrize(prize)}
                            className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 select-none ${
                              isSelected
                                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20 shadow-xs'
                                : 'border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-emerald-400 hover:bg-[var(--hover-bg)]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xl shrink-0">{prize.icon || (isPhysical ? '🍽️' : '🎟️')}</span>
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-[var(--text-1)] truncate">
                                  {prize.label || prize.name}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  {prize.isManualOnly ? (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-200">
                                      🎟️ Manual
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                                      📦 Lucky Draw
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[var(--bg-surface)] text-[var(--text-3)] border border-[var(--border-subtle)] uppercase">
                                    {isPhysical ? 'Food / Dish' : 'Voucher'}
                                  </span>
                                  {(prize.creditAmount > 0 || prize.prizeValue > 0) && (
                                    <span className="text-[10px] font-bold text-emerald-600">
                                      RM {(prize.creditAmount || prize.prizeValue).toFixed(2)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0">
                              {isSelected ? (
                                <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                                  <Check className="w-3.5 h-3.5" />
                                </div>
                              ) : (
                                <div className="w-5 h-5 rounded-full border border-[var(--border-default)]" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Step 3: Selected Item Details & Quantity */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-3)] mb-1">Voucher Type</label>
                  <input
                    type="text"
                    value={assignType === 'PHYSICAL' ? 'Food / Physical Item' : 'Redeemable Voucher'}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-2)] cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-3)] mb-1">Value (RM)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={assignValue}
                    onChange={(e) => setAssignValue(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-3)] mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={assignQuantity}
                    onChange={(e) => setAssignQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Step 4: Expiry Date & Staff Remarks */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-3)] mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={assignExpiresAt}
                    onChange={(e) => setAssignExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-3)] mb-1">Reason / Remarks</label>
                  <input
                    type="text"
                    value={assignRemarks}
                    onChange={(e) => setAssignRemarks(e.target.value)}
                    placeholder="e.g. VIP compensation, Birthday gift..."
                    className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Step 5: WhatsApp Toggle & Live Preview */}
              <div className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignSendWhatsApp}
                    onChange={(e) => setAssignSendWhatsApp(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span className="text-xs font-bold text-[var(--text-1)]">
                    Send WhatsApp Notification to Customer
                  </span>
                </label>

                {assignSendWhatsApp && (
                  <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 text-[11px] text-emerald-900 dark:text-emerald-300 font-mono space-y-1">
                    <p className="font-bold">📱 WhatsApp Template: loyalty_sys_account_item_update_cn_v1</p>
                    <p>
                      您好 {assignCustomer ? (assignCustomer.firstName || assignCustomer.phone) : '顾客'}，这是您在 Lai Lai Kopitiam 的最新账户活动记录。
                    </p>
                    <p>· 物品：{assignTitle || '优惠券'}</p>
                    <p>· 系统验证码：VCH-XXXXXX</p>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-400">请向工作人员提供此验证码，以完成您的系统核销步骤。</p>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[var(--border-subtle)]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAssignModal(false)}
                  className="border-[var(--border-default)]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={assignVoucherMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {assignVoucherMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin mr-1.5" />
                      Issuing...
                    </>
                  ) : (
                    `Issue ${assignQuantity} Voucher${assignQuantity > 1 ? 's' : ''}`
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: Customer Voucher Portfolio Modal ───────────────────────── */}
      {showPortfolioModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[var(--bg-surface)] rounded-2xl shadow-2xl w-full max-w-2xl border border-[var(--border-default)] my-8 overflow-hidden animate-in fade-in-50 zoom-in-95">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--border-default)] flex items-center justify-between bg-[var(--bg-subtle)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center">
                  {(customerSummary?.memberName?.[0] || 'C').toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-1)] text-base">
                    {customerSummary?.memberName || 'Customer Voucher Holdings'}
                  </h3>
                  <p className="text-xs text-[var(--text-4)] font-mono">{customerSummary?.memberPhone || '—'}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowPortfolioModal(false);
                  setPortfolioMemberId(null);
                }}
                className="p-1.5 rounded-lg text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-[var(--hover-bg)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5">
              {portfolioLoading ? (
                <div className="py-12 text-center text-[var(--text-4)]">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                  Loading customer vouchers portfolio...
                </div>
              ) : !customerSummary ? (
                <div className="py-8 text-center text-[var(--text-4)]">
                  <p>Customer voucher records could not be loaded.</p>
                </div>
              ) : (
                <>
                  {/* Summary Filter Buttons */}
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setPortfolioFilter('active')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer select-none ${
                        portfolioFilter === 'active'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'border-[var(--border-default)] bg-[var(--bg-subtle)] hover:bg-[var(--hover-bg)] hover:border-emerald-400/60'
                      }`}
                    >
                      <p className={`text-xs uppercase tracking-wider font-semibold ${
                        portfolioFilter === 'active' ? 'text-emerald-700 dark:text-emerald-300 font-bold' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        Active & Ready
                      </p>
                      <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {customerSummary.activeCount}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPortfolioFilter('redeemed')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer select-none ${
                        portfolioFilter === 'redeemed'
                          ? 'border-gray-500 bg-gray-100 dark:bg-gray-800 ring-2 ring-gray-400/20 shadow-xs'
                          : 'border-[var(--border-default)] bg-[var(--bg-subtle)] hover:bg-[var(--hover-bg)] hover:border-gray-400'
                      }`}
                    >
                      <p className={`text-xs uppercase tracking-wider font-semibold ${
                        portfolioFilter === 'redeemed' ? 'text-[var(--text-1)] font-bold' : 'text-[var(--text-4)]'
                      }`}>
                        Redeemed
                      </p>
                      <p className="text-2xl font-bold text-[var(--text-1)] mt-0.5">
                        {customerSummary.redeemedCount}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPortfolioFilter('all')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer select-none ${
                        portfolioFilter === 'all'
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 ring-2 ring-blue-500/20 shadow-xs'
                          : 'border-[var(--border-default)] bg-[var(--bg-subtle)] hover:bg-[var(--hover-bg)] hover:border-blue-400'
                      }`}
                    >
                      <p className={`text-xs uppercase tracking-wider font-semibold ${
                        portfolioFilter === 'all' ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-[var(--text-4)]'
                      }`}>
                        Total Issued
                      </p>
                      <p className="text-2xl font-bold text-[var(--text-1)] mt-0.5">
                        {customerSummary.totalCount}
                      </p>
                    </button>
                  </div>

                  {/* Quick Assign Action */}
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-[var(--text-1)]">
                      {portfolioFilter === 'active'
                        ? `Active Vouchers (${displayedPortfolioVouchers.length})`
                        : portfolioFilter === 'redeemed'
                        ? `Redeemed Vouchers (${displayedPortfolioVouchers.length})`
                        : `All Vouchers (${displayedPortfolioVouchers.length})`}
                    </h4>
                    <Button
                      size="sm"
                      onClick={() => {
                        setShowPortfolioModal(false);
                        handleSelectMember({
                          id: customerSummary.projectMemberId,
                          appProjectId: projectId || '',
                          userAccountId: '',
                          memberRankingId: '',
                          memberRole: 'user',
                          memberStatus: 'Y',
                          memberNo: '',
                          email: '',
                          firstName: customerSummary.memberName,
                          lastName: '',
                          createdAt: '',
                          phone: customerSummary.memberPhone,
                        });
                        setShowAssignModal(true);
                      }}
                      className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Assign Another Voucher</span>
                    </Button>
                  </div>

                  {/* Vouchers List */}
                  <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {displayedPortfolioVouchers.length === 0 ? (
                      <div className="text-center py-8 text-[var(--text-4)] text-xs">
                        {portfolioFilter === 'active'
                          ? 'No active vouchers held by this customer.'
                          : portfolioFilter === 'redeemed'
                          ? 'No redeemed vouchers yet for this customer.'
                          : 'This customer does not hold any vouchers currently.'}
                      </div>
                    ) : (
                      displayedPortfolioVouchers.map((v) => {
                        const isExpired = v.expiresAt ? new Date(v.expiresAt) < new Date() : false;
                        return (
                          <div
                            key={v.id}
                            className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3 hover:border-emerald-500/40 transition-colors"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1">
                                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-1)]">
                                    {v.claimCode}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(v.claimCode || '');
                                    }}
                                    className="p-1 rounded text-[var(--text-4)] hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                                    title="Copy voucher code"
                                  >
                                    {copiedCode === v.claimCode ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </div>
                                <span className="font-bold text-sm text-[var(--text-1)]">{v.prizeLabel}</span>
                                {v.creditAmount > 0 && (
                                  <span className="text-xs font-bold text-emerald-600">{fmtMYR(v.creditAmount)}</span>
                                )}
                                {v.minSpend !== undefined && v.minSpend > 0 && (
                                  <span className="text-[11px] font-medium text-amber-600 bg-amber-50 px-1 rounded">
                                    Min {fmtMYR(v.minSpend)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-[var(--text-4)] flex-wrap">
                                <span>
                                  Source:{' '}
                                  {v.source === 'BIRTHDAY' ? (
                                    <strong className="text-pink-600">🎂 Birthday</strong>
                                  ) : v.source === 'MANUAL' ? (
                                    'Manual Assign'
                                  ) : (
                                    'Lucky Draw'
                                  )}
                                </span>
                                <span>Issued: {fmtShortDate(v.createdAt)}</span>
                                {v.validFrom && <span className="text-blue-600">From: {fmtShortDate(v.validFrom)}</span>}
                                {v.expiresAt && <span>Exp: {fmtShortDate(v.expiresAt)}</span>}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {v.isRedeemed ? (
                                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                  Redeemed
                                </span>
                              ) : isExpired ? (
                                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-600">
                                  Expired
                                </span>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setSelectedClaimForRedeem({
                                        ...v,
                                        memberName: v.memberName || customerSummary.memberName,
                                        memberPhone: v.memberPhone || customerSummary.memberPhone,
                                      });
                                    }}
                                    className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                  >
                                    Redeem
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      if (v.claimCode) resendWhatsAppMutation.mutate(v.claimCode);
                                    }}
                                    disabled={resendWhatsAppMutation.isPending}
                                    className="h-7 px-2 text-xs border-[var(--border-default)]"
                                    title="Resend WhatsApp notification"
                                  >
                                    <Send className="w-3 h-3 text-emerald-600" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: Fast Code Redemption Modal ─────────────────────────────── */}
      {showRedeemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[var(--bg-surface)] rounded-2xl shadow-2xl w-full max-w-lg border border-[var(--border-default)] my-8 overflow-hidden animate-in fade-in-50 zoom-in-95">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--border-default)] flex items-center justify-between bg-[var(--bg-subtle)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-1)] text-base">Counter Fast Code Redemption</h3>
                  <p className="text-xs text-[var(--text-4)]">Verify customer voucher verification code & redeem</p>
                </div>
              </div>
              <button
                onClick={() => setShowRedeemModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-[var(--hover-bg)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--text-2)] uppercase tracking-wider mb-1.5">
                  Enter or Scan Voucher Code
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-4)]" />
                    <input
                      type="text"
                      value={redeemCodeInput}
                      onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          lookupCodeForRedeem(redeemCodeInput);
                        }
                      }}
                      placeholder="e.g. VCH-ABC123 or CLM-XYZ789"
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl font-mono text-base font-bold tracking-wider border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      autoFocus
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={() => lookupCodeForRedeem(redeemCodeInput)}
                    disabled={redeemLookupLoading || !redeemCodeInput.trim()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    {redeemLookupLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Verify'}
                  </Button>
                </div>

                {redeemLookupError && (
                  <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {redeemLookupError}
                  </p>
                )}
              </div>

              {/* Verified Result Card */}
              {lookupClaimResult && (
                <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-mono font-bold text-[var(--text-4)]">{lookupClaimResult.claimCode}</p>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(lookupClaimResult.claimCode || '')}
                          className="p-1 rounded text-[var(--text-4)] hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Copy voucher code"
                        >
                          {copiedCode === lookupClaimResult.claimCode ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      <h4 className="text-base font-bold text-[var(--text-1)] mt-0.5">{lookupClaimResult.prizeLabel}</h4>
                      {lookupClaimResult.creditAmount > 0 && (
                        <p className="text-xs font-bold text-emerald-600 mt-0.5">{fmtMYR(lookupClaimResult.creditAmount)}</p>
                      )}
                    </div>
                    {lookupClaimResult.isRedeemed ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-200 text-gray-700">
                        Already Redeemed
                      </span>
                    ) : (lookupClaimResult.expiresAt && new Date(lookupClaimResult.expiresAt).getTime() < Date.now()) ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300">
                        Expired
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Valid & Ready
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs border-t border-[var(--border-subtle)] pt-2.5">
                    <div>
                      <span className="text-[var(--text-4)]">Customer: </span>
                      <span className="font-semibold text-[var(--text-1)]">{lookupClaimResult.memberName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-4)]">Phone: </span>
                      <span className="font-mono text-[var(--text-1)]">{lookupClaimResult.memberPhone || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-4)]">Source: </span>
                      <span className="text-[var(--text-1)]">{lookupClaimResult.source === 'MANUAL' ? 'Manual Assign' : 'Lucky Draw'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-4)]">Issued: </span>
                      <span className="text-[var(--text-1)]">{fmtShortDate(lookupClaimResult.createdAt)}</span>
                    </div>
                  </div>

                  {lookupClaimResult.isRedeemed ? (
                    <div className="p-2.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs text-[var(--text-3)]">
                      <p>Redeemed on {fmtDate(lookupClaimResult.redeemedAt)} {lookupClaimResult.redeemedBy ? `by ${lookupClaimResult.redeemedBy}` : ''}</p>
                    </div>
                  ) : (lookupClaimResult.expiresAt && new Date(lookupClaimResult.expiresAt).getTime() < Date.now()) ? (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                      <p className="font-bold flex items-center gap-1.5">
                        <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                        This voucher expired on {fmtShortDate(lookupClaimResult.expiresAt)} and cannot be redeemed.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2">
                      <input
                        type="text"
                        value={redeemRemarks}
                        onChange={(e) => setRedeemRemarks(e.target.value)}
                        placeholder="Staff remarks / table number (optional)..."
                        className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)]"
                      />
                      <Button
                        type="button"
                        onClick={() => {
                          if (lookupClaimResult.claimCode) {
                            redeemClaimMutation.mutate({
                              code: lookupClaimResult.claimCode,
                              remarks: redeemRemarks.trim(),
                            });
                          }
                        }}
                        disabled={redeemClaimMutation.isPending}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md"
                      >
                        {redeemClaimMutation.isPending ? 'Redeeming...' : 'Confirm & Redeem Voucher Now'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── MODAL 4: Confirm Prize Redemption Preview Modal ─────────────────── */}
      {selectedClaimForRedeem && (
        <RedeemItemModal
          claim={selectedClaimForRedeem}
          onClose={() => {
            setSelectedClaimForRedeem(null);
          }}
          onSuccess={(updated) => {
            updateClaimInCache(qc, updated);
            toast(`Voucher [${updated.claimCode || selectedClaimForRedeem.claimCode}] marked as redeemed!`, 'success');
            qc.invalidateQueries({ queryKey: ['vouchers-master-list'] });
            qc.invalidateQueries({ queryKey: ['voucher-claims-master'] });
            qc.invalidateQueries({ queryKey: ['customer-voucher-summary'] });
            if (portfolioMemberId) {
              qc.invalidateQueries({ queryKey: ['customer-voucher-summary', projectId, portfolioMemberId] });
            }
          }}
        />
      )}
    </div>
  );
}
