import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Coins, Search, User, X, ArrowUpCircle, ArrowDownCircle, History, Pencil, Trash2 } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { membersApi, pointsApi } from '@/api/members';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { PointsRule, ProjectMember } from '@/types';

const PAGE_SIZE = 10;

export default function PointsPage() {
  const { activeProject, activeMemberRole } = useProject();
  const canAward = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
  const canManageRules = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();

  // Auto-load own member record on mount
  const { data: myMemberData } = useQuery({
    queryKey: ['my-member', activeProject?.id],
    queryFn: () => membersApi.getMyMember(),
    enabled: !!activeProject,
    staleTime: 60_000,
  });
  const myMember = (myMemberData?.data as any)?.data as ProjectMember | undefined;

  // Rule form
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [editingRule, setEditingRule] = useState<PointsRule | null>(null);
  const [ruleForm, setRuleForm] = useState({ actionType: '', customActionType: '', points: '', description: '' });

  // Member lookup / typeahead
  const [lookupQ, setLookupQ] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const _searchRef = useRef<HTMLDivElement>(null);
  const [lookedUpMember, setLookedUpMember] = useState<ProjectMember | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  // Adjust points form — direction: 'in' = positive, 'out' = negative (deduct)
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [adjustAmt, setAdjustAmt] = useState('');
  const [adjustDesc, setAdjustDesc] = useState('');
  const [adjustMsg, setAdjustMsg] = useState('');

  // History pagination
  const [historyPage, setHistoryPage] = useState(1);

  // Auto-select own member when data loads (only if nothing is selected yet)
  useEffect(() => {
    if (myMember && !lookedUpMember) {
      selectMember(myMember);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myMember?.id]);

  const { data: rulesData, isLoading: rulesLoading } = useQuery({
    queryKey: ['points-rules', activeProject?.id],
    queryFn: () => pointsApi.listRules(activeProject!.id),
    enabled: !!activeProject,
  });
  const rules: PointsRule[] = rulesData?.data?.data ?? [];

  const { data: suggestData } = useQuery({
    queryKey: ['member-suggest', activeProject?.id, lookupQ],
    queryFn: () => membersApi.listMembers({ search: lookupQ, page: 1, pageSize: 6 }),
    enabled: !!activeProject && lookupQ.length >= 2 && !lookedUpMember,
    staleTime: 30_000,
  });
  const suggestions: ProjectMember[] = (suggestData?.data?.data as any)?.data ?? [];

  // Transaction history for the selected member
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['points-history', activeProject?.id, lookedUpMember?.id, historyPage],
    queryFn: () =>
      pointsApi.getHistory({
        dslCriteria: { project_member_id: lookedUpMember!.id },
        page: historyPage,
        pageSize: PAGE_SIZE,
      }),
    enabled: !!activeProject && !!lookedUpMember,
  });
  const historyTxs: any[] = (historyData?.data as any)?.data ?? [];
  const historyTotal: number = (historyData?.data as any)?.totalItems ?? 0;
  const historyTotalPages: number = (historyData?.data as any)?.totalPages ?? 1;

  const saveRuleMutation = useMutation({
    mutationFn: () =>
      pointsApi.saveRule({
        actionType: (ruleForm.actionType === 'CUSTOM' ? ruleForm.customActionType : ruleForm.actionType).toUpperCase().replace(/\s+/g, '_'),
        points: Number(ruleForm.points),
        description: ruleForm.description,
        appProjectId: activeProject!.id,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['points-rules', activeProject?.id] });
      setShowRuleForm(false);
      setEditingRule(null);
      setRuleForm({ actionType: '', customActionType: '', points: '', description: '' });
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: string) => pointsApi.deleteRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['points-rules', activeProject?.id] });
    },
  });

  const startEditRule = (rule: PointsRule) => {
    setEditingRule(rule);
    setRuleForm({
      actionType: rule.actionType,
      customActionType: '',
      points: String(rule.points),
      description: rule.description ?? '',
    });
    setShowRuleForm(true);
  };

  const adjustMutation = useMutation({
    mutationFn: () => {
      const pts = direction === 'in' ? Math.abs(Number(adjustAmt)) : -Math.abs(Number(adjustAmt));
      return pointsApi.award({
        projectMemberId: lookedUpMember!.id,
        points: pts,
        actionType: 'MANUAL_AWARD',
        description: adjustDesc,
      });
    },
    onSuccess: async () => {
      setAdjustMsg(direction === 'in' ? 'Points added successfully!' : 'Points deducted successfully!');
      setAdjustAmt('');
      setAdjustDesc('');
      queryClient.invalidateQueries({ queryKey: ['points-history', activeProject?.id, lookedUpMember?.id] });
      if (lookedUpMember && activeProject) {
        try {
          const res = await pointsApi.getBalance(lookedUpMember.id, activeProject.id);
          const b = (res.data?.data as { totalPoints?: number })?.totalPoints;
          setBalance(typeof b === 'number' ? b : null);
        } catch { /* ignore */ }
      }
      setTimeout(() => setAdjustMsg(''), 3000);
    },
    onError: () => {
      setAdjustMsg('Failed to adjust points. Please try again.');
      setTimeout(() => setAdjustMsg(''), 3000);
    },
  });

  const getMemberDisplayName = (m?: ProjectMember | null): string => {
    if (!m) return '';
    const fullName = [m.firstName, m.lastName].filter(Boolean).join(' ').trim();
    return fullName || m.phone || m.email || m.memberNo || 'Customer';
  };

  const selectMember = async (member: ProjectMember) => {
    setLookupQ(getMemberDisplayName(member));
    setShowSuggestions(false);
    setLookedUpMember(member);
    setLookupError('');
    setBalance(null);
    setHistoryPage(1);
    queryClient.invalidateQueries({ queryKey: ['points-history', activeProject?.id, member.id] });
    if (activeProject) {
      try {
        const balRes = await pointsApi.getBalance(member.id, activeProject.id);
        const b = (balRes.data?.data as { totalPoints?: number })?.totalPoints;
        setBalance(typeof b === 'number' ? b : 0);
      } catch { setBalance(0); }
    }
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
    // their balance and history — no need for a new lookup.
    if (lookedUpMember) {
      const displayName = getMemberDisplayName(lookedUpMember);
      if (query === displayName) {
        queryClient.invalidateQueries({ queryKey: ['points-history', activeProject?.id, lookedUpMember.id] });
        try {
          const balRes = await pointsApi.getBalance(lookedUpMember.id, activeProject.id);
          const b = (balRes.data?.data as { totalPoints?: number })?.totalPoints;
          setBalance(typeof b === 'number' ? b : 0);
        } catch { /* ignore */ }
        return;
      }
    }

    setLookupLoading(true);
    setLookupError('');
    setLookedUpMember(null);
    setBalance(null);
    setHistoryPage(1);
    setShowSuggestions(false);
    try {
      const member = await findMemberFromQuery(query);
      if (member === 'ambiguous') {
        setLookupError('Multiple members found with that name. Please search by email or member number (e.g. COLI00000001).');
        return;
      }
      if (!member) { setLookupError('Member not found.'); return; }
      await selectMember(member);
    } catch {
      setLookupError('Member not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const clearMember = () => {
    setLookedUpMember(null);
    setBalance(null);
    setLookupQ('');
    setShowSuggestions(false);
    setLookupError('');
    setAdjustAmt('');
    setAdjustDesc('');
    setAdjustMsg('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Points System</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage points for{' '}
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

          {/* ── Member Search ── */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Search size={18} className="text-[#3b5bdb]" />
                <h3 className="font-bold text-gray-900">{canAward ? 'Find Member' : 'My Points'}</h3>
              </div>
            </CardHeader>
            <CardContent>
              <div className="relative mb-3" ref={_searchRef}>
                {canAward ? (
                  <>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Search by name, email or Member No…"
                        value={lookupQ}
                        onChange={(e) => {
                          setLookupQ(e.target.value);
                          setShowSuggestions(true);
                          if (lookedUpMember) setLookedUpMember(null);
                        }}
                        onFocus={() => { if (lookupQ.length >= 2) setShowSuggestions(true); }}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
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
                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-indigo-50 transition-colors text-left"
                          >
                            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                              <span className="text-xs font-semibold text-[#3b5bdb]">
                                {(m.firstName?.[0] || m.lastName?.[0] || m.phone?.[0] || m.email?.[0] || '?').toUpperCase()}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {getMemberDisplayName(m)}
                              </p>
                              <p className="text-xs text-gray-400 truncate">{m.phone || m.email || m.memberNo || ''}</p>
                            </div>
                            {m.memberNo && <span className="text-xs font-mono text-indigo-300 shrink-0">{m.memberNo}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
              {lookupError && <p className="text-sm text-red-500">{lookupError}</p>}

              {lookedUpMember && (
                <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                    <span className="text-sm font-semibold text-[#3b5bdb]">
                      {(lookedUpMember.firstName?.[0] || lookedUpMember.lastName?.[0] || lookedUpMember.phone?.[0] || lookedUpMember.email?.[0] || '?').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 leading-tight">
                      {getMemberDisplayName(lookedUpMember)}
                    </p>
                    <p className="text-xs text-gray-500">{lookedUpMember.phone || lookedUpMember.email || ''}</p>
                    {lookedUpMember.memberNo && (
                      <p className="text-xs font-mono text-indigo-400 mt-0.5">{lookedUpMember.memberNo}</p>
                    )}
                    {lookedUpMember.rankingName && (
                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-xs bg-purple-50 text-purple-700">
                        {lookedUpMember.rankingIcon} {lookedUpMember.rankingName}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-3xl font-extrabold ${(balance ?? 0) >= 0 ? 'text-orange-500' : 'text-red-500'}`}>
                      {balance ?? 0}
                    </p>
                    <p className="text-xs text-gray-400">points</p>
                  </div>
                  <button onClick={clearMember} className="text-gray-300 hover:text-gray-500 transition-colors cursor-pointer">
                    {canAward && <X size={16} />}
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          {lookedUpMember && (
            <div className="grid lg:grid-cols-2 gap-6">

              {/* ── Adjust Points ── */}
              {canAward && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Coins size={18} className="text-orange-500" />
                      <h3 className="font-bold text-gray-900">Adjust Points</h3>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {adjustMsg && (
                        <div className={`px-4 py-3 rounded-xl text-sm border ${
                          adjustMsg.includes('success')
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                            : 'bg-red-50 border-red-100 text-red-600'
                        }`}>
                          {adjustMsg}
                        </div>
                      )}

                      {/* Point In / Point Out toggle */}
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
                          <ArrowUpCircle size={18} />
                          Point In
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
                          <ArrowDownCircle size={18} />
                          Point Out
                        </button>
                      </div>

                      <Input
                        label="Amount"
                        type="number"
                        placeholder="e.g. 100"
                        min="1"
                        value={adjustAmt}
                        onChange={(e) => setAdjustAmt(e.target.value)}
                      />

                      <Input
                        label="Description (optional)"
                        placeholder="Reason for adjustment"
                        value={adjustDesc}
                        onChange={(e) => setAdjustDesc(e.target.value)}
                      />

                      <Button
                        onClick={() => adjustMutation.mutate()}
                        loading={adjustMutation.isPending}
                        disabled={!adjustAmt || Number(adjustAmt) <= 0}
                        className={`w-full ${direction === 'out' ? 'bg-red-500 hover:bg-red-600' : ''}`}
                      >
                        {direction === 'in' ? '＋ Add Points' : '－ Deduct Points'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── Transaction History ── */}
              <Card className={canAward ? '' : 'lg:col-span-2'}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <History size={18} className="text-[#3b5bdb]" />
                    <h3 className="font-bold text-gray-900">Transaction History</h3>
                    {historyTotal > 0 && (
                      <span className="ml-auto text-xs text-gray-400">{historyTotal} records</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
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
                        {historyTxs.map((tx: any) => {
                          const isIn = tx.points > 0;
                          return (
                            <div
                              key={tx.id}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors"
                            >
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isIn ? 'bg-emerald-100' : 'bg-red-100'}`}>
                                {isIn
                                  ? <ArrowUpCircle size={16} className="text-emerald-600" />
                                  : <ArrowDownCircle size={16} className="text-red-500" />
                                }
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-800 truncate">
                                  {tx.description || tx.actionType}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className={`text-sm font-bold ${isIn ? 'text-emerald-600' : 'text-red-500'}`}>
                                  {isIn ? '+' : ''}{tx.points}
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

          {/* ── Points Rules (admin only) ── */}
          {canManageRules && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900">Points Rules</h3>
                {canManageRules && (
                  <Button size="sm" onClick={() => {
                    setEditingRule(null);
                    setRuleForm({ actionType: '', customActionType: '', points: '', description: '' });
                    setShowRuleForm((v) => !v);
                  }}>
                    <Plus size={14} /> Add Rule
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {showRuleForm && canManageRules && (
                <div className="mb-4 p-4 border border-[#3b5bdb]/20 rounded-xl bg-[#f8f9ff]">
                  <p className="text-sm font-semibold text-gray-700 mb-2">
                    {editingRule ? 'Edit Rule' : 'New Rule'}
                  </p>
                  <p className="text-xs text-gray-500 mb-3">
                    Use <span className="font-mono font-semibold text-indigo-600">REFERRAL_SIGNUP_FROM</span> to
                    auto-award the referrer and{' '}
                    <span className="font-mono font-semibold text-indigo-600">REFERRAL_SIGNUP_TO</span> to
                    auto-award the new member when a referral code is used at signup.
                  </p>
                  <div className="grid sm:grid-cols-3 gap-3 mb-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Action Type</label>
                      {editingRule ? (
                        <div className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-gray-100 text-gray-600 font-mono">
                          {editingRule.actionType}
                        </div>
                      ) : (
                      <select
                        value={ruleForm.actionType}
                        onChange={(e) => setRuleForm({ ...ruleForm, actionType: e.target.value, customActionType: '' })}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      >
                        <option value="">— Select type —</option>
                        <option value="REFERRAL_SIGNUP_FROM">Referral — Referrer Reward</option>
                        <option value="REFERRAL_SIGNUP_TO">Referral — New Member Reward</option>
                        <option value="MANUAL_AWARD">Manual Award</option>
                        <option value="EVENT_ATTENDANCE">Event Attendance</option>
                        <option value="PURCHASE_REWARD">Purchase Reward</option>
                        <option value="BIRTHDAY_BONUS">Birthday Bonus</option>
                        <option value="CUSTOM">Custom…</option>
                      </select>
                      )}
                      {!editingRule && ruleForm.actionType === 'CUSTOM' && (
                        <input
                          className="mt-2 w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300"
                          placeholder="MY_CUSTOM_TYPE"
                          value={ruleForm.customActionType}
                          onChange={(e) => setRuleForm({ ...ruleForm, customActionType: e.target.value })}
                        />
                      )}
                    </div>
                    <Input
                      label="Points"
                      type="number"
                      placeholder="200"
                      value={ruleForm.points}
                      onChange={(e) => setRuleForm({ ...ruleForm, points: e.target.value })}
                    />
                    <Input
                      label="Description"
                      placeholder="Reward for successful referral"
                      value={ruleForm.description}
                      onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => saveRuleMutation.mutate()} loading={saveRuleMutation.isPending}>
                      {editingRule ? 'Update Rule' : 'Save Rule'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => {
                      setShowRuleForm(false);
                      setEditingRule(null);
                      setRuleForm({ actionType: '', customActionType: '', points: '', description: '' });
                    }}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {rulesLoading ? (
                <div className="space-y-2">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="h-12 bg-gray-100 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : rules.length === 0 ? (
                <div className="text-center py-8">
                  <Coins size={36} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-gray-400 text-sm">No rules configured yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900">
                          {rule.description || rule.actionType}
                        </p>
                        <p className="text-xs text-gray-400 font-mono">{rule.actionType}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-lg font-bold ${rule.points >= 0 ? 'text-orange-500' : 'text-red-500'}`}>
                          {rule.points >= 0 ? '+' : ''}{rule.points}
                        </p>
                        <p className="text-xs text-gray-400">pts</p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditRule(rule)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="Edit rule"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => { if (confirm(`Delete rule "${rule.actionType}"?`)) deleteRuleMutation.mutate(rule.id); }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete rule"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          )}

        </div>
      )}
    </div>
  );
}

