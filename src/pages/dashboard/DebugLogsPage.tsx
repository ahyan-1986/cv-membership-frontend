import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Terminal,
  RefreshCw,
  Trash2,
  Search,
  ChevronDown,
  AlertCircle,
  AlertTriangle,
  Info,
  Copy,
  Check,
  Play,
  Pause,
} from 'lucide-react';
import { debugApi, type LogEntry, type LogLevel } from '@/api/debug';
import { Button } from '@/components/ui/Button';
import { copyToClipboard } from '@/utils/clipboard';

// ── Level badge styling ──────────────────────────────────────────────────────
const LEVEL_STYLES: Record<LogLevel, string> = {
  error: 'text-red-400',
  warn:  'text-yellow-400',
  info:  'text-emerald-400',
};

const LEVEL_BG: Record<LogLevel, string> = {
  error: 'bg-red-950/40 border-l-2 border-red-500/60',
  warn:  'bg-yellow-950/30 border-l-2 border-yellow-500/60',
  info:  '',
};

const LevelIcon = ({ level }: { level: LogLevel }) => {
  if (level === 'error') return <AlertCircle size={12} className="shrink-0 text-red-400 mt-0.5" />;
  if (level === 'warn')  return <AlertTriangle size={12} className="shrink-0 text-yellow-400 mt-0.5" />;
  return <Info size={12} className="shrink-0 text-emerald-400/60 mt-0.5" />;
};

// ── Copy-line button ─────────────────────────────────────────────────────────
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <button
      onClick={copy}
      className="opacity-0 group-hover:opacity-100 transition-opacity ml-2 shrink-0 text-slate-500 hover:text-slate-300"
      title="Copy"
    >
      {copied ? <Check size={11} /> : <Copy size={11} />}
    </button>
  );
}

// ── Log row ──────────────────────────────────────────────────────────────────
function LogRow({ entry }: { entry: LogEntry }) {
  const ts = new Date(entry.time);
  const hms = ts.toLocaleTimeString('en-US', { hour12: false });
  const date = ts.toLocaleDateString('en-CA'); // YYYY-MM-DD

  return (
    <div className={`group flex items-start gap-2 px-3 py-1 font-mono text-xs leading-relaxed hover:bg-white/5 ${LEVEL_BG[entry.level]}`}>
      <LevelIcon level={entry.level} />
      <span className="text-slate-500 shrink-0 select-none">{date} {hms}</span>
      <span className={`flex-1 break-all ${LEVEL_STYLES[entry.level] || 'text-slate-300'}`}>
        {entry.message}
      </span>
      <CopyButton text={`[${entry.level.toUpperCase()}] ${date} ${hms} ${entry.message}`} />
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function DebugLogsPage() {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [bufferSize, setBufferSize] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [limit, setLimit] = useState(200);
  const [clearing, setClearing] = useState(false);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchLogs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await debugApi.getLogs({ limit, search: search || undefined, level: level || undefined });
      const body = res.data;
      setEntries(body.data ?? []);
      setTotal(body.total ?? 0);
      setBufferSize(body.size ?? 0);
      setLastFetched(new Date());
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to fetch logs.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [limit, search, level]);

  // Initial fetch
  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  // Auto-refresh
  useEffect(() => {
    if (autoRefresh) {
      timerRef.current = setInterval(() => fetchLogs(true), 5000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [autoRefresh, fetchLogs]);

  const handleClear = async () => {
    setClearing(true);
    try {
      await debugApi.clearLogs();
      setEntries([]);
      setTotal(0);
      setBufferSize(0);
    } catch {
      // ignore
    } finally {
      setClearing(false);
    }
  };

  const errCount  = entries.filter(e => e.level === 'error').length;
  const warnCount = entries.filter(e => e.level === 'warn').length;

  return (
    <div className="flex flex-col h-full gap-4 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800 text-slate-300">
            <Terminal size={18} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-1)]">Debug Logs</h1>
            <p className="text-xs text-[var(--text-3)]">View real-time server logs · Superadmin only</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoRefresh(v => !v)}
            title={autoRefresh ? 'Pause auto-refresh' : 'Enable auto-refresh (5s)'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              autoRefresh
                ? 'bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30'
                : 'bg-[var(--hover-bg)] text-[var(--text-3)] hover:text-[var(--text-1)]'
            }`}
          >
            {autoRefresh ? <><Pause size={12} /> Live</> : <><Play size={12} /> Auto</>}
          </button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchLogs()}
            loading={loading}
          >
            <RefreshCw size={13} className="mr-1" /> Refresh
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleClear}
            loading={clearing}
            className="text-red-500 hover:text-red-400 border-red-500/30 hover:border-red-400/50"
          >
            <Trash2 size={13} className="mr-1" /> Clear
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-3)]">
        <span className="px-2 py-0.5 rounded bg-slate-800/50 font-mono">
          Buffer: {bufferSize} / 500
        </span>
        <span className="px-2 py-0.5 rounded bg-slate-800/50">
          Showing: <strong className="text-[var(--text-1)]">{total}</strong>
        </span>
        {errCount > 0 && (
          <span className="px-2 py-0.5 rounded bg-red-900/40 text-red-400">
            {errCount} error{errCount !== 1 ? 's' : ''}
          </span>
        )}
        {warnCount > 0 && (
          <span className="px-2 py-0.5 rounded bg-yellow-900/30 text-yellow-400">
            {warnCount} warning{warnCount !== 1 ? 's' : ''}
          </span>
        )}
        {lastFetched && (
          <span className="ml-auto">Last fetched: {lastFetched.toLocaleTimeString()}</span>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-48">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-4)]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter by text…"
            className="w-full pl-7 pr-3 py-1.5 text-xs rounded-lg bg-[var(--bg-input,#f1f5f9)] border border-[var(--border-subtle)] text-[var(--text-1)] placeholder:text-[var(--text-4)] focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)]"
          />
        </div>

        {/* Level */}
        <div className="relative">
          <select
            value={level}
            onChange={e => setLevel(e.target.value)}
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg bg-[var(--bg-input,#f1f5f9)] border border-[var(--border-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)]"
          >
            <option value="">All levels</option>
            <option value="info">Info</option>
            <option value="warn">Warn</option>
            <option value="error">Error</option>
          </select>
          <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none" />
        </div>

        {/* Limit */}
        <div className="relative">
          <select
            value={limit}
            onChange={e => setLimit(Number(e.target.value))}
            className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-lg bg-[var(--bg-input,#f1f5f9)] border border-[var(--border-subtle)] text-[var(--text-1)] focus:outline-none focus:ring-1 focus:ring-[var(--brand-hex)]"
          >
            <option value={50}>Last 50</option>
            <option value={100}>Last 100</option>
            <option value={200}>Last 200</option>
            <option value={500}>Last 500</option>
          </select>
          <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none" />
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600">
          <AlertCircle size={15} />
          {error}
        </div>
      )}

      {/* Terminal window */}
      <div className="flex-1 min-h-0 rounded-xl overflow-hidden border border-slate-700/50 bg-slate-950 flex flex-col">
        {/* macOS-style title bar */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 border-b border-slate-700/50 shrink-0">
          <span className="w-3 h-3 rounded-full bg-red-500/70" />
          <span className="w-3 h-3 rounded-full bg-yellow-500/70" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
          <span className="ml-3 text-xs text-slate-500 font-mono">llk-membership-backend — log stream</span>
          {autoRefresh && (
            <span className="ml-auto flex items-center gap-1 text-xs text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              live
            </span>
          )}
        </div>

        {/* Log lines */}
        <div className="flex-1 overflow-y-auto">
          {loading && entries.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-slate-500 text-sm font-mono">
              Loading…
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 gap-1 text-slate-600 text-sm font-mono">
              <Terminal size={20} />
              <span>No log entries</span>
            </div>
          ) : (
            entries.map((entry, i) => <LogRow key={i} entry={entry} />)
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-4)] text-center">
        Only captures output from Go's standard <code>log</code> package. Buffer holds up to 500 entries and resets on server restart.
      </p>
    </div>
  );
}
