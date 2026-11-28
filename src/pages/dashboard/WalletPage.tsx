import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Wallet, Plus, Search, X, ArrowDownLeft, ArrowUpRight, History, CreditCard, MessageCircle, Loader2,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useProject } from '@/contexts/ProjectContext';
import { membersApi } from '@/api/members';
import { walletApi } from '@/api/wallet';
import { creditApi } from '@/api/credit';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { DynamicWalletType, DynamicWallet, WalletTransaction, ProjectMember } from '@/types';

const PAGE_SIZE = 10;

export default function WalletPage() {
  const { activeProject, activeMemberRole } = useProject();
  const canTransact = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
  const canManageTypes = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [sendingBalance, setSendingBalance] = useState(false);

  const handleSendBalanceWhatsApp = async (m: ProjectMember) => {
    if (!m.phone) {
      toast('Member has no phone number.', 'error');
      return;
    }
    try {
      setSendingBalance(true);
      await creditApi.resendBalanceWhatsApp({ phone: m.phone, memberId: m.id });
      toast(`Balance WhatsApp notification sent to ${m.phone}!`, 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to send WhatsApp message.';
      toast(msg, 'error');
    } finally {
      setSendingBalance(false);
    }
  };

  // Auto-load own member on mount
  const { data: myMemberData } = useQuery({
    queryKey: ['my-member-wallet', activeProject?.id],
    queryFn: () => membersApi.getMyMember(),
    enabled: !!activeProject,
    staleTime: 60_000,
  });
  const myMember = (myMemberData?.data as any)?.data as ProjectMember | undefined;

  // ── Member typeahead ──────────────────────────────────────────────────────
  const [lookupQ, setLookupQ] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const _searchRef = useRef<HTMLDivElement>(null);
  const [selectedMember, setSelectedMember] = useState<ProjectMember | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);

  // ── Transaction form ──────────────────────────────────────────────────────
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [refNo, setRefNo] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txMsg, setTxMsg] = useState('');

  // ── History filters ───────────────────────────────────────────────────────
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTypeId, setHistoryTypeId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'topup' | 'spend'>('all');



  // ── Wallet type form ──────────────────────────────────────────────────────
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [typeForm, setTypeForm] = useState({ name: '', description: '', currency: '' });
  const [typeMsg, setTypeMsg] = useState('');

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: suggestData } = useQuery({
    queryKey: ['member-suggest-wallet', activeProject?.id, lookupQ],
    queryFn: () => membersApi.listMembers({ search: lookupQ, page: 1, pageSize: 6 }),
    enabled: !!activeProject && lookupQ.length >= 2 && !selectedMember,
    staleTime: 30_000,
  });
  const suggestions: ProjectMember[] = (suggestData?.data?.data as any)?.data ?? [];

  const { data: walletTypesData } = useQuery({
    queryKey: ['wallet-types', activeProject?.id],
    queryFn: () => walletApi.listWalletTypes(activeProject!.id),
    enabled: !!activeProject,
  });
  const walletTypes: DynamicWalletType[] = (walletTypesData?.data?.data as any) ?? [];

  const { data: walletsData, refetch: refetchWallets } = useQuery({
    queryKey: ['wallets', activeProject?.id, selectedMember?.id],
    queryFn: () => walletApi.listWallets({ projectMemberId: selectedMember!.id }),
    enabled: !!activeProject && !!selectedMember,
  });
  const memberWallets: DynamicWallet[] = (walletsData?.data?.data as any) ?? [];

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['wallet-history', activeProject?.id, selectedMember?.id, historyTypeId, dateFrom, dateTo, txTypeFilter, historyPage],
    queryFn: () =>
      walletApi.listTransactions({
        dslCriteria: {
          ...(selectedMember ? { project_member_id: selectedMember.id } : {}),
          ...(historyTypeId ? { dynamic_wallet_type_id: historyTypeId } : {}),
          ...(dateFrom ? { date_from: new Date(dateFrom).toISOString() } : {}),
          ...(dateTo ? { date_to: new Date(dateTo + 'T23:59:59').toISOString() } : {}),
          ...(txTypeFilter !== 'all' ? { tx_type: txTypeFilter } : {}),
        },
        page: historyPage,
        pageSize: PAGE_SIZE,
      }),
    enabled: !!activeProject,
  });
  const pagedResp = (historyData?.data as any);
  const historyRaw = pagedResp?.data;
  const historyTxs: WalletTransaction[] = Array.isArray(historyRaw?.data)
    ? historyRaw.data
    : Array.isArray(historyRaw)
    ? historyRaw
    : Array.isArray(pagedResp)
    ? pagedResp
    : [];
  const historyTotal: number = pagedResp?.totalItems ?? historyRaw?.totalItems ?? historyTxs.length;
  const historyTotalPages: number = pagedResp?.totalPages ?? historyRaw?.totalPages ?? (historyTotal > 0 ? Math.ceil(historyTotal / PAGE_SIZE) : 1);

  // ── Mutations ─────────────────────────────────────────────────────────────
  const txMutation = useMutation({
    mutationFn: () =>
      walletApi.createTransaction({
        projectMemberId: selectedMember!.id,
        dynamicWalletTypeId: selectedTypeId,
        amountIn: direction === 'in' ? Math.abs(Number(amount)) : 0,
        amountOut: direction === 'out' ? Math.abs(Number(amount)) : 0,
        refNo,
        description: txDesc,
        remarks: '',
      }),
    onSuccess: () => {
      setTxMsg(direction === 'in' ? 'Credit added successfully!' : 'Debit applied successfully!');
      setAmount('');
      setRefNo('');
      setTxDesc('');
      queryClient.invalidateQueries({ queryKey: ['wallets', activeProject?.id, selectedMember?.id] });
      queryClient.invalidateQueries({ queryKey: ['wallet-history', activeProject?.id, selectedMember?.id] });
      setTimeout(() => setTxMsg(''), 3000);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error ?? 'Transaction failed.';
      setTxMsg(msg);
      setTimeout(() => setTxMsg(''), 4000);
    },
  });

  const autoCode = (name: string) =>
    name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

  const addTypeMutation = useMutation({
    mutationFn: () =>
      walletApi.addWalletType({
        code: autoCode(typeForm.name),
        name: typeForm.name,
        description: typeForm.description,
        currency: typeForm.currency.trim().toUpperCase() || 'MYR',
      }),
    onSuccess: () => {
      setTypeMsg('Wallet type created!');
      setTypeForm({ name: '', description: '', currency: '' });
      setShowTypeForm(false);
      queryClient.invalidateQueries({ queryKey: ['wallet-types', activeProject?.id] });
      setTimeout(() => setTypeMsg(''), 3000);
    },
    onError: () => {
      setTypeMsg('Failed to create wallet type.');
      setTimeout(() => setTypeMsg(''), 3000);
    },
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getMemberDisplayName = (m?: ProjectMember | null): string => {
    if (!m) return '';
    const fullName = [m.firstName, m.lastName].filter(Boolean).join(' ').trim();
    return fullName || m.phone || m.email || m.memberNo || 'Customer';
  };

  const selectMember = (member: ProjectMember) => {
    setLookupQ(getMemberDisplayName(member));
    setShowSuggestions(false);
    setSelectedMember(member);
    setLookupError('');
    setSelectedTypeId('');
    setHistoryPage(1);
    setHistoryTypeId('');

    // Force fresh wallet snapshot/history when changing members.
    queryClient.invalidateQueries({ queryKey: ['wallets', activeProject?.id, member.id] });
    queryClient.invalidateQueries({ queryKey: ['wallet-history', activeProject?.id, member.id] });
  };

  const findMemberFromQuery = async (q: string): Promise<ProjectMember | null | 'ambiguous'> => {
    try {
      const exactRes = await membersApi.lookupMember(q);
      const exact = exactRes.data?.data;
      if (exact) return exact;
    } catch {
      // Not an email or member number — fall through to name search.
    }

    const listRes = await membersApi.listMembers({ search: q, page: 1, pageSize: 2 });
    const list = ((listRes.data?.data as any)?.data ?? []) as ProjectMember[];
    if (list.length > 1) return 'ambiguous';
    return list[0] ?? null;
  };

  const handleLookup = async () => {
    const query = (lookupQ || '').trim();
    if (!query || !activeProject) return;

    // If the box still contains the current member's display name, just refresh
    // their data — no need for a new lookup that would fail on free-text names.
    if (selectedMember) {
      const displayName = getMemberDisplayName(selectedMember);
      if (query === displayName) {
        queryClient.invalidateQueries({ queryKey: ['wallets', activeProject?.id, selectedMember.id] });
        queryClient.invalidateQueries({ queryKey: ['wallet-history', activeProject?.id, selectedMember.id] });
        return;
      }
    }

    setLookupLoading(true);
    setLookupError('');
    setSelectedMember(null);
    setShowSuggestions(false);
    try {
      const m = await findMemberFromQuery(query);
      if (m === 'ambiguous') {
        setLookupError('Multiple members found with that name. Please search by email or member number (e.g. COLI00000001).');
        return;
      }
      if (!m) { setLookupError('Member not found.'); return; }
      selectMember(m);
    } catch {
      setLookupError('Member not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const clearMember = () => {
    setSelectedMember(null);
    setLookupQ('');
    setShowSuggestions(false);
    setLookupError('');
    setSelectedTypeId('');
    setAmount('');
    setRefNo('');
    setTxDesc('');
    setTxMsg('');
  };

  const getWalletBalance = (typeId: string): number => {
    const raw = memberWallets.find((w) => w.dynamicWalletTypeId === typeId)?.balance ?? 0;
    const n = Number(raw);
    return isNaN(n) ? 0 : n;
  };

  const selectedTypeName = walletTypes.find((t) => t.id === selectedTypeId)?.name ?? '';
  const selectedWalletType = walletTypes.find((t) => t.id === selectedTypeId);

  const getCurrencySymbol = (currency: string) => {
    const symbols: Record<string, string> = {
      MYR: 'RM', USD: '$', SGD: 'S$', EUR: '€', GBP: '£', AUD: 'A$',
      CAD: 'C$', HKD: 'HK$', JPY: '¥', CNY: '¥', THB: '฿', IDR: 'Rp',
      PHP: '₱', INR: '₹', TWD: 'NT$', KRW: '₩', VND: '₫', BND: 'B$',
    };
    return symbols[currency?.toUpperCase()] ?? currency;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Wallet</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage credits for{' '}
          <span className="font-medium text-gray-700">{activeProject?.name ?? 'your association'}</span>
        </p>
      </div>

      {!activeProject && (
        <Card className="p-8 text-center">
          <p className="text-gray-500">Select an association first.</p>
        </Card>
      )}

      {activeProject && (
        <div className="space-y-6">

          {/* ── Member Search ─────────────────────────────────────────── */}
          <Card className="overflow-visible">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Search size={18} className="text-[#7950f2]" />
                <h3 className="font-bold text-gray-900">{canTransact ? 'Find Member' : 'My Wallet'}</h3>
              </div>
            </CardHeader>
            <CardContent>
              <div className="relative mb-3" ref={_searchRef}>
                {canTransact ? (
                  <>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Search by name, email or Member No…"
                        value={lookupQ}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLookupQ(val);
                          setShowSuggestions(true);
                          if (!val.trim()) {
                            setSelectedMember(null);
                          }
                        }}
                        onFocus={() => { if (lookupQ.length >= 2) setShowSuggestions(true); }}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        onKeyDown={(e) => e.key === 'Enter' && handleLookup()}
                      />
                      <Button onClick={handleLookup} loading={lookupLoading} variant="outline" className="shrink-0">
                        Search
                      </Button>
                    </div>
                    {showSuggestions && suggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                        {suggestions.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={(e) => { e.preventDefault(); selectMember(m); }}
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-purple-50 transition-colors text-left"
                          >
                            <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                              <span className="text-xs font-semibold text-[#7950f2]">
                                {(m.firstName?.[0] || m.lastName?.[0] || m.phone?.[0] || m.email?.[0] || '?').toUpperCase()}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {getMemberDisplayName(m)}
                              </p>
                              <p className="text-xs text-gray-400 truncate">{m.phone || m.email || m.memberNo || ''}</p>
                            </div>
                            {m.memberNo && <span className="text-xs font-mono text-purple-300 shrink-0">{m.memberNo}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              {lookupError && <p className="text-sm text-red-500 mb-2">{lookupError}</p>}

              {selectedMember && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                    <span className="text-sm font-semibold text-[#7950f2]">
                      {(selectedMember.firstName?.[0] || selectedMember.lastName?.[0] || selectedMember.phone?.[0] || selectedMember.email?.[0] || '?').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 leading-tight">
                      {getMemberDisplayName(selectedMember)}
                    </p>
                    <p className="text-xs text-gray-500">{selectedMember.phone || selectedMember.email || ''}</p>
                    {selectedMember.memberNo && (
                      <p className="text-xs font-mono text-purple-400 mt-0.5">{selectedMember.memberNo}</p>
                    )}
                  </div>

                  {/* Wallet balance pills */}
                  <div className="flex flex-wrap gap-2 flex-1 justify-end items-center">
                    {walletTypes.length === 0 ? (
                      <span className="text-xs text-gray-400">No wallet types yet</span>
                    ) : walletTypes.map((wt) => (
                      <div
                        key={wt.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-100"
                      >
                        <CreditCard size={12} className="text-[#7950f2]" />
                        <span className="text-xs font-medium text-gray-700">{wt.name}</span>
                        <span className="text-sm font-bold text-[#7950f2]">
                          {getCurrencySymbol(wt.currency)}&nbsp;{getWalletBalance(wt.id).toFixed(2)}
                        </span>
                      </div>
                    ))}

                    {selectedMember.phone && (
                      <button
                        onClick={() => handleSendBalanceWhatsApp(selectedMember)}
                        disabled={sendingBalance}
                        title="Send Current Balance via WhatsApp"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {sendingBalance ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <MessageCircle size={13} />
                        )}
                        <span>WhatsApp Balance</span>
                      </button>
                    )}
                  </div>

                  <button onClick={clearMember} className="text-gray-300 hover:text-gray-500 transition-colors cursor-pointer shrink-0">
                    {canTransact && <X size={16} />}
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* No wallet types CTA for admins */}
          {selectedMember && walletTypes.length === 0 && canManageTypes && (
            <Card>
              <CardContent>
                {!showTypeForm ? (
                  <div className="text-center py-10">
                    <CreditCard size={40} className="mx-auto mb-3 text-purple-200" />
                    <h3 className="text-lg font-bold text-gray-900 mb-1">Set up your first wallet</h3>
                    <p className="text-sm text-gray-500 mb-4 max-w-sm mx-auto">
                      Before you can credit or debit members, you need to create at least one wallet type
                      (e.g. <span className="font-medium">Store Credits</span>, <span className="font-medium">Voucher Points</span>).
                    </p>
                    <Button onClick={() => setShowTypeForm(true)}>
                      <Plus size={14} /> Create Wallet Type
                    </Button>
                  </div>
                ) : (
                  <div className="py-4">
                    <h3 className="text-lg font-bold text-gray-900 mb-4">Create Wallet Type</h3>
                    {typeMsg && (
                      <div className={`mb-3 px-4 py-2 rounded-xl text-sm border ${
                        typeMsg.includes('created') ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-red-50 border-red-100 text-red-600'
                      }`}>
                        {typeMsg}
                      </div>
                    )}
                    <div className="grid sm:grid-cols-2 gap-3 mb-3">
                      <div>
                        <Input
                          label="Name"
                          placeholder="e.g. Store Credits"
                          value={typeForm.name}
                          onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                        />
                        {typeForm.name && (
                          <p className="mt-1 text-xs text-gray-400">
                            Code: <span className="font-mono text-[#7950f2]">{autoCode(typeForm.name)}</span>
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                          <select
                            value={typeForm.currency}
                            onChange={(e) => setTypeForm({ ...typeForm, currency: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-300"
                          >
                            <option value="">Select currency</option>
                            {['MYR','USD','SGD','EUR','GBP','AUD','CAD','HKD','JPY','CNY','THB','IDR','PHP','INR','TWD','KRW','VND','BND'].map(c => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                        <Input
                          label="Description"
                          placeholder="Optional"
                          value={typeForm.description}
                          onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => addTypeMutation.mutate()} loading={addTypeMutation.isPending}>
                        Create
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setShowTypeForm(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {selectedMember && walletTypes.length === 0 && !canManageTypes && (
            <Card>
              <CardContent>
                <div className="text-center py-10">
                  <CreditCard size={40} className="mx-auto mb-3 text-gray-200" />
                  <p className="text-sm text-gray-500">No wallets have been set up for this association yet.</p>
                </div>
              </CardContent>
            </Card>
          )}

          {walletTypes.length > 0 && (
            <div className={`grid ${selectedMember && canTransact ? 'lg:grid-cols-2' : 'grid-cols-1'} gap-6`}>

              {/* ── Credit / Debit ─────────────────────────────────────── */}
              {canTransact && selectedMember && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Wallet size={18} className="text-[#7950f2]" />
                      <h3 className="font-bold text-gray-900">Adjust Balance</h3>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {txMsg && (
                        <div className={`px-4 py-3 rounded-xl text-sm border ${
                          txMsg.includes('success') || txMsg.includes('added') || txMsg.includes('applied')
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                            : 'bg-red-50 border-red-100 text-red-600'
                        }`}>
                          {txMsg}
                        </div>
                      )}

                      {/* Wallet type selector */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Wallet</label>
                        <select
                          value={selectedTypeId}
                          onChange={(e) => setSelectedTypeId(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-300"
                        >
                          <option value="">— Select wallet —</option>
                          {walletTypes.map((wt) => (
                            <option key={wt.id} value={wt.id}>
                              {wt.name} ({wt.currency}) — balance: {getCurrencySymbol(wt.currency)} {getWalletBalance(wt.id).toFixed(2)}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Credit In / Debit Out toggle */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDirection('in')}
                          className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-semibold text-sm cursor-pointer ${
                            direction === 'in'
                              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                              : 'border-gray-200 bg-white text-gray-400 hover:border-gray-300'
                          }`}
                        >
                          <ArrowDownLeft size={18} />
                          Credit In
                        </button>
                        <button
                          type="button"
                          onClick={() => setDirection('out')}
                          className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all font-semibold text-sm cursor-pointer ${
                            direction === 'out'
                              ? 'border-red-400 bg-red-50 text-red-600'
                              : 'border-gray-200 bg-white text-gray-400 hover:border-gray-300'
                          }`}
                        >
                          <ArrowUpRight size={18} />
                          Debit Out
                        </button>
                      </div>

                      <Input
                        label="Amount"
                        type="number"
                        placeholder="0.00"
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />

                      <Input
                        label="Reference No. (optional)"
                        placeholder="e.g. INV-2026-001"
                        value={refNo}
                        onChange={(e) => setRefNo(e.target.value)}
                      />

                      <Input
                        label="Description (optional)"
                        placeholder="Reason for adjustment"
                        value={txDesc}
                        onChange={(e) => setTxDesc(e.target.value)}
                      />

                      {selectedTypeId && (
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50 border border-purple-100">
                          <span className="text-xs text-gray-500">{selectedTypeName}{selectedWalletType?.currency ? ` · ${selectedWalletType.currency}` : ''}</span>
                          <span className="text-sm font-bold text-[#7950f2]">
                            Balance: {getCurrencySymbol(selectedWalletType?.currency ?? '')} {getWalletBalance(selectedTypeId).toFixed(2)}
                          </span>
                        </div>
                      )}

                      <Button
                        onClick={() => txMutation.mutate()}
                        loading={txMutation.isPending}
                        disabled={!selectedTypeId || !amount || Number(amount) <= 0}
                        className={`w-full ${direction === 'out' ? 'bg-red-500 hover:bg-red-600' : 'bg-[#7950f2] hover:bg-[#6741d9]'}`}
                      >
                        {direction === 'in' ? '＋ Add Credit' : '－ Debit Balance'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── Transaction History ─────────────────────────────────── */}
              <Card className={canTransact ? '' : 'lg:col-span-2'}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <History size={18} className="text-[#7950f2]" />
                      <h3 className="font-bold text-gray-900">
                        {selectedMember
                          ? `Transaction History (${getMemberDisplayName(selectedMember)})`
                          : 'Overall Wallet Transactions Report'}
                      </h3>
                    </div>
                    {historyTotal > 0 && (
                      <span className="text-xs font-semibold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-100 shrink-0">
                        {historyTotal} records
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Transaction filters: type, wallet type, date range */}
                  <div className="space-y-2 mb-4 bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <div className="flex gap-2">
                      {(['all', 'topup', 'spend'] as const).map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => { setTxTypeFilter(t); setHistoryPage(1); }}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                            txTypeFilter === t
                              ? t === 'topup' ? 'bg-emerald-500 text-white' : t === 'spend' ? 'bg-red-500 text-white' : 'bg-[#7950f2] text-white'
                              : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          {t === 'all' ? 'All Types' : t === 'topup' ? 'Top-Up Only' : 'Debit Only'}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">From Date</label>
                        <input
                          type="date"
                          value={dateFrom}
                          onChange={(e) => { setDateFrom(e.target.value); setHistoryPage(1); }}
                          className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">To Date</label>
                        <input
                          type="date"
                          value={dateTo}
                          onChange={(e) => { setDateTo(e.target.value); setHistoryPage(1); }}
                          className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-white"
                        />
                      </div>
                    </div>

                    {walletTypes.length > 1 && (
                      <select
                        value={historyTypeId}
                        onChange={(e) => { setHistoryTypeId(e.target.value); setHistoryPage(1); }}
                        className="w-full px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-300 bg-white"
                      >
                        <option value="">All wallet types</option>
                        {walletTypes.map((wt) => (
                          <option key={wt.id} value={wt.id}>{wt.name}</option>
                        ))}
                      </select>
                    )}

                    {(dateFrom || dateTo || txTypeFilter !== 'all' || historyTypeId) && (
                      <button
                        onClick={() => {
                          setDateFrom('');
                          setDateTo('');
                          setTxTypeFilter('all');
                          setHistoryTypeId('');
                          setHistoryPage(1);
                        }}
                        className="text-[11px] font-bold text-purple-600 hover:text-purple-800 transition-colors cursor-pointer w-full text-right"
                      >
                        Clear History Filters ✕
                      </button>
                    )}
                  </div>

                  {historyLoading ? (
                    <div className="space-y-2">
                      {[...Array(4)].map((_, i) => (
                        <div key={i} className="h-12 bg-gray-100 rounded-xl animate-pulse" />
                      ))}
                    </div>
                  ) : historyTxs.length === 0 ? (
                    <div className="text-center py-8">
                      <History size={32} className="mx-auto mb-2 text-gray-200" />
                      <p className="text-sm text-gray-400">No transactions yet</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1">
                        {historyTxs.map((tx) => {
                          const isCredit = Number(tx.amountIn || 0) > 0;
                          const amount = isCredit ? Number(tx.amountIn || 0) : Number(tx.amountOut || 0);
                          const txWalletType = walletTypes.find((t) => t.id === tx.dynamicWalletTypeId);
                          const typeName = txWalletType?.name ?? '—';
                          const txCurrencySymbol = getCurrencySymbol(txWalletType?.currency ?? '');
                          const cust = tx.projectMember;
                          const custName = cust
                            ? getMemberDisplayName(cust)
                            : 'Customer';

                          return (
                            <div
                              key={tx.id}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors"
                            >
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isCredit ? 'bg-emerald-100' : 'bg-red-100'}`}>
                                {isCredit
                                  ? <ArrowDownLeft size={16} className="text-emerald-600" />
                                  : <ArrowUpRight size={16} className="text-red-500" />
                                }
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-gray-900 truncate">
                                  {custName}
                                </p>
                                <p className="text-xs text-gray-500 truncate">
                                  {tx.description || typeName}
                                  {tx.refNo ? ` · ${tx.refNo}` : ''}
                                  {cust?.phone ? ` · ${cust.phone}` : ''}
                                </p>
                                {tx.createdBy && (
                                  <p className="text-[11px] text-purple-600 font-medium truncate mt-0.5">
                                    Done by: <span className="font-semibold text-gray-700">{tx.createdBy}</span>
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p className={`text-sm font-bold ${isCredit ? 'text-emerald-600' : 'text-red-500'}`}>
                                  {isCredit ? '+' : '-'}{txCurrencySymbol}{amount.toFixed(2)}
                                </p>
                                <p className="text-xs text-gray-400">
                                  {new Date(tx.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {historyTotalPages > 1 && (
                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                            disabled={historyPage <= 1}
                          >
                            ← Prev
                          </Button>
                          <span className="text-xs text-gray-400">
                            Page {historyPage} / {historyTotalPages}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                            disabled={historyPage >= historyTotalPages}
                          >
                            Next →
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}



        </div>
      )}
    </div>
  );
}

