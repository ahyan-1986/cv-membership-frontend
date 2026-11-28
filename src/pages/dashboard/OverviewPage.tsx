import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users, Wallet, Zap, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  Trophy, Sparkles, UserPlus, CreditCard, Activity, ChevronRight,
  BarChart3, AlertCircle,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useProject } from '@/contexts/ProjectContext';
import { creditApi } from '@/api/credit';
import { spinApi } from '@/api/spin';
import { membersApi } from '@/api/members';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmtRM = (v: number) => `RM ${v.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtN  = (v: number) => v.toLocaleString('en-MY');
function pctChange(a: number, b: number): number | null {
  if (b === 0) return null;
  return ((a - b) / b) * 100;
}

// ─── Stat Card ───────────────────────────────────────────────────────────────
function KpiCard({
  label, value, sub, icon: Icon, accent, trend, trendLabel, to,
}: {
  label: string; value: string; sub?: string;
  icon: React.ElementType; accent: string; trend?: number | null;
  trendLabel?: string; to?: string;
}) {
  const up   = trend !== undefined && trend !== null && trend > 0;
  const down = trend !== undefined && trend !== null && trend < 0;
  const inner = (
    <div className={`relative bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm hover:shadow-md transition-shadow overflow-hidden group ${to ? 'cursor-pointer' : ''}`}>
      {/* Accent stripe */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${accent}`} />
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl ${accent} bg-opacity-15 flex items-center justify-center`}
          style={{ background: `color-mix(in srgb, currentColor 10%, transparent)` }}>
          <Icon size={20} className={accent.replace('bg-', 'text-')} />
        </div>
        {to && <ChevronRight size={15} className="text-[var(--text-4)] group-hover:translate-x-0.5 transition-transform" />}
      </div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)] mb-0.5">{label}</p>
      <p className="text-2xl font-black text-[var(--text-1)] leading-tight">{value}</p>
      {(sub || trend !== undefined) && (
        <div className="flex items-center gap-2 mt-1.5">
          {trend !== undefined && trend !== null && (
            <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-md ${up ? 'bg-emerald-50 text-emerald-600' : down ? 'bg-red-50 text-red-500' : 'bg-gray-100 text-gray-400'}`}>
              {up ? <ArrowUpRight size={11} /> : down ? <ArrowDownRight size={11} /> : null}
              {trend === null ? '—' : `${Math.abs(Math.round(trend))}%`}
            </span>
          )}
          {sub && <p className="text-[11px] text-[var(--text-4)]">{sub}</p>}
          {trendLabel && <p className="text-[11px] text-[var(--text-4)]">{trendLabel}</p>}
        </div>
      )}
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-4">
      <div>
        <h2 className="text-base font-black text-[var(--text-1)]">{title}</h2>
        {sub && <p className="text-xs text-[var(--text-4)] mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, prefix = '' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 shadow-lg text-xs">
      <p className="text-[var(--text-4)] mb-1">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="font-bold" style={{ color: p.color }}>{p.name}: {prefix}{p.value?.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      ))}
    </div>
  );
}

// ─── 30-Day Trend Data ────────────────────────────────────────────────────────
function useTrendData(dailyTrend?: { date: string; label: string; topup: number; spend: number }[], todayTopup = 0, todaySpend = 0) {
  return useMemo(() => {
    if (Array.isArray(dailyTrend) && dailyTrend.length > 0) {
      return dailyTrend;
    }
    const now = new Date();
    return Array.from({ length: 30 }, (_, i) => {
      const day = new Date();
      day.setDate(now.getDate() - (29 - i));
      const label = day.toLocaleDateString('en-MY', { month: 'short', day: 'numeric' });
      const isToday = i === 29;
      return {
        label,
        topup: isToday ? todayTopup : 0,
        spend: isToday ? todaySpend : 0,
      };
    });
  }, [dailyTrend, todayTopup, todaySpend]);
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function OverviewPage() {
  const { activeProject } = useProject();

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['credit-dashboard-stats', activeProject?.id],
    queryFn: () => creditApi.getDashboardStats(),
    enabled: !!activeProject,
    refetchInterval: 60_000,
  });

  const { data: spinStatsData } = useQuery({
    queryKey: ['spin-stats-overview', activeProject?.id],
    queryFn: () => spinApi.getStats(),
    enabled: !!activeProject,
    refetchInterval: 30_000,
  });

  const { data: spinHistoryData } = useQuery({
    queryKey: ['spin-history-overview', activeProject?.id],
    queryFn: () => spinApi.getHistory({ pageSize: 20 }),
    enabled: !!activeProject,
  });

  const { data: membersData } = useQuery({
    queryKey: ['members-overview', activeProject?.id],
    queryFn: () => membersApi.listMembers({ page: 1, pageSize: 1 }),
    enabled: !!activeProject,
  });

  const stats = (statsData?.data as any)?.data ?? statsData?.data;
  const spinStats = (spinStatsData?.data as any)?.data ?? spinStatsData?.data;
  const listResp = (membersData?.data as any)?.data;
  const totalMembers =
    (typeof stats?.totalCustomers === 'number' ? stats.totalCustomers : undefined) ??
    (typeof listResp?.totalItems === 'number' ? listResp.totalItems : undefined) ??
    (typeof (membersData?.data as any)?.totalItems === 'number' ? (membersData?.data as any)?.totalItems : undefined) ??
    (typeof (membersData?.data as any)?.total === 'number' ? (membersData?.data as any)?.total : undefined) ??
    0;
  const spinHistory: any[] = (spinHistoryData?.data as any)?.data?.data ?? (spinHistoryData?.data as any)?.data ?? [];

  // Totals
  const totalIssued   = stats?.totalCreditsIssued ?? 0;
  const totalRedeemed = stats?.totalCreditsRedeemed ?? 0;
  const todayTopup    = stats?.todayTopupAmount ?? stats?.todayTopUps ?? 0;
  const todaySpend    = stats?.todaySpendAmount ?? stats?.todayTransactions ?? 0;
  const monthTopup    = stats?.monthTopupAmount ?? stats?.monthlyTopUps ?? 0;
  const monthSpend    = stats?.monthSpendAmount ?? stats?.monthlyTransactions ?? 0;
  const todayTopupCnt = stats?.todayTopupCount ?? stats?.todayTopUpCount ?? 0;
  const todaySpendCnt = stats?.todaySpendCount ?? stats?.todayTxCount ?? 0;
  const todayNewMembers = stats?.todayNewMembers ?? stats?.todayNewCustomers ?? 0;

  const totalSpins = typeof spinStats?.totalSpins === 'number' ? spinStats.totalSpins : spinHistory.length;
  const spinsWithPrize = typeof spinStats?.prizeWins === 'number' ? spinStats.prizeWins : spinHistory.filter((s: any) => {
    const val = s.prizeValue ?? s.creditAmount ?? 0;
    const type = (s.prizeType ?? '').toLowerCase();
    const label = (s.prizeName || s.prizeLabel || '').toLowerCase();
    return val > 0 || (type !== 'no_prize' && type !== 'none' && label !== 'no prize' && label !== '—' && label !== '');
  }).length;
  const totalSpinValue = typeof spinStats?.totalPrizeValue === 'number' ? spinStats.totalPrizeValue : spinHistory.reduce((acc, s) => acc + (s.prizeValue ?? s.creditAmount ?? 0), 0);
  const winRate = typeof spinStats?.winRate === 'number'
    ? Math.round(spinStats.winRate)
    : (totalSpins > 0 ? Math.round((spinsWithPrize / totalSpins) * 100) : 0);


  const trend = useTrendData(stats?.dailyTrend, todayTopup, todaySpend);
  const today = new Date().toLocaleDateString('en-MY', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const recentSpins = spinHistory.slice(0, 8);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] p-4 lg:p-6 space-y-7">

      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-1)]">
            Business Overview
          </h1>
          <p className="text-sm text-[var(--text-4)] mt-0.5">{today} · Lai Lai Kopitiam Membership</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard/quick-topup"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-hex)] text-white font-bold text-sm hover:bg-[var(--brand-dark-hex)] transition-colors shadow-sm"
          >
            <Zap size={15} /> Quick Top-Up & Redeem
          </Link>
          <Link
            to="/dashboard/spin-execute"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-600 transition-colors shadow-sm"
          >
            <Sparkles size={15} /> Spin & Voucher Terminal
          </Link>
        </div>
      </div>

      {/* ── KPI Row (Today) ── */}
      <div>
        <SectionHeader title="Today's Performance" sub="Live snapshot — refreshes every 60 seconds" />
        {statsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 h-32 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <KpiCard
              label="Today's Top-Up Revenue"
              value={fmtRM(todayTopup)}
              sub={`${fmtN(todayTopupCnt)} transaction${todayTopupCnt !== 1 ? 's' : ''}`}
              icon={CreditCard}
              accent="bg-emerald-500"
              to="/dashboard/quick-topup"
            />
            <KpiCard
              label="Today's Redemptions"
              value={fmtRM(todaySpend)}
              sub={`${fmtN(todaySpendCnt)} redemption${todaySpendCnt !== 1 ? 's' : ''}`}
              icon={Wallet}
              accent="bg-[var(--brand-hex)]"
              to="/dashboard/wallet"
            />
            <KpiCard
              label="Today's New Members"
              value={fmtN(todayNewMembers)}
              sub="Joined today"
              icon={UserPlus}
              accent="bg-teal-500"
              to="/dashboard/members"
            />
            <KpiCard
              label="Total Members"
              value={fmtN(totalMembers)}
              sub="Registered customers"
              icon={Users}
              accent="bg-sky-500"
              to="/dashboard/members"
            />
            <KpiCard
              label="Active Credit Balance"
              value={fmtRM(Math.max(0, totalIssued - totalRedeemed))}
              sub="Outstanding issued credits"
              icon={Activity}
              accent="bg-amber-500"
            />
          </div>
        )}
      </div>

      {/* ── Month KPI Row ── */}
      <div>
        <SectionHeader title="This Month" sub="Month-to-date aggregated figures" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Month Top-Up Revenue"
            value={fmtRM(monthTopup)}
            sub="Month-to-date total"
            icon={TrendingUp}
            accent="bg-emerald-500"
          />
          <KpiCard
            label="Month Redemptions"
            value={fmtRM(monthSpend)}
            sub="Month-to-date total"
            icon={TrendingDown}
            accent="bg-rose-500"
          />
          <KpiCard
            label="Total Credits Issued"
            value={fmtRM(totalIssued)}
            sub="All-time cumulative"
            icon={ArrowUpRight}
            accent="bg-indigo-500"
          />
          <KpiCard
            label="Total Credits Redeemed"
            value={fmtRM(totalRedeemed)}
            sub={`All-time (${totalIssued > 0 ? Math.round((totalRedeemed / totalIssued) * 100) : 0}% redemption rate)`}
            icon={ArrowDownRight}
            accent="bg-violet-500"
          />
        </div>
      </div>

      {/* ── Charts Row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Top-Up vs Spend trend */}
        <div className="xl:col-span-2 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="font-black text-[var(--text-1)] text-sm">Credit Flow — 30 Day Trend</p>
              <p className="text-xs text-[var(--text-4)]">Top-Up & Redemption activity</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />Top-Up</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block" />Redemption</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={trend} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="gTopup" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gSpend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.20} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} interval={6} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-4)' }} tickLine={false} axisLine={false} tickFormatter={v => `${v}`} />
              <Tooltip content={<ChartTooltip prefix="RM " />} />
              <Area type="monotone" dataKey="topup" name="Top-Up" stroke="#10b981" strokeWidth={2} fill="url(#gTopup)" />
              <Area type="monotone" dataKey="spend" name="Redemption" stroke="#8b5cf6" strokeWidth={2} fill="url(#gSpend)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Lucky Draw Summary */}
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center shrink-0">
              <Trophy size={16} className="text-white" />
            </div>
            <div>
              <p className="font-black text-[var(--text-1)] text-sm">Lucky Draw Stats</p>
              <p className="text-xs text-[var(--text-4)]">
                {spinStats?.todaySpins && spinStats.todaySpins > 0
                  ? `${spinStats.todaySpins} spins today · All-time totals`
                  : 'All-time aggregated totals'}
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {[
              { label: 'Total Spins Executed', value: fmtN(totalSpins), icon: '🎡', color: 'text-amber-600 bg-amber-50' },
              { label: 'Prize Wins', value: fmtN(spinsWithPrize), icon: '🏆', color: 'text-emerald-600 bg-emerald-50' },
              { label: 'Win Rate', value: totalSpins > 0 ? `${winRate}%` : '—', icon: '📊', color: 'text-violet-600 bg-violet-50' },
              { label: 'Total Prize Value', value: fmtRM(totalSpinValue), icon: '💰', color: 'text-rose-600 bg-rose-50' },
              ...(spinStats?.totalItemPrizes && spinStats.totalItemPrizes > 0 ? [
                {
                  label: 'Item Vouchers',
                  value: `${spinStats.redeemedItems} / ${spinStats.totalItemPrizes} Claimed`,
                  icon: '🎟️',
                  color: 'text-amber-700 bg-amber-50',
                },
              ] : []),
            ].map(({ label, value, icon, color }) => (
              <div key={label} className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <span className={`w-7 h-7 rounded-lg ${color} flex items-center justify-center text-sm`}>{icon}</span>
                  <span className="text-xs text-[var(--text-3)] font-medium">{label}</span>
                </div>
                <span className="text-sm font-black text-[var(--text-1)]">{value}</span>
              </div>
            ))}
          </div>
          <Link
            to="/dashboard/spin-execute"
            className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-colors"
          >
            <Sparkles size={13} /> Open Spin Terminal
          </Link>
        </div>
      </div>

      {/* ── Recent Spin History ── */}
      <div>
        <SectionHeader
          title="Recent Lucky Draw Activity"
          sub="Latest spin executions across all customers"
          action={
            <Link to="/dashboard/lucky-draw-history" className="flex items-center gap-1 text-xs font-bold text-[var(--brand-hex)] hover:underline">
              View Full History <ChevronRight size={13} />
            </Link>
          }
        />
        {recentSpins.length === 0 ? (
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-10 text-center">
            <AlertCircle size={32} className="text-[var(--text-4)] mx-auto mb-2" />
            <p className="text-sm text-[var(--text-3)] font-medium">No spin activity yet</p>
            <p className="text-xs text-[var(--text-4)] mt-1">Activity will appear here after first customer spin</p>
          </div>
        ) : (
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--hover-bg)]">
                  {['Customer', 'Prize', 'Value', 'Status', 'Date'].map((h, i) => (
                    <th key={h} className={`py-3 px-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)] ${i > 0 ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {recentSpins.map((spin, i) => {
                  const val = spin.prizeValue ?? spin.creditAmount ?? 0;
                  const label = spin.prizeName ?? spin.prizeLabel ?? '';
                  const type = (spin.prizeType ?? '').toLowerCase();
                  const isNoPrize = type === 'no_prize' || type === 'none' || label.toLowerCase().includes('no prize') || label.toLowerCase().includes('better luck') || label === '—' || label === '';
                  const isWin = !isNoPrize;
                  const dt = new Date(spin.createdAt ?? spin.spunAt ?? Date.now());

                  // Extract embedded dish value if credit is 0 (e.g. "价值RM45")
                  let displayValue = '—';
                  if (val > 0) {
                    displayValue = `+${fmtRM(val)}`;
                  } else if (isWin) {
                    const priceMatch = label.match(/价值RM\s*([\d.]+)/i) || label.match(/RM\s*([\d.]+)/i);
                    displayValue = priceMatch ? `~RM ${parseFloat(priceMatch[1]).toFixed(2)}` : 'Gift / Food';
                  }

                  return (
                    <tr key={spin.id ?? i} className="hover:bg-[var(--hover-bg)] transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-amber-500 flex items-center justify-center text-white text-xs font-black shrink-0">
                            {(spin.memberName?.[0] ?? spin.phone?.[0] ?? spin.memberPhone?.[0] ?? '?').toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--text-1)] text-xs">{spin.memberName ?? 'Customer'}</p>
                            <p className="text-[10px] text-[var(--text-4)] font-mono">{spin.phone ?? spin.memberPhone ?? ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span className="font-semibold text-[var(--text-1)] text-xs">{label || 'Prize'}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {val > 0 ? (
                          <span className="font-black text-emerald-600 text-sm">{displayValue}</span>
                        ) : isWin ? (
                          <span className="font-bold text-amber-700 dark:text-amber-300 text-xs">{displayValue}</span>
                        ) : (
                          <span className="text-[var(--text-4)] text-xs">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {!isWin ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700">
                            No Prize
                          </span>
                        ) : spin.isRedeemed ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                            ✓ Claimed
                          </span>
                        ) : spin.claimCode ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                            Ready to Claim
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            Won
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs text-[var(--text-4)]">
                        {dt.toLocaleDateString('en-MY', { month: 'short', day: 'numeric' })}
                        <br />
                        <span className="text-[10px]">{dt.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Quick Links ── */}
      <div>
        <SectionHeader title="Quick Navigation" sub="Jump to key management functions" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { to: '/dashboard/quick-topup',  icon: Zap,      label: 'Top-Up Terminal',           desc: 'Process customer top-ups',        accent: 'bg-emerald-500', text: 'text-emerald-500' },
            { to: '/dashboard/spin-execute', icon: Sparkles, label: 'Spin & Voucher Terminal',   desc: 'Lucky draw & voucher redemption', accent: 'bg-amber-500',  text: 'text-amber-500' },
            { to: '/dashboard/members',      icon: Users,    label: 'Customer Directory',        desc: 'View & manage members',           accent: 'bg-sky-500',    text: 'text-sky-500' },
            { to: '/dashboard/reports',      icon: BarChart3,label: 'Reports',            desc: 'Analytics & export',              accent: 'bg-violet-500', text: 'text-violet-500' },
          ].map(({ to, icon: Icon, label, desc, accent, text }) => (
            <Link key={to} to={to}
              className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4 hover:shadow-md transition-all group flex flex-col gap-2"
            >
              <div className={`w-10 h-10 rounded-xl ${accent} bg-opacity-10 flex items-center justify-center`}
                style={{ background: `color-mix(in srgb, currentColor 12%, transparent)` }}>
                <Icon size={20} className={text} />
              </div>
              <div>
                <p className="font-black text-[var(--text-1)] text-sm group-hover:text-[var(--brand-hex)] transition-colors">{label}</p>
                <p className="text-xs text-[var(--text-4)] mt-0.5">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
}
