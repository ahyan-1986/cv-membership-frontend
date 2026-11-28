import { useState, useRef, Fragment } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ClipboardList,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Filter,
  X,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { activityApi } from '@/api/activity';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const PAGE_SIZE = 20;

// ── Role display helpers ────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  project_admin: 'Admin',
  admin: 'Moderator',
  moderator: 'Moderator',
  user: 'Member',
  super_admin: 'Super Admin',
};
const ROLE_CLASSES: Record<string, string> = {
  project_admin: 'bg-indigo-500/20 text-indigo-400',
  admin: 'bg-amber-500/20 text-amber-400',
  moderator: 'bg-amber-500/20 text-amber-400',
  user: 'bg-[var(--hover-bg)] text-[var(--text-3)]',
  super_admin: 'bg-purple-500/20 text-purple-400',
};
function RoleBadge({ role }: { role: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${ROLE_CLASSES[role] ?? 'bg-[var(--hover-bg)] text-[var(--text-3)]'}`}>
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

// ── Status code badge ────────────────────────────────────────────────────────
function StatusBadge({ code }: { code: number }) {
  const cls =
    code >= 500 ? 'bg-red-500/20 text-red-400' :
    code >= 400 ? 'bg-amber-500/20 text-amber-400' :
    code >= 300 ? 'bg-blue-500/20 text-blue-400' :
    'bg-emerald-500/20 text-emerald-400';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-semibold ${cls}`}>
      {code}
    </span>
  );
}

// ── ActivityLog type (mirrors backend domain) ────────────────────────────────
interface ActivityLog {
  id: string;
  appProjectId?: string;
  userId: string;
  projectMemberId?: string;
  action: string;
  module: string;
  actorRole: string;
  actorEmail: string;
  actorName?: string;
  ipAddress: string;
  userAgent: string;
  requestPath: string;
  requestMethod: string;
  metadata: string;
  statusCode: number;
  createdAt: string;
}

// ── Distinct module options & human-friendly labels ─────────────────────────
const MODULE_OPTIONS = [
  { value: '', label: 'All Modules' },
  { value: 'credit', label: 'Credit System' },
  { value: 'spin', label: 'Spin Wheel' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'project-member', label: 'Customers & Staff' },
  { value: 'wallet', label: 'Wallets & Transactions' },
  { value: 'points', label: 'Points' },
  { value: 'referral-code', label: 'Referrals' },
  { value: 'announcement', label: 'Announcements' },
  { value: 'event', label: 'Events' },
  { value: 'activity-log', label: 'Activity Log' },
  { value: 'setting', label: 'Settings' },
  { value: 'system', label: 'System' },
];

const MODULE_LABELS: Record<string, string> = {
  'credit': 'Credit System',
  'spin': 'Spin Wheel',
  'whatsapp': 'WhatsApp',
  'project-member': 'Customers & Staff',
  'wallet': 'Wallets & Transactions',
  'wallet-type': 'Wallet Config',
  'points': 'Points',
  'referral-code': 'Referrals',
  'announcement': 'Announcements',
  'post': 'Posts',
  'inbox': 'Inbox',
  'event': 'Events',
  'activity-log': 'Activity Log',
  'setting': 'Settings',
  'system': 'System',
  'app-project': 'System',
  'merchandise': 'Store',
};

const ROLE_OPTIONS = [
  { value: '', label: 'All Roles' },
  { value: 'project_admin', label: 'Admin' },
  { value: 'admin', label: 'Moderator' },
  { value: 'user', label: 'Member' },
];

// ── Pretty-print metadata JSON ─────────────────────────────────────────────
function MetadataViewer({ raw }: { raw: string }) {
  if (!raw) return <p className="text-xs text-[var(--text-4)] italic">No request body</p>;
  try {
    const obj = JSON.parse(raw);
    return (
      <pre className="text-xs font-mono bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] rounded-lg p-3 overflow-auto max-h-48 whitespace-pre-wrap break-all">
        {JSON.stringify(obj, null, 2)}
      </pre>
    );
  } catch {
    return (
      <pre className="text-xs font-mono bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] rounded-lg p-3 overflow-auto max-h-48 whitespace-pre-wrap break-all">
        {raw}
      </pre>
    );
  }
}

// ── Pagination helpers ────────────────────────────────────────────────────────
function buildPageList(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  if (current > 3) pages.push('…');
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) pages.push(p);
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function ActivityLogPage() {
  const { activeProject, activeMemberRole } = useProject();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(1);
    }, 400);
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setModuleFilter('');
    setRoleFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasFilters = debouncedSearch || moduleFilter || roleFilter || dateFrom || dateTo;

  const { data, isLoading } = useQuery({
    queryKey: ['activity-log', activeProject?.id, debouncedSearch, moduleFilter, roleFilter, dateFrom, dateTo, page],
    queryFn: () =>
      activityApi.list({
        search: debouncedSearch || undefined,
        module: moduleFilter || undefined,
        actorRole: roleFilter || undefined,
        dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        dateTo: dateTo ? new Date(dateTo + 'T23:59:59').toISOString() : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    enabled: !!activeProject,
  });

  const raw = (data?.data as any)?.data;
  const logs: ActivityLog[] = Array.isArray(raw?.data) ? raw.data : [];
  const totalItems: number = raw?.totalItems ?? 0;
  const totalPages: number = raw?.totalPages ?? 1;

  const isAdmin = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';

  if (!activeProject) {
    return (
      <Card className="p-8 text-center">
        <p className="text-[var(--text-3)]">Select an association first.</p>
      </Card>
    );
  }

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center">
        <p className="text-[var(--text-3)]">You do not have permission to view activity logs.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6 min-w-0 overflow-hidden">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-1)]">Activity Log</h1>
        <p className="text-sm text-[var(--text-3)] mt-0.5">
          Audit trail of all write actions performed in {activeProject.name}
        </p>
      </div>

      {/* ── Filters ─────────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Search */}
            <div className="flex-1 min-w-[180px] relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none" />
              <Input
                className="pl-9 text-sm"
                placeholder="Search email, action, module…"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>

            {/* Module */}
            <div className="flex items-center gap-1.5">
              <Filter size={14} className="text-[var(--text-4)] shrink-0" />
              <select
                value={moduleFilter}
                onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }}
                className="text-sm border border-[var(--border-default)] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 bg-[var(--bg-surface)] text-[var(--text-1)] min-w-[130px]"
              >
                {MODULE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            {/* Role */}
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
              className="text-sm border border-[var(--border-default)] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 bg-[var(--bg-surface)] text-[var(--text-1)] min-w-[120px]"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            {/* Date range */}
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="text-sm border border-[var(--border-default)] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 bg-[var(--bg-surface)] text-[var(--text-1)] [color-scheme:inherit]"
                title="From date"
              />
              <span className="text-[var(--text-4)] text-xs">–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                className="text-sm border border-[var(--border-default)] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 bg-[var(--bg-surface)] text-[var(--text-1)] [color-scheme:inherit]"
                title="To date"
              />
            </div>

            {/* Clear */}
            {hasFilters && (
              <Button variant="outline" onClick={clearFilters} className="flex items-center gap-1 text-sm">
                <X size={14} /> Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList size={18} className="text-indigo-400" />
              <h3 className="font-bold text-[var(--text-1)]">Events</h3>
            </div>
            <span className="text-xs text-[var(--text-4)]">{totalItems.toLocaleString()} total</span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-[var(--text-4)]">Loading…</div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--text-4)]">No activity logs found.</div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--hover-bg)]">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide w-40">Time</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide">Actor</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide w-24">Role</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide">Action</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide w-28">Module</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide w-28">IP</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-3)] uppercase tracking-wide w-16">Status</th>
                      <th className="px-4 py-3 w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <Fragment key={log.id}>
                        <tr
                          className="border-b border-[var(--border-subtle)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
                          onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                        >
                          <td className="px-4 py-3">
                            <div className="text-xs text-[var(--text-3)] whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleDateString()}
                            </div>
                            <div className="text-xs text-[var(--text-4)] whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleTimeString()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {log.actorName ? (
                              <div>
                                <p className="text-sm font-semibold text-[var(--text-1)] truncate max-w-[180px]">
                                  {log.actorName}
                                </p>
                                <p className="text-xs text-[var(--text-4)] truncate max-w-[180px]">
                                  {log.actorEmail || '—'}
                                </p>
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-[var(--text-1)] truncate max-w-[180px]">
                                {log.actorEmail || '—'}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {log.actorRole ? <RoleBadge role={log.actorRole} /> : <span className="text-[var(--text-4)] text-xs">—</span>}
                          </td>
                          <td className="px-4 py-3">
                            <code className="text-xs bg-[var(--hover-bg)] text-[var(--text-2)] px-1.5 py-0.5 rounded font-mono border border-[var(--border-subtle)]">
                              {log.action}
                            </code>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs font-semibold text-[var(--text-2)]">
                              {MODULE_LABELS[log.module] ?? log.module}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs font-mono text-[var(--text-3)]">{log.ipAddress || '—'}</span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge code={log.statusCode} />
                          </td>
                          <td className="px-4 py-3 text-[var(--text-4)]">
                            {expandedId === log.id
                              ? <ChevronUp size={14} />
                              : <ChevronDown size={14} />}
                          </td>
                        </tr>
                        {expandedId === log.id && (
                          <tr className="bg-[var(--hover-bg)]">
                            <td colSpan={8} className="px-6 py-4">
                              <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                  <p className="text-xs font-semibold text-[var(--text-3)] mb-1 uppercase tracking-wide">Request Path</p>
                                  <code className="text-xs font-mono text-[var(--text-2)]">{log.requestMethod} {log.requestPath}</code>
                                </div>
                                <div>
                                  <p className="text-xs font-semibold text-[var(--text-3)] mb-1 uppercase tracking-wide">User Agent</p>
                                  <p className="text-xs text-[var(--text-3)] truncate">{log.userAgent || '—'}</p>
                                </div>
                                <div className="sm:col-span-2">
                                  <p className="text-xs font-semibold text-[var(--text-3)] mb-1 uppercase tracking-wide">Request Body</p>
                                  <MetadataViewer raw={log.metadata} />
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

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                {logs.map((log) => (
                  <div key={log.id} className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex-1 min-w-0">
                        {log.actorName ? (
                          <>
                            <p className="text-sm font-semibold text-[var(--text-1)] truncate">{log.actorName}</p>
                            <p className="text-xs text-[var(--text-4)] truncate">{log.actorEmail}</p>
                          </>
                        ) : (
                          <p className="text-sm font-medium text-[var(--text-1)] truncate">{log.actorEmail || '—'}</p>
                        )}
                        <p className="text-xs text-[var(--text-4)] mt-0.5">
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <StatusBadge code={log.statusCode} />
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs mb-2">
                      {log.actorRole && <RoleBadge role={log.actorRole} />}
                      <code className="bg-[var(--hover-bg)] border border-[var(--border-subtle)] text-[var(--text-2)] px-1.5 py-0.5 rounded font-mono">{log.action}</code>
                      <span className="text-[var(--text-3)]">{log.module}</span>
                    </div>
                    <p className="text-xs text-[var(--text-4)] font-mono">{log.ipAddress}</p>
                    <button
                      onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                      className="mt-2 text-xs text-[var(--brand-hex)] hover:underline flex items-center gap-1"
                    >
                      {expandedId === log.id ? (
                        <><ChevronUp size={12} /> Hide details</>
                      ) : (
                        <><ChevronDown size={12} /> Show details</>
                      )}
                    </button>
                    {expandedId === log.id && (
                      <div className="mt-3 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-3)] mb-1 uppercase">Request</p>
                          <code className="text-xs font-mono text-[var(--text-2)]">{log.requestMethod} {log.requestPath}</code>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-3)] mb-1 uppercase">Body</p>
                          <MetadataViewer raw={log.metadata} />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* ── Pagination ─────────────────────────────────────────── */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)]">
                  <p className="text-xs text-[var(--text-3)]">
                    Page {page} of {totalPages} · {totalItems.toLocaleString()} records
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-2)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {buildPageList(page, totalPages).map((p, i) =>
                      p === '…' ? (
                        <span key={`ellipsis-${i}`} className="px-2 text-[var(--text-4)] text-sm">…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => setPage(p as number)}
                          className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${page === p ? 'bg-[var(--brand-hex)] text-white' : 'hover:bg-[var(--hover-bg)] text-[var(--text-2)]'}`}
                        >
                          {p}
                        </button>
                      )
                    )}
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-2)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight size={16} />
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
