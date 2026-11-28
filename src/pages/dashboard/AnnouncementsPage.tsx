import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Pin,
  PinOff,
  Megaphone,
  Pencil,
  Trash2,
  Paperclip,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Archive,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { announcementsApi, type Announcement, type CreateAnnouncementPayload, type UpdateAnnouncementPayload } from '@/api/announcements';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import RichTextEditor from '@/components/editor/RichTextEditor';

const PAGE_SIZE = 10;

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'bg-yellow-100 text-yellow-800' },
  published: { label: 'Published', color: 'bg-green-100 text-green-800' },
  archived: { label: 'Archived', color: 'bg-gray-100 text-gray-600' },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] ?? { label: status, color: 'bg-gray-100 text-gray-500' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>
      {s.label}
    </span>
  );
}

type FormData = {
  title: string;
  content: string;
  status: 'draft' | 'published';
  isPinned: boolean;
};

const EMPTY_FORM: FormData = { title: '', content: '', status: 'draft', isPinned: false };

export default function AnnouncementsPage() {
  const { activeProject, activeMemberRole } = useProject();
  const qc = useQueryClient();

  const canWrite =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'moderator' ||
    activeMemberRole === 'admin';
  const canDelete = activeMemberRole === 'project_admin';

  // Filters + pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);

  // View modal
  const [viewingAnn, setViewingAnn] = useState<Announcement | null>(null);

  // PDF upload
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Queries ──────────────────────────────────────────────────────────────
  const { data, isLoading } = useQuery({
    queryKey: ['announcements', activeProject?.id, statusFilter, search, page],
    queryFn: () =>
      announcementsApi.list({ status: statusFilter, search, page, size: PAGE_SIZE }),
    enabled: !!activeProject,
    staleTime: 30_000,
  });

  const announcements: Announcement[] = (data?.data as any)?.data ?? [];
  const totalItems: number = (data?.data as any)?.totalItems ?? 0;
  const totalPages: number = (data?.data as any)?.totalPages ?? 1;

  // ─── Mutations ────────────────────────────────────────────────────────────
  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ['announcements', activeProject?.id] });

  const createMutation = useMutation({
    mutationFn: (payload: CreateAnnouncementPayload) => announcementsApi.create(payload),
    onSuccess: async (res) => {
      const id = (res.data as any)?.data?.id as string | undefined;
      if (id && pendingFile) {
        await announcementsApi.uploadAttachment(id, pendingFile);
      }
      invalidate();
      closeModal();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAnnouncementPayload }) =>
      announcementsApi.update(id, payload),
    onSuccess: async (_, vars) => {
      if (pendingFile) {
        await announcementsApi.uploadAttachment(vars.id, pendingFile);
      }
      invalidate();
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => announcementsApi.delete(id),
    onSuccess: () => invalidate(),
  });

  const togglePinMutation = useMutation({
    mutationFn: (id: string) => announcementsApi.togglePin(id),
    onSuccess: () => invalidate(),
  });

  // ─── Handlers ────────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPendingFile(null);
    setShowModal(true);
  };

  const openEdit = (a: Announcement) => {
    setEditingId(a.id);
    setForm({
      title: a.title,
      content: a.content,
      status: a.status === 'archived' ? 'draft' : a.status,
      isPinned: a.isPinned,
    });
    setPendingFile(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPendingFile(null);
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.content.trim()) return;
    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        payload: { ...form, status: form.status as UpdateAnnouncementPayload['status'] },
      });
    } else {
      createMutation.mutate(form);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      alert('Only PDF files are allowed.');
      return;
    }
    setPendingFile(file);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') setPage(1);
  };

  if (!activeProject) {
    return (
      <div className="p-8 text-center text-gray-500">
        Select a project to view announcements.
      </div>
    );
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="text-indigo-600" size={22} />
          <h1 className="text-xl font-semibold text-gray-900">Announcements</h1>
          {totalItems > 0 && (
            <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">
              {totalItems}
            </span>
          )}
        </div>
        {canWrite && (
          <Button onClick={openCreate} className="flex items-center gap-1.5">
            <Plus size={16} />
            New Announcement
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="pl-8"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : announcements.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          No announcements found.
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <Card key={a.id} className={a.isPinned ? 'border-l-4 border-l-indigo-500' : ''}>
              <CardContent className="pt-4 pb-3">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {a.isPinned && (
                        <Pin size={13} className="text-indigo-500 shrink-0" />
                      )}
                      <span className="font-medium text-gray-900 truncate">{a.title}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(a.createdAt).toLocaleDateString(undefined, {
                        year: 'numeric', month: 'short', day: 'numeric',
                      })}
                      {a.publishedAt && ` · Published ${new Date(a.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
                      {a.attachmentName && (
                        <span className="ml-2 inline-flex items-center gap-0.5 text-indigo-600">
                          <Paperclip size={11} /> {a.attachmentName}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      title="View"
                      onClick={() => setViewingAnn(a)}
                      className="p-1.5 text-gray-400 hover:text-gray-700 rounded transition-colors"
                    >
                      <Eye size={15} />
                    </button>
                    {canWrite && (
                      <>
                        <button
                          title={a.isPinned ? 'Unpin' : 'Pin'}
                          onClick={() => togglePinMutation.mutate(a.id)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 rounded transition-colors"
                        >
                          {a.isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                        </button>
                        <button
                          title="Edit"
                          onClick={() => openEdit(a)}
                          className="p-1.5 text-gray-400 hover:text-gray-700 rounded transition-colors"
                        >
                          <Pencil size={15} />
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        title="Delete"
                        onClick={() => {
                          if (window.confirm('Delete this announcement?')) {
                            deleteMutation.mutate(a.id);
                          }
                        }}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500 pt-2">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft size={14} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-16 px-4 pb-8 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="font-semibold text-gray-900">
                {editingId ? 'Edit Announcement' : 'New Announcement'}
              </h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Announcement title"
                  maxLength={500}
                />
              </div>

              {/* Content (rich text) */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Content *</label>
                <RichTextEditor
                  content={form.content}
                  onChange={(html) => setForm((f) => ({ ...f, content: html }))}
                />
              </div>

              {/* Status + Pin row */}
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as FormData['status'] }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
                <div className="flex items-end pb-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={form.isPinned}
                      onChange={(e) => setForm((f) => ({ ...f, isPinned: e.target.checked }))}
                      className="rounded border-gray-300"
                    />
                    Pin this announcement
                  </label>
                </div>
              </div>

              {/* PDF attachment */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  PDF Attachment (optional)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                  >
                    <Paperclip size={14} />
                    {pendingFile ? pendingFile.name : 'Choose PDF file'}
                  </button>
                  {pendingFile && (
                    <button
                      type="button"
                      onClick={() => setPendingFile(null)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
              <Button variant="outline" onClick={closeModal} disabled={isMutating}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={isMutating || !form.title.trim()}>
                {isMutating ? 'Saving…' : editingId ? 'Save Changes' : 'Create'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewingAnn && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-16 px-4 pb-8 overflow-y-auto"
          onClick={() => setViewingAnn(null)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div className="flex items-center gap-2">
                {viewingAnn.isPinned && <Pin size={14} className="text-indigo-500" />}
                <h2 className="font-semibold text-gray-900">{viewingAnn.title}</h2>
                <StatusBadge status={viewingAnn.status} />
              </div>
              <button onClick={() => setViewingAnn(null)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <div className="px-6 py-5">
              <RichTextEditor
                content={viewingAnn.content}
                onChange={() => {}}
                readOnly
              />
              {viewingAnn.attachmentUrl && (
                <div className="mt-4 pt-4 border-t">
                  <a
                    href={viewingAnn.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:underline"
                  >
                    <Paperclip size={14} />
                    {viewingAnn.attachmentName ?? 'Download attachment'}
                  </a>
                </div>
              )}
              <p className="mt-4 text-xs text-gray-400">
                Posted {new Date(viewingAnn.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric', month: 'long', day: 'numeric',
                })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
