import { useState, Fragment } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Share2, Copy, CheckCircle2, Users, Link2, Gift, ChevronLeft, ChevronRight, AlertTriangle, ChevronDown, ChevronUp,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { membersApi, referralApi, pointsApi } from '@/api/members';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ReferralTrackingEnriched } from '@/types';
import { copyToClipboard } from '@/utils/clipboard';

const PAGE_SIZE = 10;

export default function ReferralsPage() {
  const { activeProject, activeMemberRole } = useProject();
  const isAdmin = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();

  const [copied, setCopied] = useState(false);
  const [trackingPage, setTrackingPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Get current member's own ID ───────────────────────────────────────────
  const { data: myRoleData } = useQuery({
    queryKey: ['my-role', activeProject?.id],
    queryFn: () => membersApi.getMyRole(),
    enabled: !!activeProject,
  });
  const myMemberId: string = (myRoleData?.data?.data as any)?.projectMemberId ?? '';

  // ── Auto-load (or generate) my referral code ──────────────────────────────
  const { data: codeData, isLoading: codeLoading } = useQuery({
    queryKey: ['my-referral-code', activeProject?.id, myMemberId],
    queryFn: () => referralApi.getMyCode(myMemberId, activeProject!.id),
    enabled: !!activeProject && !!myMemberId,
  });
  const myCode: string = (codeData?.data as any)?.data?.code ?? '';
  const shareLink = myCode && activeProject
    ? `${window.location.origin}/r/${activeProject.projectSlug}?ref=${myCode}&src=direct`
    : '';

  // ── My referral tracking (who I referred) ────────────────────────────────
  const { data: trackingData } = useQuery({
    queryKey: ['my-referral-tracking', activeProject?.id, myMemberId, trackingPage],
    queryFn: () =>
      referralApi.listTracking({
        dslCriteria: { referrer_member_id: myMemberId },
        page: trackingPage,
        pageSize: PAGE_SIZE,
      }),
    enabled: !!activeProject && !!myMemberId,
  });
  const trackingRaw = (trackingData?.data as any)?.data;
  const tracking: ReferralTrackingEnriched[] = Array.isArray(trackingRaw) ? trackingRaw : [];
  const trackingTotal: number = (trackingData?.data as any)?.totalItems ?? 0;
  const trackingPages: number = (trackingData?.data as any)?.totalPages ?? 1;

  // ── Referral link click statistics ────────────────────────────────────────
  const { data: clickSummaryData } = useQuery({
    queryKey: ['referral-click-summary', activeProject?.id, myMemberId],
    queryFn: () => referralApi.myClickSummary(),
    enabled: !!activeProject && !!myMemberId,
  });
  const clickSummaryRaw = (clickSummaryData?.data as any)?.data ?? (clickSummaryData?.data as any) ?? {};
  const totalClicks: number = Number(clickSummaryRaw?.totalClicks ?? 0);
  const uniqueVisitors: number = Number(clickSummaryRaw?.uniqueVisitors ?? 0);

  // ── Point rules for referral (admin view) ────────────────────────────────
  const { data: rulesData } = useQuery({
    queryKey: ['referral-rules', activeProject?.id],
    queryFn: () => pointsApi.listRules(activeProject!.id),
    enabled: !!activeProject && isAdmin,
  });
  const allRules: any[] = (rulesData?.data as any)?.data ?? [];
  const referralFromRule = allRules.find((r: any) => r.actionType === 'REFERRAL_SIGNUP_FROM');
  const referralToRule = allRules.find((r: any) => r.actionType === 'REFERRAL_SIGNUP_TO');

  // ── Point rule quick-add ──────────────────────────────────────────────────
  const [fromPts, setFromPts] = useState('');
  const [toPts, setToPts] = useState('');
  const [ruleMsg, setRuleMsg] = useState('');

  const saveRuleMutation = useMutation({
    mutationFn: (body: { actionType: string; points: number; description: string; appProjectId: string }) =>
      pointsApi.saveRule(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['referral-rules', activeProject?.id] });
      setRuleMsg('Saved!');
      setTimeout(() => setRuleMsg(''), 2000);
    },
  });

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!activeProject) {
    return (
      <Card className="p-8 text-center">
        <p className="text-gray-500">Select an association first.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6 min-w-0 overflow-hidden">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Referral</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Share your referral link — earn points when friends join {activeProject.name}
        </p>
      </div>

      {/* ── Public join disabled notice ────────────────────────────────── */}
      {!activeProject.allowPublicJoin && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" />
          <div className="text-sm">
            <span className="font-semibold">Public registration is disabled.</span>{' '}
            {isAdmin ? (
              <>
                New members cannot join via referral links right now. To allow referrals, enable
                &ldquo;Allow Public Join&rdquo; in{' '}
                <a href="/dashboard/settings" className="underline underline-offset-2 hover:text-amber-900">
                  Association Settings
                </a>.
              </>
            ) : (
              <>New members cannot join via referral links right now. Contact your admin to enable public registration.</>
            )}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6 min-w-0">
        {/* ── My Referral Link ───────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Link2 size={18} className="text-emerald-500" />
              <h3 className="font-bold text-gray-900">My Referral Link</h3>
            </div>
          </CardHeader>
          <CardContent>
            {!activeProject.allowPublicJoin && (
              <div className="py-6 text-center">
                <AlertTriangle size={28} className="mx-auto mb-2 text-amber-400" />
                <p className="text-sm font-medium text-amber-700">Referral links are paused</p>
                <p className="text-xs text-gray-400 mt-1">
                  {isAdmin
                    ? <>Enable &ldquo;Allow Public Join&rdquo; in Settings to share your referral link.</>
                    : 'Public registration is currently disabled by your admin.'}
                </p>
              </div>
            )}
            {activeProject.allowPublicJoin && codeLoading && (
              <p className="text-sm text-gray-400 py-4 text-center">Loading your code…</p>
            )}
            {activeProject.allowPublicJoin && !codeLoading && myCode && (
              <div className="space-y-4">
                {/* Code badge */}
                <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl min-w-0">
                  <span className="font-mono font-bold text-lg text-emerald-700 tracking-widest flex-1 min-w-0 truncate">
                    {myCode}
                  </span>
                  <button
                    onClick={() => handleCopy(myCode)}
                    className="p-1.5 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
                    title="Copy code"
                  >
                    {copied ? <CheckCircle2 size={16} className="text-emerald-500" /> : <Copy size={16} className="text-emerald-400" />}
                  </button>
                </div>

                {/* Full share link */}
                <div>
                  <p className="text-xs text-gray-500 mb-1.5 font-medium">Share Link</p>
                  <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl min-w-0">
                    <span className="text-xs text-gray-600 truncate flex-1 min-w-0 font-mono">
                      {shareLink}
                    </span>
                    <button
                      onClick={() => handleCopy(shareLink)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                      title="Copy link"
                    >
                      <Copy size={14} className="text-gray-400" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">
                    Anyone who clicks this link and signs up will be added as your referral.
                  </p>
                </div>
              </div>
            )}
            {activeProject.allowPublicJoin && !codeLoading && !myCode && (
              <p className="text-sm text-gray-400 py-4 text-center">
                Could not load referral code. Make sure you are a project member.
              </p>
            )}
          </CardContent>
        </Card>

        {/* ── Referral Point Rules (admin only) ─────────────────────────── */}
        {isAdmin && (
          <Card className={!activeProject.allowPublicJoin ? 'opacity-60' : ''}>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Gift size={18} className="text-amber-500" />
                <h3 className="font-bold text-gray-900">Referral Point Rules</h3>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-gray-500">
                Configure how many points are awarded when a referral signup succeeds.
              </p>

              {/* REFERRAL_SIGNUP_FROM — points to referrer */}
              <div className="p-3 border border-[var(--border-subtle)] rounded-xl">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-700">Referrer Reward</p>
                    <p className="text-xs text-gray-400">Points awarded to the member who shared the link</p>
                  </div>
                  {referralFromRule && (
                    <span className="text-sm font-bold text-emerald-600 shrink-0">+{referralFromRule.points} pts</span>
                  )}
                </div>
                {!referralFromRule && (
                  <div className="flex gap-2 mt-2">
                    <Input
                      placeholder="Points"
                      type="number"
                      value={fromPts}
                      onChange={(e) => setFromPts(e.target.value)}
                      className="w-28"
                    />
                    <Button
                      size="sm"
                      disabled={!fromPts || parseInt(fromPts) <= 0}
                      onClick={() => saveRuleMutation.mutate({
                        actionType: 'REFERRAL_SIGNUP_FROM',
                        points: parseInt(fromPts),
                        description: 'Referral reward — someone joined via your link',
                        appProjectId: activeProject.id,
                      })}
                      loading={saveRuleMutation.isPending}
                    >
                      Set Rule
                    </Button>
                  </div>
                )}
              </div>

              {/* REFERRAL_SIGNUP_TO — points to new member */}
              <div className="p-3 border border-[var(--border-subtle)] rounded-xl">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-700">New Member Bonus</p>
                    <p className="text-xs text-gray-400">Points awarded to the new member who joined via a referral</p>
                  </div>
                  {referralToRule && (
                    <span className="text-sm font-bold text-[var(--brand-hex)] shrink-0">+{referralToRule.points} pts</span>
                  )}
                </div>
                {!referralToRule && (
                  <div className="flex gap-2 mt-2">
                    <Input
                      placeholder="Points"
                      type="number"
                      value={toPts}
                      onChange={(e) => setToPts(e.target.value)}
                      className="w-28"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!toPts || parseInt(toPts) <= 0}
                      onClick={() => saveRuleMutation.mutate({
                        actionType: 'REFERRAL_SIGNUP_TO',
                        points: parseInt(toPts),
                        description: 'Welcome bonus — joined via a referral link',
                        appProjectId: activeProject.id,
                      })}
                      loading={saveRuleMutation.isPending}
                    >
                      Set Rule
                    </Button>
                  </div>
                )}
              </div>
              {ruleMsg && <p className="text-xs font-semibold text-emerald-600">{ruleMsg}</p>}
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Link Click Statistics ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-black text-gray-900">{totalClicks}</p>
            <p className="text-xs text-gray-500 mt-0.5">Link Clicks</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-black text-gray-900">{uniqueVisitors}</p>
            <p className="text-xs text-gray-500 mt-0.5">Unique Visitors</p>
          </CardContent>
        </Card>
      </div>

      {/* ── My Referral History ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
              <Users size={18} className="text-[var(--brand-hex)]" />
              <h3 className="font-bold text-gray-900">People I Referred</h3>
            {trackingTotal > 0 && (
              <span className="ml-1 px-2 py-0.5 bg-[var(--brand-bg-hex)] text-[var(--brand-hex)] text-xs font-bold rounded-full">
                {trackingTotal}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {tracking.length === 0 ? (
            <div className="text-center py-10">
              <Share2 size={36} className="mx-auto mb-2 text-gray-300" />
              <p className="text-gray-400 text-sm">No successful referrals yet.</p>
              <p className="text-gray-400 text-xs mt-1">Share your link above to get started!</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--hover-bg)]">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">New Member</th>
                      <th className="hidden sm:table-cell text-left py-2 px-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Email</th>
                      <th className="hidden sm:table-cell text-left py-2 px-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Member No</th>
                      <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Code Used</th>
                      <th className="hidden sm:table-cell text-left py-2 px-3 text-xs font-semibold text-[var(--text-2)] uppercase tracking-wide">Joined</th>
                      <th className="sm:hidden py-2 px-3 w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {tracking.map((t) => (
                      <Fragment key={t.id}>
                        <tr className="border-b border-[var(--border-subtle)] hover:bg-[var(--hover-bg)]">
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-[var(--text-1)]">
                              {t.newFirstName} {t.newLastName}
                            </span>
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-3 text-xs text-[var(--text-3)]">{t.newEmail || '—'}</td>
                          <td className="hidden sm:table-cell py-2.5 px-3 font-mono text-xs text-[var(--text-3)]">{t.newMemberNo || '—'}</td>
                          <td className="py-2.5 px-3 font-bold text-emerald-600 font-mono text-xs">{t.referralCode}</td>
                          <td className="hidden sm:table-cell py-2.5 px-3 text-[var(--text-4)] text-xs">
                            {new Date(t.createdAt).toLocaleDateString()}
                          </td>
                          <td className="sm:hidden py-2.5 px-3">
                            <button
                              onClick={() => setExpandedId(expandedId === t.id ? null : t.id)}
                              className="p-1 rounded hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
                            >
                              {expandedId === t.id
                                ? <ChevronUp size={14} className="text-[var(--text-3)]" />
                                : <ChevronDown size={14} className="text-[var(--text-3)]" />}
                            </button>
                          </td>
                        </tr>
                        {expandedId === t.id && (
                          <tr className="sm:hidden bg-[var(--hover-bg)]">
                            <td colSpan={3} className="px-4 py-3">
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                  <p className="text-[var(--text-4)] font-medium uppercase tracking-wide mb-0.5">Email</p>
                                  <p className="text-[var(--text-2)]">{t.newEmail || '—'}</p>
                                </div>
                                <div>
                                  <p className="text-[var(--text-4)] font-medium uppercase tracking-wide mb-0.5">Member No</p>
                                  <p className="text-[var(--text-2)] font-mono">{t.newMemberNo || '—'}</p>
                                </div>
                                <div>
                                  <p className="text-[var(--text-4)] font-medium uppercase tracking-wide mb-0.5">Joined</p>
                                  <p className="text-[var(--text-2)]">{new Date(t.createdAt).toLocaleDateString()}</p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {trackingPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border-subtle)]">
                  <span className="text-xs text-[var(--text-4)]">
                    {trackingTotal} referral{trackingTotal !== 1 ? 's' : ''} · page {trackingPage} / {trackingPages}
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setTrackingPage((p) => Math.max(1, p - 1))}
                      disabled={trackingPage === 1}
                      className="p-1.5 rounded hover:bg-[var(--hover-bg)] disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={14} className="text-[var(--text-3)]" />
                    </button>
                    <button
                      onClick={() => setTrackingPage((p) => Math.min(trackingPages, p + 1))}
                      disabled={trackingPage === trackingPages}
                      className="p-1.5 rounded hover:bg-[var(--hover-bg)] disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <ChevronRight size={14} className="text-[var(--text-3)]" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

