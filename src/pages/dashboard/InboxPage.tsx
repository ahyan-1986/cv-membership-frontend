import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useProject } from '@/contexts/ProjectContext';
import { inboxApi, type Conversation } from '@/api/inbox';
import { membersApi } from '@/api/members';
import { MessageSquarePlus, ChevronLeft, CheckCircle2, RotateCcw, Send } from 'lucide-react';
import { cn } from '@/lib/utils';

const ADMIN_ROLES = ['project_admin', 'moderator', 'admin'];

function isAdmin(role: string | null): boolean {
  return !!role && ADMIN_ROLES.includes(role);
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString();
}

// ── Admin: New Message Modal (PM any member) ────────────────────────────────

function AdminNewMessageModal({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [targetId, setTargetId] = useState('');
  const [targetName, setTargetName] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const qc = useQueryClient();

  const { data: membersData } = useQuery({
    queryKey: ['members-picker'],
    queryFn: () => membersApi.listMembers({ pageSize: 200 }).then((r) => r.data),
    staleTime: 60_000,
  });

  const members: Array<{ id: string; email?: string; firstName?: string; lastName?: string }> =
    (membersData as any)?.data?.data ?? [];

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const name = `${m.firstName ?? ''} ${m.lastName ?? ''} ${m.email ?? ''}`.toLowerCase();
      return name.includes(q);
    });
  }, [members, search]);

  const { mutate, isPending, error } = useMutation({
    mutationFn: () =>
      inboxApi.adminStart({ targetMemberId: targetId, subject: subject.trim(), message: message.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox-admin'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg bg-[var(--bg-surface)] rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-1)]">New Message to Member</h2>
          <button onClick={onClose} className="text-[var(--text-4)] hover:text-[var(--text-1)] text-xl leading-none">&times;</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {/* Member picker */}
          {!targetId ? (
            <div>
              <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Select Member</label>
              <input
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 mb-2"
                placeholder="Search by name or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <ul className="max-h-48 overflow-y-auto divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-xl">
                {filtered.length === 0 && (
                  <li className="px-3 py-2 text-sm text-[var(--text-4)]">No members found</li>
                )}
                {filtered.map((m) => {
                  const name = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email || m.id;
                  return (
                    <li key={m.id}>
                      <button
                        onClick={() => { setTargetId(m.id); setTargetName(name); }}
                        className="w-full text-left px-3 py-2.5 text-sm hover:bg-[var(--brand-bg-hex)] transition-colors"
                      >
                        <span className="font-medium text-[var(--text-1)]">{name}</span>
                        {m.email && <span className="ml-2 text-[var(--text-4)] text-xs">{m.email}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-[var(--text-3)]">To:</span>
              <span className="text-sm font-medium text-[var(--text-1)] bg-[var(--brand-bg-hex)] px-3 py-1 rounded-full">{targetName}</span>
              <button onClick={() => { setTargetId(''); setTargetName(''); }} className="text-xs text-[var(--text-4)] hover:text-[var(--text-2)] ml-auto">Change</button>
            </div>
          )}
          {targetId && (
            <>
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Subject</label>
                <input
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40"
                  placeholder="Subject…"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={500}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Message</label>
                <textarea
                  rows={4}
                  className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] placeholder:text-[var(--text-4)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 resize-none"
                  placeholder="Write your message…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
            </>
          )}
          {error && <p className="text-sm text-red-500">{(error as Error).message}</p>}
        </div>
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-xl border border-[var(--border-default)] text-[var(--text-2)] hover:bg-[var(--hover-bg)]">Cancel</button>
          <button
            disabled={isPending || !targetId || !subject.trim() || !message.trim()}
            onClick={() => mutate()}
            className="px-4 py-2 text-sm rounded-xl bg-[var(--brand-hex)] text-white font-medium hover:bg-[var(--brand-dark-hex)] disabled:opacity-50"
          >
            {isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── New Conversation Modal ───────────────────────────────────────────────────

function NewConversationModal({ onClose }: { onClose: () => void }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const qc = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    mutationFn: () => inboxApi.open({ subject: subject.trim(), message: message.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox-my'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg bg-[var(--bg-surface)] rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-1)]">New Support Request</h2>
          <button onClick={onClose} className="text-[var(--text-4)] hover:text-[var(--text-1)] text-xl leading-none">&times;</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Subject</label>
            <input
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] placeholder:text-[var(--text-4)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40"
              placeholder="Brief description of your issue"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={500}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-2)] mb-1">Message</label>
            <textarea
              rows={5}
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] placeholder:text-[var(--text-4)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 resize-none"
              placeholder="Describe your question or issue in detail…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          {error && (
            <p className="text-sm text-red-500">{(error as Error).message}</p>
          )}
        </div>
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-xl border border-[var(--border-default)] text-[var(--text-2)] hover:bg-[var(--hover-bg)]">
            Cancel
          </button>
          <button
            disabled={isPending || !subject.trim() || !message.trim()}
            onClick={() => mutate()}
            className="px-4 py-2 text-sm rounded-xl bg-[var(--brand-hex)] text-white font-medium hover:bg-[var(--brand-dark-hex)] disabled:opacity-50"
          >
            {isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Thread Detail ────────────────────────────────────────────────────────────

function ThreadDetail({
  conv,
  memberRole,
  currentMemberId,
  onBack,
}: {
  conv: Conversation;
  memberRole: string | null;
  currentMemberId: string | null;
  onBack: () => void;
}) {
  const [reply, setReply] = useState('');
  const qc = useQueryClient();

  const { data: thread, isLoading } = useQuery({
    queryKey: ['inbox-thread', conv.id],
    queryFn: () => inboxApi.getThread(conv.id).then((r) => r.data),
    staleTime: 0,
  });

  const replyMutation = useMutation({
    mutationFn: () => inboxApi.reply(conv.id, reply.trim()),
    onSuccess: () => {
      setReply('');
      qc.invalidateQueries({ queryKey: ['inbox-thread', conv.id] });
      qc.invalidateQueries({ queryKey: ['inbox-admin'] });
      qc.invalidateQueries({ queryKey: ['inbox-my'] });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: () => inboxApi.resolve(conv.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox-thread', conv.id] });
      qc.invalidateQueries({ queryKey: ['inbox-admin'] });
      qc.invalidateQueries({ queryKey: ['inbox-my'] });
    },
  });

  const reopenMutation = useMutation({
    mutationFn: () => inboxApi.reopen(conv.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inbox-thread', conv.id] });
      qc.invalidateQueries({ queryKey: ['inbox-admin'] });
      qc.invalidateQueries({ queryKey: ['inbox-my'] });
    },
  });

  const current = thread ?? conv;
  const isResolved = current.status === 'resolved';
  const canManage = isAdmin(memberRole);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <button onClick={onBack} className="p-1.5 rounded-lg hover:bg-[var(--hover-bg)] text-[var(--text-3)]">
          <ChevronLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-1)] truncate">{current.subject}</h2>
          <p className="text-xs text-[var(--text-4)]">
            {canManage ? `From: ${current.memberName}` : 'Support thread'} · {formatRelative(current.updatedAt)}
          </p>
        </div>
        <span className={cn(
          'shrink-0 text-xs font-medium px-2.5 py-1 rounded-full',
          isResolved ? 'bg-[var(--hover-bg)] text-[var(--text-3)]' : 'bg-green-100 text-green-700'
        )}>
          {isResolved ? 'Resolved' : 'Open'}
        </span>
        {canManage && (
          isResolved ? (
            <button
              onClick={() => reopenMutation.mutate()}
              disabled={reopenMutation.isPending}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-2)] hover:bg-[var(--hover-bg)]"
            >
              <RotateCcw size={13} /> Reopen
            </button>
          ) : (
            <button
              onClick={() => resolveMutation.mutate()}
              disabled={resolveMutation.isPending}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-green-200 text-green-700 hover:bg-green-50"
            >
              <CheckCircle2 size={13} /> Resolve
            </button>
          )
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[var(--bg-page)]">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-[#3b5bdb] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (current.messages ?? []).map((msg) => {
          const isFromAdmin = msg.senderRole === 'admin';
          const isMe = !!currentMemberId && msg.senderId === currentMemberId;
          const senderLabel = isMe
            ? 'You'
            : isFromAdmin
              ? (msg.senderName || 'Support')
              : (current.memberName || msg.senderName || 'Member');
          return (
            <div key={msg.id} className={cn('flex', isFromAdmin ? 'justify-end' : 'justify-start')}>
              <div className={cn(
                'max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-sm',
                isFromAdmin
                  ? 'bg-[var(--brand-hex)] text-white rounded-br-md'
                  : 'bg-[var(--bg-surface)] text-[var(--text-1)] rounded-bl-md border border-[var(--border-subtle)]'
              )}>
                <p className={cn('text-xs font-medium mb-1', isFromAdmin ? 'text-blue-100' : 'text-[var(--text-4)]')}>
                  {senderLabel} · {isFromAdmin ? 'Support' : 'Member'}
                </p>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                <p className={cn('text-xs mt-1.5 text-right', isFromAdmin ? 'text-blue-100' : 'text-[var(--text-4)]')}>
                  {formatRelative(msg.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reply box */}
      {!isResolved && (
        <div className="px-4 py-4 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)]">
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && reply.trim()) {
                  e.preventDefault();
                  replyMutation.mutate();
                }
              }}
              placeholder="Type a reply… (Enter to send)"
              className="flex-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-1)] placeholder:text-[var(--text-4)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]/40 resize-none"
            />
            <button
              disabled={replyMutation.isPending || !reply.trim()}
              onClick={() => replyMutation.mutate()}
              className="p-2.5 rounded-xl bg-[var(--brand-hex)] text-white hover:bg-[var(--brand-dark-hex)] disabled:opacity-50 transition-colors"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
      {isResolved && (
        <div className="px-4 py-3 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] text-center text-sm text-[var(--text-4)]">
          This conversation is resolved.{canManage ? ' Reopen to reply.' : ' Contact support to reopen.'}
        </div>
      )}
    </div>
  );
}

// ── Conversation List ────────────────────────────────────────────────────────

function ConvList({
  conversations,
  onSelect,
  selected,
}: {
  conversations: Conversation[];
  onSelect: (c: Conversation) => void;
  selected: Conversation | null;
}) {
  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-gray-400 text-sm gap-2">
        <MessageSquarePlus size={32} className="opacity-30" />
        <p>No conversations yet</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-[var(--border-subtle)]">
      {conversations.map((c) => (
        <li key={c.id}>
          <button
            onClick={() => onSelect(c)}
            className={cn(
              'w-full text-left px-4 py-3.5 hover:bg-[var(--hover-bg)] transition-colors',
              selected?.id === c.id && 'bg-[var(--brand-bg-hex)]'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-[var(--text-1)] truncate">{c.subject}</p>
              <span className={cn(
                'shrink-0 text-xs font-medium px-2 py-0.5 rounded-full mt-0.5',
                c.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-[var(--hover-bg)] text-[var(--text-3)]'
              )}>
                {c.status}
              </span>
            </div>
            <p className="text-xs text-[var(--text-4)] mt-0.5">{formatRelative(c.updatedAt)}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function InboxPage() {
  const { activeProject, activeMemberRole, activeProjectMemberId } = useProject();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showNew, setShowNew] = useState(false);
  const [showAdminNew, setShowAdminNew] = useState(false);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [adminFilter, setAdminFilter] = useState<'open' | 'resolved' | ''>('open');

  const admin = isAdmin(activeMemberRole);

  // Member: my conversations
  const myQuery = useQuery({
    queryKey: ['inbox-my', activeProject?.id],
    queryFn: () => inboxApi.myList({ size: 50 }).then((r) => r.data),
    enabled: !!activeProject && !admin,
    staleTime: 0,
  });

  // Admin: all conversations
  const adminQuery = useQuery({
    queryKey: ['inbox-admin', activeProject?.id, adminFilter],
    queryFn: () => inboxApi.adminList({ status: adminFilter, size: 50 }).then((r) => r.data),
    enabled: !!activeProject && admin,
    staleTime: 0,
  });

  const conversations: Conversation[] = admin
    ? (adminQuery.data?.data ?? [])
    : (myQuery.data?.data ?? []);

  const isLoading = admin ? adminQuery.isLoading : myQuery.isLoading;

  // Auto-open thread from ?thread= query param (notification link).
  useEffect(() => {
    const threadId = searchParams.get('thread');
    if (!threadId || conversations.length === 0) return;
    const found = conversations.find((c) => c.id === threadId);
    if (found) {
      setSelected(found);
      setSearchParams({}, { replace: true });
    }
  }, [conversations, searchParams, setSearchParams]);

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm">
      {/* ── Sidebar ── */}
      {/* Mobile: show list only when nothing selected; Desktop: always visible */}
      <div className={cn(
        'flex flex-col border-r border-[var(--border-subtle)]',
        'w-full md:w-80 md:shrink-0',
        selected ? 'hidden md:flex' : 'flex'
      )}>
        <div className="px-4 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h1 className="text-base font-semibold text-[var(--text-1)]">
            {admin ? 'Support Inbox' : 'My Requests'}
          </h1>
          {!admin && (
            <button
              onClick={() => setShowNew(true)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-[var(--brand-hex)] text-white font-medium hover:bg-[var(--brand-dark-hex)]"
            >
              <MessageSquarePlus size={14} /> New
            </button>
          )}
          {admin && (
            <button
              onClick={() => setShowAdminNew(true)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-[var(--brand-hex)] text-white font-medium hover:bg-[var(--brand-dark-hex)]"
            >
              <MessageSquarePlus size={14} /> New
            </button>
          )}
        </div>

        {/* Admin filter tabs */}
        {admin && (
          <div className="flex border-b border-[var(--border-subtle)]">
            {(['open', 'resolved', ''] as const).map((f) => (
              <button
                key={f}
                onClick={() => setAdminFilter(f)}
                className={cn(
                  'flex-1 py-2.5 text-xs font-medium transition-colors',
                  adminFilter === f
                    ? 'border-b-2 border-[var(--brand-hex)] text-[var(--brand-hex)]'
                    : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
                )}
              >
                {f === '' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--brand-hex)', borderTopColor: 'transparent' }} />
            </div>
          ) : (
            <ConvList
              conversations={conversations}
              onSelect={setSelected}
              selected={selected}
            />
          )}
        </div>
      </div>

      {/* ── Detail pane ── */}
      {/* Mobile: show detail only when something selected; Desktop: always visible */}
      <div className={cn(
        'flex-1 flex flex-col',
        selected ? 'flex' : 'hidden md:flex'
      )}>
        {selected ? (
          <ThreadDetail
            conv={selected}
            memberRole={activeMemberRole}
            currentMemberId={activeProjectMemberId}
            onBack={() => setSelected(null)}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-4)] gap-3">
            <MessageSquarePlus size={40} className="opacity-20" />
            <p className="text-sm">Select a conversation to view</p>
            {!admin && (
              <button
                onClick={() => setShowNew(true)}
                className="mt-2 text-sm px-4 py-2 rounded-xl bg-[var(--brand-hex)] text-white font-medium hover:bg-[var(--brand-dark-hex)]"
              >
                Open new request
              </button>
            )}
          </div>
        )}
      </div>

      {showNew && <NewConversationModal onClose={() => setShowNew(false)} />}
      {showAdminNew && <AdminNewMessageModal onClose={() => setShowAdminNew(false)} />}
    </div>
  );
}
