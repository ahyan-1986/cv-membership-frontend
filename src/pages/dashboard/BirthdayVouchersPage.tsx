import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Cake,
  Search,
  RefreshCw,
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  UserCheck,
  RotateCcw,
  Settings,
  ChevronUp,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import { birthdayApi, type BirthdayVoucherLog, type BirthdayJobSummary } from '@/api/birthday';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { copyToClipboard as robustCopyToClipboard } from '@/utils/clipboard';

function fmtDateTime(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleString('en-MY', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function fmtShortDate(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime())
    ? s
    : d.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function BirthdayVouchersPage() {
  const { activeProject, activeMemberRole } = useProject();
  const { userRole } = useAuth();
  const canConfigure = userRole === 'super_admin' || activeMemberRole === 'project_admin';
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [jobSummary, setJobSummary] = useState<BirthdayJobSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    enabled: true,
    amount: '50.00',
    minSpend: '200.00',
    daysBefore: 7,
    daysAfter: 7,
    testMode: true,
    testPhones: '+60178381800,+60123711762',
  });

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: settingsRes, refetch: refetchSettings } = useQuery({
    queryKey: ['birthdaySettings', activeProject?.id],
    queryFn: () => birthdayApi.getSettings(),
    enabled: !!activeProject,
  });
  const settings = settingsRes?.data?.data;

  useEffect(() => {
    if (settings) {
      setSettingsForm({
        enabled: settings.enabled,
        amount: String(settings.amount ?? 50),
        minSpend: String(settings.minSpend ?? 200),
        daysBefore: settings.daysBefore || 7,
        daysAfter: settings.daysAfter || 7,
        testMode: settings.testMode ?? true,
        testPhones: settings.testPhones || '+60178381800,+60123711762',
      });
    }
  }, [settings]);

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      birthdayApi.updateSettings({
        enabled: settingsForm.enabled,
        amount: Number(settingsForm.amount) || 50,
        minSpend: Number(settingsForm.minSpend) || 200,
        daysBefore: Number(settingsForm.daysBefore) || 7,
        daysAfter: Number(settingsForm.daysAfter) || 7,
        testMode: settingsForm.testMode,
        testPhones: settingsForm.testPhones.trim(),
      }),
    onSuccess: () => {
      refetchSettings();
      qc.invalidateQueries({ queryKey: ['birthdaySettings'] });
      toast('Birthday voucher settings saved!', 'success');
    },
    onError: (err: any) => {
      toast(err?.response?.data?.error || 'Failed to save settings.', 'error');
    },
  });

  const {
    data: logsRes,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['birthday-voucher-logs', activeProject?.id, debouncedSearch, page, pageSize],
    queryFn: () =>
      birthdayApi.listLogs({
        search: debouncedSearch || undefined,
        page,
        pageSize,
      }),
    enabled: !!activeProject,
  });

  const logsData = logsRes?.data?.data;
  const logs: BirthdayVoucherLog[] = logsData?.data ?? [];
  const totalItems = logsData?.totalItems ?? 0;
  const totalPages = logsData?.totalPages ?? 1;

  const resendMutation = useMutation({
    mutationFn: (logId: string) => birthdayApi.resendLog(logId),
    onMutate: (logId) => setResendingId(logId),
    onSuccess: () => {
      toast('Birthday voucher WhatsApp message resent (same voucher code, no duplicate created)!', 'success');
      qc.invalidateQueries({ queryKey: ['birthday-voucher-logs'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error || 'Failed to resend WhatsApp message.';
      toast(msg, 'error');
      qc.invalidateQueries({ queryKey: ['birthday-voucher-logs'] });
    },
    onSettled: () => setResendingId(null),
  });

  const runJobMutation = useMutation({
    mutationFn: () => birthdayApi.runJob(),
    onSuccess: (res) => {
      setJobSummary(res.data.data);
      toast('Daily birthday voucher check completed!', 'success');
      qc.invalidateQueries({ queryKey: ['birthday-voucher-logs'] });
      qc.invalidateQueries({ queryKey: ['vouchers-master-list'] });
    },
    onError: (err: any) => {
      toast(err?.response?.data?.error || 'Failed to run birthday job.', 'error');
    },
  });

  const handleCopy = async (code: string) => {
    await robustCopyToClipboard(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pink-500/10 text-pink-600 flex items-center justify-center">
              <Cake size={20} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-1)]">Birthday Vouchers</h1>
              <p className="text-sm text-[var(--text-4)]">
                Configure birthday voucher rules, toggle Test Mode, and track all WhatsApp message history.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canConfigure && (
            <>
              <Button
                size="sm"
                variant={showSettings ? 'primary' : 'outline'}
                onClick={() => setShowSettings((v) => !v)}
              >
                {showSettings ? <ChevronUp size={14} className="mr-1.5" /> : <Settings size={14} className="mr-1.5" />}
                Settings & Test Mode
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => runJobMutation.mutate()}
                loading={runJobMutation.isPending}
                className="border-pink-200 text-pink-700 hover:bg-pink-50"
              >
                <Play size={14} className="mr-1.5 fill-pink-600 text-pink-600" />
                Run Daily Check Now
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            title="Refresh history"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Mode Banner */}
      {settings && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            settings.testMode
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-start gap-3">
            {settings.testMode ? (
              <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-sm">
                {settings.testMode
                  ? '🧪 Test Mode is ACTIVE — Auto Scheduler sends to Testers Only'
                  : '✅ Live Mode is ACTIVE — Auto Scheduler sends to All Eligible Members'}
              </p>
              {settings.testMode ? (
                <p className="text-amber-800">
                  Restricted tester phones:{' '}
                  <span className="font-mono font-bold bg-white/80 px-1.5 py-0.5 rounded border border-amber-200">
                    {settings.testPhones}
                  </span>
                </p>
              ) : (
                <p className="text-emerald-800">
                  Issuing RM {settings.amount.toFixed(0)} OFF (min spend RM {settings.minSpend.toFixed(0)}) · {settings.daysBefore}d before to {settings.daysAfter}d after birthday.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
            {canConfigure && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowSettings((v) => !v)}
                className="bg-white/90 text-xs h-8"
              >
                <Settings size={13} className="mr-1.5" />
                {showSettings ? 'Hide Settings' : 'Configure / Toggle'}
              </Button>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                settings.enabled
                  ? settings.testMode
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-600 text-white'
                  : 'bg-gray-400 text-white'
              }`}
            >
              {!settings.enabled ? 'Auto-Job Disabled' : settings.testMode ? 'TEST MODE' : 'LIVE'}
            </span>
          </div>
        </div>
      )}

      {/* Expandable Birthday Voucher Settings Panel */}
      {canConfigure && showSettings && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings size={17} className="text-pink-600" />
                <h3 className="font-bold text-[var(--text-1)]">Birthday Voucher Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="text-xs text-[var(--text-4)] hover:text-[var(--text-1)] cursor-pointer"
              >
                Close ✕
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Enable Auto-Issue Toggle */}
            <div className="p-3 bg-[var(--bg-subtle)] rounded-xl flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[var(--text-1)]">Auto-issue Birthday Vouchers</p>
                <p className="text-xs text-[var(--text-4)]">
                  When enabled, the daily scheduler checks and issues birthday vouchers automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsForm((f) => ({ ...f, enabled: !f.enabled }))}
                aria-label="Toggle birthday voucher"
                className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                  settingsForm.enabled ? 'bg-pink-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                    settingsForm.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Test Mode Toggle + Tester Phones */}
            <div
              className={`p-3.5 rounded-xl border space-y-3 ${
                settingsForm.testMode
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text-1)]">
                      Test Mode (Restrict Auto-Job to Testers Only)
                    </p>
                    {settingsForm.testMode && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white uppercase">
                        Test Mode ON
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-4)] mt-0.5">
                    When ON, the daily scheduler ONLY sends to the tester phone numbers below instead of real customers. Turn OFF when ready to go live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsForm((f) => ({ ...f, testMode: !f.testMode }))}
                  aria-label="Toggle test mode"
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    settingsForm.testMode ? 'bg-amber-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${
                      settingsForm.testMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {settingsForm.testMode && (
                <div>
                  <label className="text-xs font-semibold text-amber-900 mb-1 block">
                    Tester Phone Numbers (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="+60178381800,+60123711762"
                    value={settingsForm.testPhones}
                    onChange={(e) => setSettingsForm((f) => ({ ...f, testPhones: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white text-gray-900"
                  />
                </div>
              )}
            </div>

            {/* Amount, Min Spend, Days Before, Days After */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-semibold text-[var(--text-3)] mb-1 block">
                  Voucher Value (RM)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={settingsForm.amount}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^\d*\.?\d*$/.test(v)) setSettingsForm((f) => ({ ...f, amount: v }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm bg-[var(--bg-surface)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-3)] mb-1 block">
                  Minimum Spend (RM)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={settingsForm.minSpend}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^\d*\.?\d*$/.test(v)) setSettingsForm((f) => ({ ...f, minSpend: v }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm bg-[var(--bg-surface)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-3)] mb-1 block">
                  Days Before Birthday
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={settingsForm.daysBefore}
                  onChange={(e) =>
                    setSettingsForm((f) => ({ ...f, daysBefore: Math.max(1, parseInt(e.target.value) || 1) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm bg-[var(--bg-surface)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-3)] mb-1 block">
                  Days After Birthday
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={settingsForm.daysAfter}
                  onChange={(e) =>
                    setSettingsForm((f) => ({ ...f, daysAfter: Math.max(1, parseInt(e.target.value) || 1) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm bg-[var(--bg-surface)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                size="sm"
                onClick={() => saveSettingsMutation.mutate()}
                loading={saveSettingsMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Manual Run Summary */}
      {jobSummary && (
        <div className="p-4 bg-pink-50 border border-pink-200 rounded-2xl space-y-2 text-xs text-pink-900">
          <div className="flex items-center justify-between font-semibold">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-pink-600" />
              Daily Check Completed
            </span>
            <button
              onClick={() => setJobSummary(null)}
              className="text-pink-600 hover:text-pink-800 underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-white p-2.5 rounded-xl border border-pink-100">
              <div className="text-[10px] text-gray-400 uppercase">Eligible</div>
              <div className="text-base font-bold text-gray-900">{jobSummary.eligibleCount}</div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-pink-100">
              <div className="text-[10px] text-gray-400 uppercase">Issued</div>
              <div className="text-base font-bold text-pink-600">{jobSummary.issuedCount}</div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-pink-100">
              <div className="text-[10px] text-gray-400 uppercase">Skipped</div>
              <div className="text-base font-bold text-gray-600">{jobSummary.skippedCount}</div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-pink-100">
              <div className="text-[10px] text-gray-400 uppercase">Errors</div>
              <div className="text-base font-bold text-red-600">{jobSummary.errorCount}</div>
            </div>
          </div>
          {jobSummary.details && jobSummary.details.length > 0 && (
            <div className="bg-white p-2.5 rounded-xl border border-pink-100 font-mono text-[11px] max-h-32 overflow-y-auto space-y-1">
              {jobSummary.details.map((d, idx) => (
                <div key={idx} className="flex justify-between gap-2 border-b border-gray-50 pb-0.5">
                  <span>
                    {d.memberName || d.memberPhone}: <strong>{d.status}</strong>
                  </span>
                  <span className="text-pink-600 font-bold">{d.claimCode || d.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search & Table Card */}
      <Card>
        <CardContent className="p-0">
          {/* Toolbar */}
          <div className="p-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--text-4)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by customer name, phone, or voucher code..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div className="text-xs text-[var(--text-4)] font-medium">
              Total records: <strong className="text-[var(--text-1)]">{totalItems}</strong>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-4)]">
                  <th className="py-3 px-4">Sent Date & Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Voucher Code & Value</th>
                  <th className="py-3 px-4">Validity Period</th>
                  <th className="py-3 px-4">Trigger</th>
                  <th className="py-3 px-4">WhatsApp Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[var(--text-4)] text-xs">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-pink-500" />
                      Loading birthday message history...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center">
                      <Cake className="w-10 h-10 mx-auto mb-2 text-[var(--text-4)] opacity-40" />
                      <p className="font-semibold text-base text-[var(--text-2)]">No birthday voucher messages yet</p>
                      <p className="text-xs text-[var(--text-4)] mt-1">
                        {debouncedSearch
                          ? 'Try clearing your search filter.'
                          : 'Messages sent by the daily scheduler or manually will appear here.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--hover-bg)] transition-colors">
                      {/* Sent At */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-xs font-semibold text-[var(--text-1)]">
                          {fmtDateTime(log.sentAt)}
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-[var(--text-1)]">
                          {log.memberName || 'Customer'}
                        </div>
                        <div className="font-mono text-xs text-emerald-600 font-medium">
                          {log.memberPhone || '—'}
                        </div>
                      </td>

                      {/* Code & Value */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold tracking-wider text-pink-700 bg-pink-50 px-2 py-0.5 rounded border border-pink-200">
                            {log.claimCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(log.claimCode)}
                            className="p-1 rounded text-[var(--text-4)] hover:text-pink-600 cursor-pointer"
                            title="Copy voucher code"
                          >
                            {copiedCode === log.claimCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-xs text-[var(--text-4)] mt-0.5">
                          {log.voucherLabel || `RM ${log.voucherAmount.toFixed(0)} OFF`}
                        </div>
                      </td>

                      {/* Validity */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[var(--text-2)]">
                        {log.validFrom || log.validTo ? (
                          <span>
                            {fmtShortDate(log.validFrom)} – {fmtShortDate(log.validTo)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      {/* Trigger */}
                      <td className="py-3.5 px-4">
                        {log.triggerType === 'AUTO_JOB' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <Sparkles className="w-3 h-3" />
                            Auto Job
                          </span>
                        ) : log.triggerType === 'RESEND' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <RotateCcw className="w-3 h-3" />
                            Resend
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                            <UserCheck className="w-3 h-3" />
                            Manual
                          </span>
                        )}
                        {log.triggeredBy && log.triggeredBy !== 'AUTO_JOB' && (
                          <p className="text-[11px] text-[var(--text-4)] mt-0.5 truncate max-w-[140px]" title={log.triggeredBy}>
                            by {log.triggeredBy}
                          </p>
                        )}
                      </td>

                      {/* WhatsApp Status */}
                      <td className="py-3.5 px-4">
                        {log.whatsappStatus === 'SENT' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Sent
                          </span>
                        ) : log.whatsappStatus === 'FAILED' ? (
                          <div>
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200"
                              title={log.errorMessage}
                            >
                              <XCircle className="w-3 h-3" />
                              Failed
                            </span>
                            {log.errorMessage && (
                              <p className="text-[11px] text-red-500 mt-0.5 truncate max-w-[180px]" title={log.errorMessage}>
                                {log.errorMessage}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200"
                            title={log.errorMessage}
                          >
                            <Clock className="w-3 h-3" />
                            {log.whatsappStatus || 'Skipped'}
                          </span>
                        )}
                      </td>

                      {/* Resend Action */}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resendMutation.mutate(log.id)}
                          loading={resendingId === log.id}
                          disabled={resendingId !== null}
                          className="h-8 px-2.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          title="Resend WhatsApp message for this same voucher (no duplicate voucher created)"
                        >
                          <Send className="w-3.5 h-3.5 mr-1.5" />
                          Resend WhatsApp
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-4)]">
              <span>
                Page <strong className="text-[var(--text-1)]">{page}</strong> of{' '}
                <strong className="text-[var(--text-1)]">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-8 px-2"
                >
                  <ChevronLeft size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-8 px-2"
                >
                  <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
