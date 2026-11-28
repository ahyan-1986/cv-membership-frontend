import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Trophy,
  Gift,
  Calendar,
  Search,
  Filter,
  Download,
  RefreshCw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Coins,
  X,
  History,
  RotateCcw,
  CheckCheck,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { spinApi, type SpinHistoryItem, type ClaimItemRecord, type TopUpTier } from '@/api/spin';
import RedeemItemModal from '@/components/spin/RedeemItemModal';
import { copyToClipboard } from '@/utils/clipboard';
import { useToast } from '@/components/ui/Toast';

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtRM(n: number) {
  return `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function safeFixed(v: number | undefined | null, d = 2) {
  return typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '0.00';
}

function fmtDate(s: string | null | undefined) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-MY', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function fmtTime(s: string | null | undefined) {
  if (!s) return '';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('en-MY', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
}

// ── Main Page Component ──────────────────────────────────────────────────────

export default function LuckyDrawHistoryPage() {
  const { activeProject } = useProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Filters & Pagination State
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'won' | 'no_prize'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'redeemed'>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Modals & UI State
  const [claimToRedeem, setClaimToRedeem] = useState<ClaimItemRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [viewingItem, setViewingItem] = useState<SpinHistoryItem | null>(null);

  // Fetch Top-Up Tiers (for pool filter)
  const { data: tiersData } = useQuery({
    queryKey: ['spin-tiers', activeProject?.id],
    queryFn: () => spinApi.listTopUpTiers(),
    enabled: !!activeProject,
  });
  const tiers: TopUpTier[] = (tiersData?.data as any)?.data ?? (tiersData?.data as any) ?? [];

  // Fetch Spin Stats for top KPI cards
  const { data: statsData, refetch: refetchStats } = useQuery({
    queryKey: ['spin-stats', activeProject?.id],
    queryFn: () => spinApi.getStats(),
    enabled: !!activeProject,
    refetchInterval: 30_000,
  });
  const stats = (statsData?.data as any)?.data ?? statsData?.data;

  // Fetch Spin History from backend with server-side pagination & filters
  const {
    data: historyData,
    isLoading,
    isFetching,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: [
      'lucky-draw-history-list',
      activeProject?.id,
      page,
      pageSize,
      search,
      outcomeFilter,
      statusFilter,
      tierFilter,
      periodFilter,
    ],
    queryFn: () =>
      spinApi.getHistory({
        page,
        pageSize,
        search: search.trim() || undefined,
        outcome: outcomeFilter !== 'all' ? outcomeFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        tierId: tierFilter !== 'all' ? tierFilter : undefined,
        period: periodFilter !== 'all' ? periodFilter : undefined,
      }),
    enabled: !!activeProject,
  });

  const resData = historyData?.data as any;
  const rawHistoryList: SpinHistoryItem[] =
    resData?.data?.data ?? resData?.data ?? [];
  const totalCount: number =
    (typeof resData?.totalItems === 'number' ? resData.totalItems : undefined) ??
    (typeof resData?.totalCount === 'number' ? resData.totalCount : undefined) ??
    (typeof resData?.total === 'number' ? resData.total : undefined) ??
    (typeof resData?.data?.totalItems === 'number' ? resData.data.totalItems : undefined) ??
    rawHistoryList.length;

  const totalPages: number =
    (typeof resData?.totalPages === 'number' ? resData.totalPages : undefined) ??
    Math.max(1, Math.ceil(totalCount / pageSize));

  // The backend already handles pagination, period, search, and filters
  const filteredList = rawHistoryList;

  const [sendingWaId, setSendingWaId] = useState<string | null>(null);

  const handleResendWhatsApp = async (item: SpinHistoryItem) => {
    try {
      setSendingWaId(item.id);
      if (item.claimCode) {
        await spinApi.resendVoucherWhatsApp(item.claimCode);
      } else {
        await spinApi.resendResultWhatsApp(item.id);
      }
      toast(`WhatsApp prize notification sent to ${item.memberName || item.memberPhone || 'customer'}!`, 'success');
    } catch (err: any) {
      toast(err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to send WhatsApp message', 'error');
    } finally {
      setSendingWaId(null);
    }
  };

  // Copy Claim Code helper
  const handleCopyCode = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedCode(code);
      toast(`Copied code: ${code}`, 'success');
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  // Convert SpinHistoryItem to ClaimItemRecord for RedeemItemModal
  const handleOpenRedeemModal = (item: SpinHistoryItem) => {
    const claimRecord: ClaimItemRecord = {
      id: item.id,
      appProjectId: item.appProjectId,
      projectMemberId: item.projectMemberId,
      topUpTierId: item.topUpTierId,
      packageName: item.packageName,
      prizeLabel: item.prizeLabel,
      prizeType: item.prizeType,
      creditAmount: item.creditAmount,
      claimCode: item.claimCode,
      isRedeemed: !!item.isRedeemed,
      redeemedAt: item.redeemedAt,
      redeemedBy: item.redeemedBy,
      remarks: item.remarks,
      createdAt: item.createdAt,
      memberName: item.memberName,
      memberPhone: item.memberPhone,
    };
    setClaimToRedeem(claimRecord);
  };

  // Export CSV
  const handleExportCSV = () => {
    if (filteredList.length === 0) {
      toast('No records to export', 'error');
      return;
    }

    const headers = [
      'Date',
      'Time',
      'Customer Name',
      'Phone Number',
      'Pool / Tier',
      'Prize Won',
      'Prize Value',
      'Outcome',
      'Claim Code',
      'Redeemed',
      'Redeemed At',
      'Redeemed By',
    ];

    const rows = filteredList.map((item) => {
      const isNoPrize =
        item.prizeType?.toLowerCase() === 'no_prize' ||
        item.prizeType?.toLowerCase() === 'none' ||
        !item.prizeLabel ||
        item.prizeLabel.toLowerCase().includes('no prize') ||
        item.prizeLabel.toLowerCase().includes('better luck') ||
        item.prizeLabel === '—';
      const outcome = isNoPrize ? 'No Prize' : 'Won';
      const isRedeemed = item.isRedeemed ? 'Yes' : item.claimCode ? 'No' : 'N/A';

      return [
        fmtDate(item.createdAt),
        fmtTime(item.createdAt),
        `"${(item.memberName || 'Customer').replace(/"/g, '""')}"`,
        `"${item.memberPhone || ''}"`,
        `"${(item.packageName || 'Default Pool').replace(/"/g, '""')}"`,
        `"${(item.prizeLabel || 'Prize').replace(/"/g, '""')}"`,
        item.creditAmount > 0 ? item.creditAmount.toFixed(2) : '0.00',
        outcome,
        item.claimCode || '',
        isRedeemed,
        item.redeemedAt ? fmtDate(item.redeemedAt) : '',
        `"${(item.redeemedBy || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `lucky_draw_history_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast(`Exported ${filteredList.length} lucky draw records`, 'success');
  };

  const handleRefresh = () => {
    refetchHistory();
    refetchStats();
    toast('History refreshed', 'success');
  };

  const handleResetFilters = () => {
    setSearch('');
    setOutcomeFilter('all');
    setStatusFilter('all');
    setTierFilter('all');
    setPeriodFilter('all');
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    outcomeFilter !== 'all' ||
    statusFilter !== 'all' ||
    tierFilter !== 'all' ||
    periodFilter !== 'all';

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6 space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-4)] mb-1">
            <Link to="/dashboard" className="hover:text-[var(--text-2)] transition-colors">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-[var(--brand-hex)] font-bold">Lucky Draw History</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <History size={22} />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-black text-[var(--text-1)] tracking-tight">
                Lucky Draw & Spin History
              </h1>
              <p className="text-xs text-[var(--text-4)] mt-0.5">
                Complete audit log of customer spins, prizes awarded, and claim statuses
              </p>
            </div>
          </div>
        </div>

        {/* Quick action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={isFetching}
            className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--hover-bg)] text-xs font-bold text-[var(--text-2)] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--hover-bg)] text-xs font-bold text-[var(--text-2)] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>

          <Link
            to="/dashboard/spin-execute"
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Sparkles size={14} />
            <span>Spin Terminal</span>
          </Link>

          <Link
            to="/dashboard/spin-wheel"
            className="px-3.5 py-2 rounded-xl bg-[var(--brand-hex)] hover:bg-[var(--brand-dark)] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Trophy size={14} />
            <span>Wheel Settings</span>
          </Link>
        </div>
      </div>

      {/* ── Top Summary KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
              Total Spins
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Sparkles size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-[var(--text-1)] mt-2">
            {(stats?.totalSpins ?? totalCount ?? 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-[var(--text-4)] mt-0.5">All customer executions</p>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
              Prizes Won
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Trophy size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-2">
            {(stats?.prizeWins ?? 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
            {stats?.winRate ? `${safeFixed(stats.winRate, 1)}% win rate` : 'Rewards awarded'}
          </p>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
              Prize Value
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Coins size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-[var(--text-1)] mt-2">
            {fmtRM(stats?.totalPrizeValue ?? 0)}
          </div>
          <p className="text-[11px] text-[var(--text-4)] mt-0.5">Total cash & credits won</p>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
              Unclaimed Vouchers
            </span>
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center">
              <Gift size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-orange-600 mt-2">
            {(stats?.unclaimedItems ?? 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-[var(--text-4)] mt-0.5">Dishes ready to redeem</p>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
              Today's Spins
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <Calendar size={16} />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-600 mt-2">
            {(stats?.todaySpins ?? 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-[var(--text-4)] mt-0.5">
            {stats?.todayPrizeWins ?? 0} wins today
          </p>
        </div>
      </div>

      {/* ── Filters & Controls Toolbar ── */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search by customer name, phone, prize, or claim code..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-9 py-2 text-xs rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-1)] placeholder-[var(--text-4)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-4)] hover:text-[var(--text-2)]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Period quick filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week (Mon–Sun)' },
                { id: 'month', label: 'This Month' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setPeriodFilter(p.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  periodFilter === p.id
                    ? 'bg-[var(--brand-hex)] text-white shadow-xs'
                    : 'bg-[var(--hover-bg)] text-[var(--text-3)] hover:text-[var(--text-1)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dropdown Filters Row */}
        <div className="flex items-center gap-2.5 flex-wrap pt-2 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-1.5 text-[var(--text-4)] font-bold">
            <Filter size={13} />
            <span>Filters:</span>
          </div>

          {/* Outcome Filter */}
          <select
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)] cursor-pointer"
          >
            <option value="all">All Outcomes</option>
            <option value="won">🏆 Won Prizes Only</option>
            <option value="no_prize">⚪ No Prize Only</option>
          </select>

          {/* Claim Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)] cursor-pointer"
          >
            <option value="all">All Claim Statuses</option>
            <option value="pending">🟢 Ready to Claim (Unredeemed)</option>
            <option value="redeemed">✓ Redeemed / Claimed</option>
          </select>

          {/* Tier / Pool Filter */}
          <select
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)] cursor-pointer"
          >
            <option value="all">All Prize Pools / Tiers</option>
            {tiers.map((t) => (
              <option key={t.id} value={t.id}>
                🎰 {t.label} (RM {safeFixed(t.minTopUp)})
              </option>
            ))}
          </select>

          {/* Clear Filters button */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="ml-auto px-2.5 py-1.5 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Lucky Draw Table ── */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="py-20 text-center">
            <RefreshCw size={28} className="animate-spin text-[var(--brand-hex)] mx-auto mb-3" />
            <p className="text-sm text-[var(--text-3)] font-semibold">Loading lucky draw history...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-20 text-center px-4">
            <History size={36} className="text-[var(--text-4)] mx-auto mb-2 opacity-50" />
            <h3 className="text-base font-bold text-[var(--text-2)]">No spin history found</h3>
            <p className="text-xs text-[var(--text-4)] mt-1 max-w-sm mx-auto">
              {hasActiveFilters
                ? 'No lucky draw records matched your selected search or filters.'
                : 'Customer spin records will appear here as soon as lucky draws are executed.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-[var(--hover-bg)] text-xs font-bold text-[var(--text-2)] hover:text-[var(--text-1)] border border-[var(--border-subtle)] cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--hover-bg)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
                  <th className="py-3 px-4 text-left">Customer</th>
                  <th className="py-3 px-4 text-left">Pool / Package</th>
                  <th className="py-3 px-4 text-left">Prize Awarded</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  <th className="py-3 px-4 text-center">Outcome & Status</th>
                  <th className="py-3 px-4 text-center">Claim Code</th>
                  <th className="py-3 px-4 text-right">Date & Time</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredList.map((item) => {
                  const val = item.creditAmount ?? 0;
                  const label = item.prizeLabel ?? 'Prize';
                  const type = (item.prizeType ?? '').toLowerCase();
                  const isNoPrize =
                    type === 'no_prize' ||
                    type === 'none' ||
                    label.toLowerCase().includes('no prize') ||
                    label.toLowerCase().includes('better luck') ||
                    label === '—' ||
                    label === '';
                  const isWin = !isNoPrize;

                  // Extract embedded dish value if credit is 0 (e.g. "价值RM45")
                  let displayValue = '—';
                  if (val > 0) {
                    displayValue = `+${fmtRM(val)}`;
                  } else if (isWin) {
                    const priceMatch = label.match(/价值RM\s*([\d.]+)/i) || label.match(/RM\s*([\d.]+)/i);
                    displayValue = priceMatch ? `~RM ${parseFloat(priceMatch[1]).toFixed(2)}` : 'Gift / Dish';
                  }

                  const phoneClean = (item.memberPhone || '').replace(/\D/g, '');
                  const waLink = phoneClean ? `https://wa.me/${phoneClean}` : null;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[var(--hover-bg)] transition-colors group text-xs"
                    >
                      {/* Customer */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold flex items-center justify-center shrink-0 text-xs">
                            {(item.memberName?.[0] ?? item.memberPhone?.[0] ?? '?').toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[var(--text-1)] text-xs flex items-center gap-1.5">
                              <span>{item.memberName || 'Customer'}</span>
                              {waLink && (
                                <a
                                  href={waLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Chat on WhatsApp"
                                  className="text-emerald-500 hover:text-emerald-600 transition-colors"
                                >
                                  <MessageCircle size={12} />
                                </a>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-[var(--text-4)]">
                              {item.memberPhone || '—'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Pool / Package */}
                      <td className="py-3 px-4">
                        {item.packageName ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-200 font-bold text-[11px] border border-amber-300/40">
                            🎰 {item.packageName}
                          </span>
                        ) : (
                          <span className="text-[var(--text-4)] text-[11px]">Default Pool</span>
                        )}
                      </td>

                      {/* Prize Label */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-bold text-[var(--text-1)] text-xs truncate" title={label}>
                          {label}
                        </div>
                        {item.remarks && (
                          <div className="text-[10px] text-[var(--text-4)] truncate" title={item.remarks}>
                            {item.remarks}
                          </div>
                        )}
                      </td>

                      {/* Value */}
                      <td className="py-3 px-4 text-right">
                        {val > 0 ? (
                          <span className="font-black text-emerald-600 text-sm">{displayValue}</span>
                        ) : isWin ? (
                          <span className="font-bold text-amber-700 dark:text-amber-300 text-xs">
                            {displayValue}
                          </span>
                        ) : (
                          <span className="text-[var(--text-4)]">—</span>
                        )}
                      </td>

                      {/* Outcome & Status */}
                      <td className="py-3 px-4 text-center">
                        {!isWin ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700">
                            No Prize
                          </span>
                        ) : item.isRedeemed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                            <CheckCheck size={12} /> Claimed
                          </span>
                        ) : item.claimCode ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                            <Gift size={12} /> Ready to Claim
                          </span>
                        ) : val > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            <CheckCircle2 size={12} /> Auto Credited
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                            Won
                          </span>
                        )}
                      </td>

                      {/* Claim Code */}
                      <td className="py-3 px-4 text-center">
                        {item.claimCode ? (
                          <button
                            onClick={() => handleCopyCode(item.claimCode!)}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--hover-bg)] border border-[var(--border-subtle)] font-mono font-bold text-[11px] text-[var(--text-2)] hover:border-[var(--brand-hex)] hover:text-[var(--brand-hex)] transition-colors cursor-pointer"
                            title="Click to copy claim code"
                          >
                            <span>{item.claimCode}</span>
                            {copiedCode === item.claimCode ? (
                              <Check size={11} className="text-emerald-600" />
                            ) : (
                              <Copy size={11} className="opacity-60" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[var(--text-4)] text-[11px]">—</span>
                        )}
                      </td>

                      {/* Date & Time */}
                      <td className="py-3 px-4 text-right whitespace-nowrap text-[var(--text-3)]">
                        <div className="font-semibold text-xs">{fmtDate(item.createdAt)}</div>
                        <div className="text-[10px] text-[var(--text-4)] font-mono">
                          {fmtTime(item.createdAt)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isWin && (
                            <button
                              onClick={() => handleResendWhatsApp(item)}
                              disabled={sendingWaId === item.id}
                              title="Resend WhatsApp notification to customer"
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {sendingWaId === item.id ? (
                                <RefreshCw size={11} className="animate-spin" />
                              ) : (
                                <MessageCircle size={12} />
                              )}
                              <span>Resend WA</span>
                            </button>
                          )}
                          {item.claimCode && !item.isRedeemed ? (
                            <button
                              onClick={() => handleOpenRedeemModal(item)}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                            >
                              Redeem
                            </button>
                          ) : item.claimCode && item.isRedeemed ? (
                            <button
                              onClick={() => setViewingItem(item)}
                              className="px-2.5 py-1 rounded-lg bg-[var(--hover-bg)] text-[var(--text-3)] hover:text-[var(--text-1)] border border-[var(--border-subtle)] font-medium text-xs cursor-pointer"
                            >
                              Details
                            </button>
                          ) : !isWin ? (
                            <span className="text-[var(--text-4)] text-xs">—</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Table Footer & Pagination ── */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-4)] bg-[var(--hover-bg)]/40">
          <div className="flex items-center gap-3">
            <span>
              Showing{' '}
              <strong className="text-[var(--text-1)]">
                {totalCount === 0 ? 0 : (page - 1) * pageSize + 1}
              </strong>
              {' '}–{' '}
              <strong className="text-[var(--text-1)]">
                {Math.min(page * pageSize, totalCount)}
              </strong>
              {' '}of{' '}
              <strong className="text-[var(--text-1)]">{totalCount}</strong> spins
            </span>
            <div className="flex items-center gap-1.5 ml-2">
              <span>Show:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-2)] font-semibold cursor-pointer"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--hover-bg)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Previous Page"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="font-semibold text-[var(--text-2)] px-2">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--hover-bg)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Next Page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Redeem Modal ── */}
      {claimToRedeem && (
        <RedeemItemModal
          claim={claimToRedeem}
          onClose={() => setClaimToRedeem(null)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['lucky-draw-history-list'] });
            queryClient.invalidateQueries({ queryKey: ['spin-stats'] });
            refetchHistory();
          }}
        />
      )}

      {/* ── Redeemed Details Modal ── */}
      {viewingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
          onClick={() => setViewingItem(null)}
        >
          <div
            className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] max-w-sm w-full p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-bold text-sm text-[var(--text-1)] flex items-center gap-2">
                <CheckCheck size={16} className="text-emerald-600" />
                Voucher Claim Details
              </h3>
              <button
                onClick={() => setViewingItem(null)}
                className="text-[var(--text-4)] hover:text-[var(--text-2)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Customer:</span>
                <span className="font-bold text-[var(--text-1)]">
                  {viewingItem.memberName || 'Customer'} ({viewingItem.memberPhone})
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Prize:</span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  {viewingItem.prizeLabel}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Claim Code:</span>
                <span className="font-mono font-bold text-[var(--text-1)]">
                  {viewingItem.claimCode}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Spun At:</span>
                <span className="font-medium text-[var(--text-2)]">
                  {new Date(viewingItem.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--text-4)]">Status:</span>
                <span className="font-bold text-emerald-600">✓ Claimed / Redeemed</span>
              </div>
              {viewingItem.redeemedAt && (
                <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--text-4)]">Redeemed At:</span>
                  <span className="font-medium text-[var(--text-2)]">
                    {new Date(viewingItem.redeemedAt).toLocaleString()}
                  </span>
                </div>
              )}
              {viewingItem.redeemedBy && (
                <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--text-4)]">Redeemed By:</span>
                  <span className="font-bold text-[var(--text-1)]">{viewingItem.redeemedBy}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => handleResendWhatsApp(viewingItem)}
                disabled={sendingWaId === viewingItem.id}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {sendingWaId === viewingItem.id ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <MessageCircle size={14} />
                )}
                <span>Resend Prize via WhatsApp</span>
              </button>

              <button
                onClick={() => setViewingItem(null)}
                className="w-full py-2 rounded-xl bg-[var(--hover-bg)] hover:bg-[var(--border-subtle)] font-bold text-xs text-[var(--text-2)] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
