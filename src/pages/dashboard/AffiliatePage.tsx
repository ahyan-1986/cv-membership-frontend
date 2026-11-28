import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { GitBranch, Plus, Pencil, Trash2, ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { affiliateApi } from '@/api/affiliate';
import { walletApi } from '@/api/wallet';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type {
  AffiliatePlan,
  AffiliatePlanType,
  AffiliateTransaction,
  AffiliateEarningsSummary,
  CreateAffiliatePlanRequest,
  DynamicWalletType,
} from '@/types';

const PAGE_SIZE = 20;

const PLAN_TYPE_LABELS: Record<AffiliatePlanType, string> = {
  direct_referral: 'Direct Referral Sales',
  two_level_reward: '2 Level Sales Reward',
};

const getCurrencySymbol = (currency: string) => {
  const symbols: Record<string, string> = {
    MYR: 'RM', USD: '$', SGD: 'S$', EUR: '€', GBP: '£', AUD: 'A$',
    CAD: 'C$', HKD: 'HK$', JPY: '¥', CNY: '¥', THB: '฿', IDR: 'Rp',
    PHP: '₱', INR: '₹', TWD: 'NT$', KRW: '₩', VND: '₫', BND: 'B$',
  };
  return symbols[currency?.toUpperCase()] ?? currency;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function AffiliatePage() {
  const { activeProject, activeMemberRole } = useProject();
  const isAdmin = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();

  // ── Plans state ───────────────────────────────────────────────────────────
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<AffiliatePlan | null>(null);
  const [planForm, setPlanForm] = useState<CreateAffiliatePlanRequest>({
    planType: 'direct_referral',
    currency: '',
    commissionRate: 5,
    walletTypeId: '',
    isActive: true,
  });
  const [editForm, setEditForm] = useState({ commissionRate: 0, walletTypeId: '', isActive: true });
  const [planMsg, setPlanMsg] = useState('');

  // ── Earnings state ────────────────────────────────────────────────────────
  const [earningsPage, setEarningsPage] = useState(1);

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ['affiliate-plans', activeProject?.id],
    queryFn: () => affiliateApi.listPlans(),
    enabled: !!activeProject,
  });
  const plans: AffiliatePlan[] = (plansData?.data as any)?.data ?? [];

  const { data: walletTypesData } = useQuery({
    queryKey: ['wallet-types', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: !!activeProject,
  });
  const walletTypes: DynamicWalletType[] = (walletTypesData?.data?.data as any) ?? [];

  const { data: earningsData, isLoading: earningsLoading } = useQuery({
    queryKey: ['affiliate-earnings', activeProject?.id, earningsPage],
    queryFn: () => affiliateApi.getEarnings(earningsPage, PAGE_SIZE),
    enabled: !!activeProject,
  });
  const earnings: AffiliateTransaction[] = (earningsData?.data as any)?.data?.data ?? [];
  const earningsTotal: number = (earningsData?.data as any)?.data?.totalItems ?? 0;
  const earningsTotalPages: number = (earningsData?.data as any)?.data?.totalPages ?? 1;

  const { data: summaryData } = useQuery({
    queryKey: ['affiliate-summary', activeProject?.id],
    queryFn: () => affiliateApi.getEarningsSummary(),
    enabled: !!activeProject,
  });
  const summary: AffiliateEarningsSummary[] = (summaryData?.data as any)?.data ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: () => affiliateApi.createPlan(planForm),
    onSuccess: () => {
      setPlanMsg('Plan created successfully!');
      setShowPlanForm(false);
      setPlanForm({ planType: 'direct_referral', currency: '', commissionRate: 5, walletTypeId: '', isActive: true });
      queryClient.invalidateQueries({ queryKey: ['affiliate-plans', activeProject?.id] });
      setTimeout(() => setPlanMsg(''), 3000);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? 'Failed to create plan.';
      setPlanMsg(msg);
      setTimeout(() => setPlanMsg(''), 4000);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      affiliateApi.updatePlan(id, {
        commissionRate: editForm.commissionRate,
        walletTypeId: editForm.walletTypeId,
        isActive: editForm.isActive,
      }),
    onSuccess: () => {
      setPlanMsg('Plan updated successfully!');
      setEditingPlan(null);
      queryClient.invalidateQueries({ queryKey: ['affiliate-plans', activeProject?.id] });
      setTimeout(() => setPlanMsg(''), 3000);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? 'Failed to update plan.';
      setPlanMsg(msg);
      setTimeout(() => setPlanMsg(''), 4000);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => affiliateApi.deletePlan(id),
    onSuccess: () => {
      setPlanMsg('Plan deleted.');
      queryClient.invalidateQueries({ queryKey: ['affiliate-plans', activeProject?.id] });
      setTimeout(() => setPlanMsg(''), 3000);
    },
    onError: () => {
      setPlanMsg('Failed to delete plan.');
      setTimeout(() => setPlanMsg(''), 4000);
    },
  });

  const startEdit = (plan: AffiliatePlan) => {
    setEditingPlan(plan);
    setEditForm({
      commissionRate: plan.commissionRate,
      walletTypeId: plan.walletTypeId,
      isActive: plan.isActive,
    });
  };

  // Unique currencies available from wallet types
  const uniqueCurrencies = Array.from(new Set(walletTypes.map((wt) => wt.currency.toUpperCase()))).sort();

  // Filter wallet types matching the selected currency in new plan form
  const filteredWalletTypes = planForm.currency
    ? walletTypes.filter((wt) => wt.currency.toUpperCase() === planForm.currency.toUpperCase())
    : walletTypes;

  const editWalletTypes = editingPlan
    ? walletTypes.filter((wt) => wt.currency.toUpperCase() === editingPlan.currency.toUpperCase())
    : walletTypes;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7950f2,#9775fa)' }}>
            <GitBranch className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Affiliate</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Manage commission plans and track earnings</p>
          </div>
        </div>
        {isAdmin && !showPlanForm && !editingPlan && (
          <Button
            onClick={() => setShowPlanForm(true)}
            className="flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg,#7950f2,#9775fa)', color: '#fff', border: 'none' }}
          >
            <Plus className="w-4 h-4" /> New Plan
          </Button>
        )}
      </div>

      {/* Status message */}
      {planMsg && (
        <div className={`p-3 rounded-lg text-sm font-medium ${
          planMsg.includes('success') || planMsg.includes('deleted')
            ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400'
            : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
        }`}>
          {planMsg}
        </div>
      )}

      {/* ── Admin: Plan Management ─────────────────────────────────────────── */}
      {isAdmin && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-gray-800 dark:text-white">Affiliate Plans</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Commission is credited to the matching wallet when a referred member makes a purchase.
              Each plan type + currency combination must be unique.
            </p>
          </CardHeader>
          <CardContent>
            {/* New plan form */}
            {showPlanForm && (
              <div className="mb-6 p-4 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20 space-y-4">
                <h3 className="text-sm font-semibold text-purple-800 dark:text-purple-300">New Affiliate Plan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Plan Type</label>
                    <select
                      className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2"
                      value={planForm.planType}
                      onChange={(e) => setPlanForm({ ...planForm, planType: e.target.value as AffiliatePlanType })}
                    >
                      <option value="direct_referral">Direct Referral Sales</option>
                      <option value="two_level_reward">2 Level Sales Reward</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Currency</label>
                    <select
                      className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2"
                      value={planForm.currency}
                      onChange={(e) => setPlanForm({ ...planForm, currency: e.target.value, walletTypeId: '' })}
                    >
                      <option value="">— Select currency —</option>
                      {uniqueCurrencies.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur} ({getCurrencySymbol(cur)})
                        </option>
                      ))}
                    </select>
                    {uniqueCurrencies.length === 0 && (
                      <p className="text-xs text-amber-600 mt-1">No wallet types found. Create one in Wallet settings first.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Commission Rate (%)</label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      placeholder="e.g. 5"
                      value={planForm.commissionRate}
                      onChange={(e) => setPlanForm({ ...planForm, commissionRate: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Credit to Wallet Type</label>
                    <select
                      className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2"
                      value={planForm.walletTypeId}
                      onChange={(e) => setPlanForm({ ...planForm, walletTypeId: e.target.value })}
                    >
                      <option value="">— Select wallet type —</option>
                      {filteredWalletTypes.map((wt) => (
                        <option key={wt.id} value={wt.id}>
                          {wt.name} ({wt.currency})
                        </option>
                      ))}
                    </select>
                    {planForm.currency && filteredWalletTypes.length === 0 && (
                      <p className="text-xs text-amber-600 mt-1">No wallet type found for {planForm.currency}. Create one in Wallet settings first.</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <input
                      id="new-plan-active"
                      type="checkbox"
                      checked={planForm.isActive}
                      onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                      className="rounded"
                    />
                    <label htmlFor="new-plan-active" className="text-sm text-gray-700 dark:text-gray-300">Active</label>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => createMutation.mutate()}
                    disabled={!planForm.currency || !planForm.walletTypeId || createMutation.isPending}
                    style={{ background: 'linear-gradient(135deg,#7950f2,#9775fa)', color: '#fff', border: 'none' }}
                  >
                    {createMutation.isPending ? 'Creating…' : 'Create Plan'}
                  </Button>
                  <Button variant="outline" onClick={() => setShowPlanForm(false)}>Cancel</Button>
                </div>
              </div>
            )}

            {/* Plans table */}
            {plansLoading ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading plans…</p>
            ) : plans.length === 0 ? (
              <div className="text-center py-10">
                <GitBranch className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                <p className="text-sm text-gray-500 dark:text-gray-400">No affiliate plans yet. Create one to start rewarding referrals.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[540px]">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">Plan Type</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">Currency</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">Rate</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Wallet</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Status</th>
                      <th className="text-right py-2 font-medium text-gray-600 dark:text-gray-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((plan) => (
                      <>
                        <tr key={plan.id} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="py-3 pr-4 text-gray-800 dark:text-gray-200 font-medium">
                            {PLAN_TYPE_LABELS[plan.planType] ?? plan.planType}
                          </td>
                          <td className="py-3 pr-4 text-gray-700 dark:text-gray-300">
                            {plan.currency} <span className="text-gray-400">({getCurrencySymbol(plan.currency)})</span>
                          </td>
                          <td className="py-3 pr-4 text-purple-700 dark:text-purple-400 font-semibold">
                            {plan.commissionRate}%
                          </td>
                          <td className="py-3 pr-4 text-gray-600 dark:text-gray-400 text-xs hidden sm:table-cell">
                            {walletTypes.find((wt) => wt.id === plan.walletTypeId)?.name ?? plan.walletTypeId.slice(0, 8)}
                          </td>
                          <td className="py-3 pr-4 hidden sm:table-cell">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              plan.isActive
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                            }`}>
                              {plan.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex justify-end gap-1">
                              <button
                                onClick={() => startEdit(plan)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 transition-colors"
                                title="Edit"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm('Delete this affiliate plan?')) deleteMutation.mutate(plan.id);
                                }}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {/* Inline edit row */}
                        {editingPlan?.id === plan.id && (
                          <tr key={`edit-${plan.id}`} className="bg-purple-50 dark:bg-purple-900/10">
                            <td colSpan={6} className="py-3 px-4">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                <div>
                                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Commission Rate (%)</label>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step={0.1}
                                    value={editForm.commissionRate}
                                    onChange={(e) => setEditForm({ ...editForm, commissionRate: parseFloat(e.target.value) || 0 })}
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Credit to Wallet Type</label>
                                  <select
                                    className="w-full text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2"
                                    value={editForm.walletTypeId}
                                    onChange={(e) => setEditForm({ ...editForm, walletTypeId: e.target.value })}
                                  >
                                    <option value="">— Select wallet type —</option>
                                    {editWalletTypes.map((wt) => (
                                      <option key={wt.id} value={wt.id}>
                                        {wt.name} ({wt.currency})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="flex items-center gap-3">
                                  <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                                    <input
                                      type="checkbox"
                                      checked={editForm.isActive}
                                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                                      className="rounded"
                                    />
                                    Active
                                  </label>
                                  <Button
                                    onClick={() => updateMutation.mutate(plan.id)}
                                    disabled={!editForm.walletTypeId || updateMutation.isPending}
                                    style={{ background: 'linear-gradient(135deg,#7950f2,#9775fa)', color: '#fff', border: 'none' }}
                                  >
                                    {updateMutation.isPending ? 'Saving…' : 'Save'}
                                  </Button>
                                  <Button variant="outline" onClick={() => setEditingPlan(null)}>Cancel</Button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Earnings Summary ─────────────────────────────────────────────────── */}
      {summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {summary.map((s) => (
            <Card key={s.currency}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7950f2,#9775fa)' }}>
                    <TrendingUp className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Affiliate Earnings ({s.currency})</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-white">
                      {getCurrencySymbol(s.currency)}{s.totalCommission.toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-400">{s.transactionCount} transaction{s.transactionCount !== 1 ? 's' : ''}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── My Earnings History ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-gray-800 dark:text-white">My Earnings</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Commission earned from referred members' purchases</p>
        </CardHeader>
        <CardContent>
          {earningsLoading ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Loading earnings…</p>
          ) : earnings.length === 0 && earningsPage === 1 ? (
            <div className="text-center py-10">
              <TrendingUp className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No earnings yet. Start referring members!</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[480px]">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">From Member</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Order Type</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">Plan</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Sale Amount</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400">Commission</th>
                      <th className="text-left py-2 pr-4 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Level</th>
                      <th className="text-left py-2 font-medium text-gray-600 dark:text-gray-400 hidden sm:table-cell">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earnings.map((tx) => {
                      const plan = plans.find((p) => p.id === tx.affiliatePlanId);
                      return (
                        <tr key={tx.id} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="py-3 pr-4">
                            <div className="font-medium text-gray-800 dark:text-gray-200">
                              {tx.sourceFirstName || tx.sourceLastName
                                ? `${tx.sourceFirstName ?? ''} ${tx.sourceLastName ?? ''}`.trim()
                                : tx.sourceMemberNo ?? tx.sourceMemberId.slice(0, 8)}
                            </div>
                            {tx.sourceMemberNo && (
                              <div className="text-xs text-gray-400">#{tx.sourceMemberNo}</div>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-gray-600 dark:text-gray-400 capitalize hidden sm:table-cell">
                            <div>{tx.orderType.replace(/_/g, ' ')}</div>
                            {tx.orderRef && <div className="text-xs text-gray-400">#{tx.orderRef.slice(0, 8)}</div>}
                          </td>
                          <td className="py-3 pr-4">
                            {plan ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 whitespace-nowrap">
                                {PLAN_TYPE_LABELS[plan.planType] ?? plan.planType}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-gray-700 dark:text-gray-300 hidden sm:table-cell">
                            {getCurrencySymbol(tx.currency)}{tx.saleAmount.toFixed(2)}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-green-600 dark:text-green-400">
                              +{getCurrencySymbol(tx.currency)}{tx.commissionAmount.toFixed(2)}
                            </div>
                            <div className="text-xs text-gray-400">({tx.commissionRate}%)</div>
                          </td>
                          <td className="py-3 pr-4 hidden sm:table-cell">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              tx.level === 1
                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            }`}>
                              Level {tx.level}
                            </span>
                          </td>
                          <td className="py-3 text-gray-500 dark:text-gray-400 text-xs hidden sm:table-cell">
                            {formatDate(tx.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <Button
                  variant="outline"
                  onClick={() => setEarningsPage((p) => Math.max(1, p - 1))}
                  disabled={earningsPage === 1}
                  className="flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </Button>
                <span className="text-sm text-gray-500 dark:text-gray-400">Page {earningsPage} of {earningsTotalPages}</span>
                <Button
                  variant="outline"
                  onClick={() => setEarningsPage((p) => p + 1)}
                  disabled={earningsPage >= earningsTotalPages}
                  className="flex items-center gap-1"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
