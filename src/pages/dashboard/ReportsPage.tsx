import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3, TrendingUp, Wallet, Users, Trophy, Download, ArrowUpRight,
  ArrowDownRight, Sparkles, CreditCard, Activity, ChevronDown, UserPlus, Calendar,
} from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts';
import { useProject } from '@/contexts/ProjectContext';
import { creditApi } from '@/api/credit';
import { spinApi, type SpinPrize } from '@/api/spin';
import { membersApi } from '@/api/members';
import { walletApi } from '@/api/wallet';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmtRM  = (v: number) => `RM ${v.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtN   = (v: number) => v.toLocaleString('en-MY');
const fmtPct = (a: number, b: number) => b === 0 ? '0%' : `${Math.round((a / b) * 100)}%`;

// ─── Fixed Prize Color Palette & Deterministic Hash ──────────────────────────
const FIXED_PRIZE_PALETTE = [
  '#f59e0b', // Amber 500
  '#10b981', // Emerald 500
  '#6366f1', // Indigo 500
  '#ec4899', // Pink 500
  '#3b82f6', // Blue 500
  '#8b5cf6', // Violet 500
  '#f97316', // Orange 500
  '#14b8a6', // Teal 500
  '#e11d48', // Rose 600
  '#84cc16', // Lime 500
  '#06b6d4', // Cyan 500
  '#d946ef', // Fuchsia 500
  '#0284c7', // Sky 600
  '#059669', // Emerald 600
  '#d97706', // Amber 600
  '#4f46e5', // Indigo 600
  '#db2777', // Pink 600
  '#7c3aed', // Violet 600
  '#ea580c', // Orange 600
  '#0d9488', // Teal 600
  '#be123c', // Rose 700
  '#65a30d', // Lime 600
  '#0891b2', // Cyan 600
  '#c026d3', // Fuchsia 600
];

/**
 * Returns a consistent, fixed color for each prize.
 * Prioritizes admin-configured prize color if available, or computes a stable hash.
 */
function getFixedColorForPrize(name: string, colorMap?: Record<string, string>): string {
  if (!name) return '#94a3b8';
  const clean = name.trim();
  const lower = clean.toLowerCase();

  // 1. Check if configured explicitly by admin in spin_prizes
  if (colorMap) {
    if (colorMap[lower]) return colorMap[lower];
    // Check without trailing extra parenthesized text e.g. " (RM10.00)" or " x 2"
    const baseName = lower
      .replace(/\s*\(rm\s*\d+(\.\d+)?\)/i, '')
      .replace(/\s*[xX×]\s*\d+$/i, '')
      .trim();
    if (colorMap[baseName]) return colorMap[baseName];
  }

  // 2. High-stability deterministic string hash (djb2)
  let hash = 5381;
  for (let i = 0; i < clean.length; i++) {
    hash = ((hash << 5) + hash) + clean.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % FIXED_PRIZE_PALETTE.length;
  return FIXED_PRIZE_PALETTE[index];
}

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, accent, delta, deltaLabel }: {
  label: string; value: string; sub?: string;
  icon: React.ElementType; accent: string; delta?: number; deltaLabel?: string;
}) {
  const up   = (delta ?? 0) > 0;
  const down = (delta ?? 0) < 0;
  return (
    <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm relative overflow-hidden">
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${accent}`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">{label}</p>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center`} style={{ background: 'color-mix(in srgb, currentColor 10%, transparent)' }}>
          <Icon size={18} className={accent.replace('bg-', 'text-')} />
        </div>
      </div>
      <p className="text-2xl font-black text-[var(--text-1)] leading-tight">{value}</p>
      {sub && <p className="text-xs text-[var(--text-4)] mt-0.5">{sub}</p>}
      {delta !== undefined && (
        <div className="flex items-center gap-1.5 mt-1.5">
          <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-md ${up ? 'bg-emerald-50 text-emerald-600' : down ? 'bg-red-50 text-red-500' : 'bg-gray-100 text-gray-400'}`}>
            {up ? <ArrowUpRight size={11} /> : down ? <ArrowDownRight size={11} /> : null}
            {Math.abs(Math.round(delta))}%
          </span>
          {deltaLabel && <span className="text-[11px] text-[var(--text-4)]">{deltaLabel}</span>}
        </div>
      )}
    </div>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-black text-[var(--text-1)]">{title}</h2>
      {sub && <p className="text-xs text-[var(--text-4)] mt-0.5">{sub}</p>}
    </div>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, prefix = '' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 shadow-lg text-xs">
      <p className="text-[var(--text-4)] mb-1 font-medium">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-bold" style={{ color: p.color }}>
          {p.name}: {prefix}{typeof p.value === 'number' ? p.value.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : p.value}
        </p>
      ))}
    </div>
  );
}

function PrizeChartTooltip({ active, payload, totalSpins = 0 }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2.5 shadow-xl text-xs z-50">
      <div className="flex items-center gap-1.5 mb-1.5 font-bold text-[var(--text-1)]">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: item.color }} />
        <span>{item.name}</span>
      </div>
      <p className="text-[var(--text-3)] font-medium">
        Spins: <span className="font-bold text-[var(--text-1)]">{fmtN(item.count)}</span>
        {totalSpins > 0 && <span className="text-[var(--text-4)]"> ({fmtPct(item.count, totalSpins)})</span>}
      </p>
      {item.totalValue > 0 && (
        <p className="text-emerald-600 font-semibold mt-1">
          Total Value: {fmtRM(item.totalValue)}
        </p>
      )}
    </div>
  );
}

// ─── Monthly Data ────────────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function useMonthlyData(rawTransactions: any[] = [], monthTopup = 0, monthSpend = 0, totalMembers = 0) {
  return useMemo(() => {
    const now = new Date();
    // Build month buckets for last 6 months
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return {
        year: d.getFullYear(),
        monthIndex: d.getMonth(),
        label: MONTHS[d.getMonth()],
        topup: 0,
        spend: 0,
      };
    });

    if (rawTransactions.length > 0) {
      rawTransactions.forEach((tx) => {
        const dt = new Date(tx.createdAt || tx.created_at || 0);
        const y = dt.getFullYear();
        const m = dt.getMonth();
        const bucket = buckets.find((b) => b.year === y && b.monthIndex === m);
        if (bucket) {
          bucket.topup += tx.amountIn ?? tx.amount_in ?? 0;
          bucket.spend += tx.amountOut ?? tx.amount_out ?? 0;
        }
      });
    }

    return buckets.map((b, i) => {
      const isCurrentMonth = i === 5;
      return {
        month: b.label,
        topup: b.topup > 0 ? b.topup : (isCurrentMonth ? monthTopup : 0),
        spend: b.spend > 0 ? b.spend : (isCurrentMonth ? monthSpend : 0),
        members: isCurrentMonth ? totalMembers : 0,
      };
    });
  }, [rawTransactions, monthTopup, monthSpend, totalMembers]);
}

// ─── Reports Page ─────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const { activeProject } = useProject();
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'all'>('month');

  const { data: statsData, isLoading } = useQuery({
    queryKey: ['credit-stats-report', activeProject?.id],
    queryFn: () => creditApi.getDashboardStats(),
    enabled: !!activeProject,
  });

  const { data: membersData } = useQuery({
    queryKey: ['members-report', activeProject?.id],
    queryFn: () => membersApi.listMembers({ page: 1, pageSize: 1 }),
    enabled: !!activeProject,
  });

  const { data: spinStatsData } = useQuery({
    queryKey: ['spin-stats-report', activeProject?.id],
    queryFn: () => spinApi.getStats(),
    enabled: !!activeProject,
  });

  const { data: spinHistData } = useQuery({
    queryKey: ['spin-history-report', activeProject?.id],
    queryFn: () => spinApi.getHistory({ pageSize: 5000, size: 5000 }),
    enabled: !!activeProject,
  });

  const { data: allTxsData } = useQuery({
    queryKey: ['all-transactions-report', activeProject?.id],
    queryFn: () => walletApi.listTransactions({ page: 1, pageSize: 500 }),
    enabled: !!activeProject,
  });

  const { data: prizesData } = useQuery({
    queryKey: ['spin-prizes-reports', activeProject?.id],
    queryFn: () => spinApi.listPrizes(),
    enabled: !!activeProject,
  });

  const stats = (statsData?.data as any)?.data ?? statsData?.data;
  const spinStats = (spinStatsData?.data as any)?.data ?? spinStatsData?.data;
  const rawList = (membersData?.data as any)?.data ?? membersData?.data;
  const totalMembers =
    (typeof stats?.totalCustomers === 'number' ? stats.totalCustomers : undefined) ??
    (typeof rawList?.totalItems === 'number' ? rawList.totalItems : undefined) ??
    (typeof rawList?.total === 'number' ? rawList.total : undefined) ??
    (Array.isArray(rawList?.data) ? rawList.data.length : 0);

  const todayNewMembers = stats?.todayNewMembers ?? stats?.todayNewCustomers ?? 0;
  const weekNewMembers  = stats?.weekNewMembers ?? stats?.weekNewCustomers ?? 0;
  const monthNewMembers = stats?.monthNewMembers ?? stats?.monthNewCustomers ?? 0;
  const allTimeMembers  = totalMembers;

  const periodMembers = useMemo(() => {
    if (period === 'today') return todayNewMembers;
    if (period === 'week') return weekNewMembers;
    if (period === 'month') return monthNewMembers;
    return allTimeMembers;
  }, [period, todayNewMembers, weekNewMembers, monthNewMembers, allTimeMembers]);

  const periodMembersLabel = useMemo(() => {
    if (period === 'today') return "New Members (Today)";
    if (period === 'week') return "New Members (This Week)";
    if (period === 'month') return "New Members (This Month)";
    return "Total Members";
  }, [period]);

  const periodMembersSub = useMemo(() => {
    if (period === 'today') return `Joined today (All-time: ${fmtN(allTimeMembers)})`;
    if (period === 'week') return `Joined this week (All-time: ${fmtN(allTimeMembers)})`;
    if (period === 'month') return `Joined this month (All-time: ${fmtN(allTimeMembers)})`;
    return "Registered customers";
  }, [period, allTimeMembers]);

  const totalIssued   = stats?.totalCreditsIssued   ?? 0;
  const totalRedeemed = stats?.totalCreditsRedeemed  ?? 0;
  const monthTopup    = stats?.monthTopupAmount      ?? stats?.monthlyTopUps ?? 0;
  const monthSpend    = stats?.monthSpendAmount      ?? stats?.monthlyTransactions ?? 0;
  const todayTopup    = stats?.todayTopupAmount      ?? stats?.todayTopUps ?? 0;
  const todayTopupCnt = stats?.todayTopupCount       ?? stats?.todayTopUpCount ?? 0;
  const outstandingBalance = Math.max(0, totalIssued - totalRedeemed);
  const redemptionRate     = totalIssued > 0 ? (totalRedeemed / totalIssued) * 100 : 0;

  const configuredPrizes: SpinPrize[] = ((prizesData?.data as any)?.data ?? (prizesData?.data as any) ?? []);
  const prizeColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (Array.isArray(configuredPrizes)) {
      configuredPrizes.forEach((p: any) => {
        const col = p.color?.trim();
        if (col) {
          if (p.name) map[p.name.trim().toLowerCase()] = col;
          if (p.label) map[p.label.trim().toLowerCase()] = col;
        }
      });
    }
    return map;
  }, [configuredPrizes]);

  const rawSpinHist = (spinHistData?.data as any)?.data;
  const spinHistory: any[] = Array.isArray(rawSpinHist)
    ? rawSpinHist
    : Array.isArray(rawSpinHist?.data)
    ? rawSpinHist.data
    : Array.isArray((spinHistData as any)?.data)
    ? (spinHistData as any).data
    : [];


  const rawTxs: any[] = (allTxsData?.data as any)?.data?.data ?? (allTxsData?.data as any)?.data ?? [];

  // Period-based filtered metrics
  const activePeriodMetrics = useMemo(() => {
    const now = new Date();
    let cutoff: Date | null = null;
    if (period === 'today') {
      cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    } else if (period === 'week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday of current week
      cutoff = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0);
    } else if (period === 'month') {
      cutoff = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    }

    // Filter transactions by period cutoff if present
    const filteredTxs = rawTxs.filter((tx: any) => {
      if (!cutoff) return true;
      const dt = new Date(tx.createdAt || tx.created_at || 0);
      return dt >= cutoff;
    });

    const weekTopup = stats?.weekTopupAmount ?? stats?.weekTopUps ?? 0;
    const weekSpend = stats?.weekSpendAmount ?? stats?.weekTransactions ?? 0;

    let displayTopup = 0;
    let displaySpend = 0;

    if (rawTxs.length > 0 && filteredTxs.length > 0) {
      filteredTxs.forEach((tx: any) => {
        displayTopup += tx.amountIn ?? tx.amount_in ?? 0;
        displaySpend += tx.amountOut ?? tx.amount_out ?? 0;
      });
    } else if (period === 'today') {
      displayTopup = todayTopup;
      displaySpend = stats?.todaySpendAmount ?? stats?.todayTransactions ?? 0;
    } else if (period === 'week') {
      displayTopup = weekTopup;
      displaySpend = weekSpend;
    } else if (period === 'month') {
      displayTopup = monthTopup;
      displaySpend = monthSpend;
    } else if (period === 'all') {
      displayTopup = totalIssued;
      displaySpend = totalRedeemed;
    }

    let displayIssued = displayTopup;
    let displayRedeemed = displaySpend;

    if (period === 'all') {
      displayIssued = totalIssued;
      displayRedeemed = totalRedeemed;
    }

    // Filter spin history by period
    const filteredSpins = spinHistory.filter((s: any) => {
      if (!cutoff) return true;
      const dt = new Date(s.createdAt ?? s.spunAt ?? 0);
      return dt >= cutoff;
    });

    const spinWins = filteredSpins.filter((s: any) => {
      const val = s.prizeValue ?? s.creditAmount ?? 0;
      const type = (s.prizeType ?? '').toLowerCase();
      const label = (s.prizeName || s.prizeLabel || '').toLowerCase();
      return val > 0 || (type !== 'no_prize' && type !== 'none' && label !== 'no prize' && label !== '—' && label !== '');
    });
    const totalSpinValue = spinWins.reduce((a: number, s: any) => a + (s.prizeValue ?? s.creditAmount ?? 0), 0);
    const winRate = filteredSpins.length > 0 ? Math.round((spinWins.length / filteredSpins.length) * 100) : 0;

    // Filtered prize distribution with fixed, deterministic colors
    const prizeMap: Record<string, { name: string; count: number; totalValue: number; color: string }> = {};
    filteredSpins.forEach((s: any) => {
      const val = s.prizeValue ?? s.creditAmount ?? 0;
      let label = s.prizeName || s.prizeLabel;
      if (!label) {
        label = val > 0 ? `Extra RM ${val.toFixed(0)}` : 'No Prize';
      } else if (val > 0 && !label.toLowerCase().includes('rm') && !label.includes('%')) {
        label = `${label} (RM ${val.toFixed(0)})`;
      }
      if (!prizeMap[label]) {
        const color = s.prizeColor || getFixedColorForPrize(label, prizeColorMap);
        prizeMap[label] = { name: label, count: 0, totalValue: 0, color };
      }
      prizeMap[label].count += 1;
      prizeMap[label].totalValue += val;
    });

    const prizeDistribution = Object.values(prizeMap).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.totalValue !== a.totalValue) return b.totalValue - a.totalValue;
      return a.name.localeCompare(b.name);
    });

    const isAllTime = period === 'all';
    const finalTotalSpins = isAllTime && typeof spinStats?.totalSpins === 'number'
      ? Math.max(spinStats.totalSpins, filteredSpins.length)
      : filteredSpins.length;
    const finalSpinWins = isAllTime && typeof spinStats?.prizeWins === 'number'
      ? Math.max(spinStats.prizeWins, spinWins.length)
      : spinWins.length;
    const finalTotalSpinValue = isAllTime && typeof spinStats?.totalPrizeValue === 'number'
      ? Math.max(spinStats.totalPrizeValue, totalSpinValue)
      : totalSpinValue;
    const finalWinRate = finalTotalSpins > 0 ? Math.round((finalSpinWins / finalTotalSpins) * 100) : 0;

    return {
      filteredSpins,
      spinWins,
      totalSpins: finalTotalSpins,
      totalSpinWins: finalSpinWins,
      totalSpinValue: finalTotalSpinValue,
      winRate: finalWinRate,
      prizeDistribution,
      displayIssued,
      displayRedeemed,
      displayTopup,
      displaySpend,
    };
  }, [period, spinHistory, spinStats, rawTxs, totalIssued, totalRedeemed, monthTopup, monthSpend, todayTopup, stats, prizeColorMap]);

  const {
    filteredSpins,
    spinWins,
    totalSpins,
    totalSpinWins,
    totalSpinValue,
    winRate,
    prizeDistribution,
    displayIssued,
    displayRedeemed,
    displayTopup,
    displaySpend,
  } = activePeriodMetrics;

  const monthly = useMonthlyData(rawTxs, monthTopup, monthSpend, totalMembers);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6 space-y-7">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--brand-hex)] flex items-center justify-center">
              <BarChart3 size={16} className="text-white" />
            </div>
            <h1 className="text-2xl font-black text-[var(--text-1)]">Analytics & Reports</h1>
          </div>
          <p className="text-sm text-[var(--text-4)]">Lai Lai Kopitiam Membership · Business Intelligence</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Period selector */}
          <div className="relative">
            <select
              value={period}
              onChange={e => setPeriod(e.target.value as any)}
              className="appearance-none pl-3 pr-8 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-1)] focus:outline-none focus:border-[var(--brand-hex)] cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="all">All Time</option>
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-4)]" />
          </div>
          <button
            onClick={() => {
              const rows = [
                ['Metric', 'Value'],
                ['Selected Period', period.toUpperCase()],
                ['Total Credits Issued (RM)', displayIssued.toFixed(2)],
                ['Total Credits Redeemed (RM)', displayRedeemed.toFixed(2)],
                ['Outstanding Balance (RM)', outstandingBalance.toFixed(2)],
                ['New Members (Today)', todayNewMembers.toString()],
                ['New Members (This Week)', weekNewMembers.toString()],
                ['New Members (This Month)', monthNewMembers.toString()],
                ['Total Customers (All-Time)', allTimeMembers.toString()],
                ['Total Spins Executed', filteredSpins.length.toString()],
                ['Total Spin Winners', spinWins.length.toString()],
                ['Total Spin Prize Value (RM)', totalSpinValue.toFixed(2)],
                ['Win Rate (%)', winRate.toString()],
              ];
              const csvContent = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
              const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `analytics_report_${period}_${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-2)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* ── Overview KPIs ── */}
      <div>
        <SectionHeader title="Credit Wallet Summary" sub={`Key financial metrics (${period === 'today' ? 'Today' : period === 'week' ? 'This Week' : period === 'month' ? 'This Month' : 'All Time'})`} />
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 h-28 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Credits Issued" value={fmtRM(displayIssued)} sub={period === 'all' ? 'All-time cumulative' : `${period.toUpperCase()} period`} icon={ArrowUpRight} accent="bg-emerald-500" />
            <StatCard label="Total Credits Redeemed" value={fmtRM(displayRedeemed)} sub={`${fmtPct(displayRedeemed, displayIssued)} redemption rate`} icon={ArrowDownRight} accent="bg-violet-500" />
            <StatCard label="Outstanding Balance" value={fmtRM(outstandingBalance)} sub="Unredeemed credits in wallets" icon={Wallet} accent="bg-amber-500" />
            <StatCard label={periodMembersLabel} value={fmtN(periodMembers)} sub={periodMembersSub} icon={Users} accent="bg-sky-500" />
          </div>
        )}
      </div>

      {/* ── Member Acquisition Summary ── */}
      <div>
        <SectionHeader title="Member Acquisition & Registrations" sub="New member registration counts across time periods" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Today's New Members"
            value={fmtN(todayNewMembers)}
            sub="Registered today"
            icon={UserPlus}
            accent="bg-teal-500"
          />
          <StatCard
            label="This Week's New Members"
            value={fmtN(weekNewMembers)}
            sub="Registered this week (Mon – Sun)"
            icon={Calendar}
            accent="bg-blue-500"
          />
          <StatCard
            label="This Month's New Members"
            value={fmtN(monthNewMembers)}
            sub="Registered this month"
            icon={TrendingUp}
            accent="bg-indigo-500"
          />
          <StatCard
            label="All-Time Members"
            value={fmtN(allTimeMembers)}
            sub="Total registered customers"
            icon={Users}
            accent="bg-sky-500"
          />
        </div>
      </div>

      {/* ── Top-Up & Redemption ── */}
      <div>
        <SectionHeader title="Revenue & Redemption" sub="Monthly trend (6-month rolling)" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Bar chart */}
          <div className="lg:col-span-2 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <p className="font-black text-[var(--text-1)] text-sm">Monthly Top-Up vs Redemption</p>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />Top-Up</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-violet-500 inline-block" />Redemption</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthly} margin={{ top: 5, right: 5, left: -10, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip prefix="RM " />} />
                <Bar dataKey="topup" name="Top-Up" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="spend" name="Redemption" fill="#8b5cf6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Ratio panel */}
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm space-y-4">
            <p className="font-black text-[var(--text-1)] text-sm">Credit Utilisation</p>
            {[
              { 
                label: period === 'month' ? 'Current Month Top-Up' : period === 'today' ? 'Today Top-Up' : period === 'week' ? 'This Week Top-Up' : 'All Time Top-Up', 
                value: fmtRM(displayTopup), 
                sub: `${todayTopupCnt} txns today`, 
                color: 'bg-emerald-500', 
                pct: 100 
              },
              { 
                label: period === 'month' ? 'Current Month Spend' : period === 'today' ? 'Today Spend' : period === 'week' ? 'This Week Spend' : 'All Time Spend', 
                value: fmtRM(displaySpend), 
                sub: fmtPct(displaySpend, displayTopup), 
                color: 'bg-violet-500', 
                pct: displayTopup > 0 ? (displaySpend / displayTopup) * 100 : 0 
              },
              { label: 'Redemption Rate', value: `${Math.round(redemptionRate)}%`, sub: 'All-time', color: 'bg-amber-500', pct: redemptionRate },
            ].map(({ label, value, sub, color, pct }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-[var(--text-3)] font-medium">{label}</span>
                  <span className="text-sm font-black text-[var(--text-1)]">{value}</span>
                </div>
                <div className="h-2 bg-[var(--hover-bg)] rounded-full overflow-hidden">
                  <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                </div>
                <p className="text-[11px] text-[var(--text-4)] mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Lucky Draw Analytics ── */}
      <div>
        <SectionHeader title="Lucky Draw Analytics" sub={`Spin wheel prize distribution & performance (${period.toUpperCase()})`} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total Spins" value={fmtN(totalSpins)} sub={`${period.toUpperCase()} executed spins`} icon={Trophy} accent="bg-amber-500" />
          <StatCard label="Prize Wins" value={fmtN(totalSpinWins)} sub={`${winRate}% win rate`} icon={Sparkles} accent="bg-emerald-500" />
          <StatCard label="Total Prize Value" value={fmtRM(totalSpinValue)} sub="Credits awarded via spin" icon={CreditCard} accent="bg-violet-500" />
          <StatCard label="Avg Prize Value" value={totalSpinWins > 0 ? fmtRM(totalSpinValue / totalSpinWins) : '—'} sub="Per winning spin" icon={Activity} accent="bg-sky-500" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Prize Distribution Pie */}
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="font-black text-[var(--text-1)] text-sm">Prize Distribution</p>
                <span className="text-xs text-[var(--text-4)]">{prizeDistribution.length} prize types</span>
              </div>
              <p className="text-xs text-[var(--text-4)] mb-2">Hover on chart segments to view spins and value</p>
            </div>
            {prizeDistribution.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-sm text-[var(--text-4)]">No spin data yet</div>
            ) : (
              <div className="relative flex items-center justify-center my-3">
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie
                      data={prizeDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={92}
                      innerRadius={55}
                      paddingAngle={2}
                    >
                      {prizeDistribution.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<PrizeChartTooltip totalSpins={filteredSpins.length} />} />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center metric inside donut */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-black text-[var(--text-1)] leading-tight">{fmtN(totalSpinWins)}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-4)]">Wins</span>
                </div>
              </div>
            )}
            {/* Top prizes chips */}
            {prizeDistribution.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-[var(--text-3)] text-[11px] uppercase tracking-wider">Top Awarded</span>
                  <span className="text-[11px] text-[var(--text-4)]">See breakdown table for all prizes</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {prizeDistribution.slice(0, 6).map((item) => (
                    <span
                      key={item.name}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[var(--hover-bg)] text-xs text-[var(--text-2)] font-medium border border-[var(--border-subtle)]"
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: item.color }} />
                      <span className="truncate max-w-[130px]">{item.name}</span>
                      <span className="font-bold text-[var(--text-1)]">({fmtN(item.count)})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Prize table */}
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm flex flex-col">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <p className="font-black text-[var(--text-1)] text-sm">Prize Breakdown</p>
              <span className="text-xs text-[var(--text-4)] font-medium">{prizeDistribution.length} prizes awarded</span>
            </div>
            {prizeDistribution.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-sm text-[var(--text-4)]">No spin data yet</div>
            ) : (
              <div className="overflow-y-auto max-h-[340px]">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--hover-bg)] sticky top-0 z-10 shadow-xs">
                    <tr>
                      <th className="py-2.5 px-4 text-left text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Prize</th>
                      <th className="py-2.5 px-4 text-right text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Spins</th>
                      <th className="py-2.5 px-4 text-right text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Total Value</th>
                      <th className="py-2.5 px-4 text-right text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {prizeDistribution.map(({ name, count, totalValue, color }) => (
                      <tr key={name} className="hover:bg-[var(--hover-bg)] transition-colors">
                        <td className="py-2.5 px-4 flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
                          <span className="font-medium text-[var(--text-2)] text-xs">{name}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-black text-[var(--text-1)] text-sm">{fmtN(count)}</td>
                        <td className="py-2.5 px-4 text-right font-medium text-emerald-600 text-xs">
                          {totalValue > 0 ? fmtRM(totalValue) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span className="px-2 py-0.5 rounded-full bg-[var(--hover-bg)] text-[11px] font-bold text-[var(--text-3)] border border-[var(--border-subtle)]">
                            {fmtPct(count, filteredSpins.length)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── New Member Trend ── */}
      <div>
        <SectionHeader title="Member Growth" sub="New registrations per month (6-month rolling)" />
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm">
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={monthly} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="members" name="New Members" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4, fill: '#3b82f6' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Top-Up Tier Summary ── */}
      <div>
        <SectionHeader title="Top-Up Tier Reference" sub="Configured spin entitlement & prize rules" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { topUp: 100,  cash: 0,  maxPct: 10, prize: 10  },
            { topUp: 300,  cash: 0,  maxPct: 10, prize: 30  },
            { topUp: 500,  cash: 0,  maxPct: 10, prize: 50  },
            { topUp: 1000, cash: 50, maxPct: 10, prize: 100 },
          ].map(t => (
            <div key={t.topUp} className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4 shadow-sm space-y-2">
              <p className="text-xl font-black text-amber-600">RM{fmtN(t.topUp)}</p>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-4)]">Lucky Spin</span>
                  <span className="font-bold text-emerald-600">✅ 1 Ticket</span>
                </div>
                {t.cash > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--text-4)]">Instant Cash</span>
                    <span className="font-bold text-emerald-600">+RM{t.cash}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--text-4)]">Max Spin Prize</span>
                  <span className="font-bold text-amber-600">RM{t.prize}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-4)]">Max Bonus %</span>
                  <span className="font-bold text-[var(--text-1)]">{t.maxPct}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
