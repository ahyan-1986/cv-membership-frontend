import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Calendar, MapPin, Users, Ticket, Pencil, Trash2,
  Send, X, ChevronLeft, ChevronRight, Eye, AlertTriangle,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import {
  listEvents, createEvent, updateEvent, uploadEventBanner,
  publishEvent, cancelEvent, endEvent, deleteEvent,
  type CreateEventPayload,
} from '@/api/events';
import type { Event } from '@/types';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '@/lib/apiError';

const PAGE_SIZE = 12;

const STATUS_STYLES: Record<string, string> = {
  draft:     'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  ended:     'bg-gray-100 text-gray-600',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-500'}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

type FormData = Pick<CreateEventPayload, 'title' | 'description' | 'location' | 'startAt' | 'endAt' | 'maxCapacity'>;

const EMPTY_FORM: FormData = {
  title: '', description: '', location: '',
  startAt: '', endAt: '', maxCapacity: 0,
};

export default function EventsPage() {
  const { activeProject, activeMemberRole } = useProject();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const canWrite = activeMemberRole === 'project_admin' || activeMemberRole === 'admin';
  const canDelete = activeMemberRole === 'project_admin';

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');

  // ─── Modal state ──────────────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  // ─── Query ────────────────────────────────────────────────────────────────
  const { data, isLoading } = useQuery({
    queryKey: ['events', activeProject?.id, statusFilter, page],
    queryFn: () => listEvents({ status: statusFilter || undefined, page, size: PAGE_SIZE }),
    enabled: !!activeProject,
  });

  const events = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  useEffect(() => {
    const editEventId = (location.state as { editEventId?: string } | null)?.editEventId;
    if (!editEventId || events.length === 0) return;

    const target = events.find((evt) => evt.id === editEventId);
    if (target && canWrite) {
      openEdit(target);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, events, canWrite, navigate]);

  // ─── Mutations ────────────────────────────────────────────────────────────
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['events', activeProject?.id] });
    qc.invalidateQueries({ queryKey: ['calendar-events'] }); // Also invalidate calendar view
  };

  const createMut = useMutation({
    mutationFn: async (payload: CreateEventPayload) => {
      const evt = await createEvent(payload);
      if (bannerFile) await uploadEventBanner(evt.id, bannerFile);
      return evt;
    },
    onSuccess: () => { invalidate(); closeForm(); },
    onError: (err: unknown) => setFormError(getApiErrorMessage(err, 'Failed to create event.')),
  });

  const updateMut = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<CreateEventPayload> }) => {
      const evt = await updateEvent(id, payload);
      if (bannerFile) await uploadEventBanner(evt.id, bannerFile);
      return evt;
    },
    onSuccess: () => { invalidate(); closeForm(); },
    onError: (err: unknown) => setFormError(getApiErrorMessage(err, 'Failed to update event.')),
  });

  const publishMut = useMutation({
    mutationFn: publishEvent,
    onSuccess: invalidate,
  });

  const cancelMut = useMutation({
    mutationFn: cancelEvent,
    onSuccess: invalidate,
  });

  const endMut = useMutation({
    mutationFn: endEvent,
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: deleteEvent,
    onSuccess: invalidate,
  });

  // ─── Handlers ─────────────────────────────────────────────────────────────
  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setBannerFile(null);
    setBannerPreview(null);
    setShowForm(true);
  }

  function openEdit(evt: Event) {
    setEditing(evt);
    setForm({
      title: evt.title,
      description: evt.description,
      location: evt.location,
      startAt: evt.startAt ? evt.startAt.slice(0, 16) : '',
      endAt: evt.endAt ? evt.endAt.slice(0, 16) : '',
      maxCapacity: evt.maxCapacity,
    });
    setBannerFile(null);
    setBannerPreview(evt.bannerUrl || null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setBannerFile(null);
    setBannerPreview(null);
    setFormError('');
  }

  function handleBannerChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload: CreateEventPayload = {
      ...form,
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
    };
    if (editing) {
      updateMut.mutate({ id: editing.id, payload });
    } else {
      createMut.mutate(payload);
    }
  }

  const isSaving = createMut.isPending || updateMut.isPending;

  const isSubExpired = formError.startsWith('SUBSCRIPTION_EXPIRED:');
  const cleanFormError = isSubExpired ? formError.replace('SUBSCRIPTION_EXPIRED: ', '') : formError;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Events</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage events and tickets for your community</p>
        </div>
        {canWrite && (
          <Button onClick={openCreate} className="flex items-center gap-2">
            <Plus size={16} /> New Event
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {['', 'draft', 'published', 'cancelled', 'ended'].map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
              statusFilter === s
                ? 'bg-[#3b5bdb] text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Event Grid */}
      {isLoading ? (
        <div className="text-center py-16 text-gray-400">Loading events…</div>
      ) : events.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Calendar size={40} className="mx-auto mb-3 opacity-40" />
          <p>No events found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((evt) => (
            <EventCard
              key={evt.id}
              event={evt}
              canWrite={canWrite}
              canDelete={canDelete}
              onView={() => navigate(`/dashboard/events/${evt.id}`)}
              onEdit={() => openEdit(evt)}
              onPublish={() => publishMut.mutate(evt.id)}
              onCancel={() => cancelMut.mutate(evt.id)}
              onEnd={() => endMut.mutate(evt.id)}
              onDelete={() => {
                if (confirm('Delete this event?')) deleteMut.mutate(evt.id);
              }}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
            <ChevronLeft size={16} />
          </Button>
          <span className="text-sm text-gray-600">{page} / {totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
            <ChevronRight size={16} />
          </Button>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-semibold">{editing ? 'Edit Event' : 'New Event'}</h2>
              <button onClick={closeForm} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Banner */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Banner Image</label>
                {bannerPreview && (
                  <img src={bannerPreview} alt="banner" className="w-full h-32 object-cover rounded-lg mb-2" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerChange}
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-sm file:font-medium file:bg-[#eef2ff] file:text-[#3b5bdb] hover:file:bg-[#dce4ff]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  placeholder="Event title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30 focus:border-[#3b5bdb]"
                  placeholder="Event description…"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Venue or address"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start *</label>
                  <input
                    type="datetime-local"
                    value={form.startAt}
                    onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                    required
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30 focus:border-[#3b5bdb]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End *</label>
                  <input
                    type="datetime-local"
                    value={form.endAt}
                    onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                    required
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30 focus:border-[#3b5bdb]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Capacity (0 = unlimited)</label>
                <Input
                  type="number"
                  min="0"
                  value={form.maxCapacity}
                  onChange={(e) => setForm({ ...form, maxCapacity: parseInt(e.target.value) || 0 })}
                />
              </div>

              {formError && (
                isSubExpired ? (
                  <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Subscription expired — </span>
                      {cleanFormError}{' '}
                      <a href="/dashboard/settings?section=subscription" className="underline font-semibold">Renew now</a>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-red-500">{formError}</p>
                )
              )}

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={closeForm}>Cancel</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Saving…' : editing ? 'Save Changes' : 'Create Event'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EventCard ────────────────────────────────────────────────────────────────

interface EventCardProps {
  event: Event;
  canWrite: boolean;
  canDelete: boolean;
  onView: () => void;
  onEdit: () => void;
  onPublish: () => void;
  onCancel: () => void;
  onEnd: () => void;
  onDelete: () => void;
}

function EventCard({ event, canWrite, canDelete, onView, onEdit, onPublish, onCancel, onEnd, onDelete }: EventCardProps) {
  const totalSold = event.ticketTypes?.reduce((sum, tt) => sum + tt.soldCount, 0) ?? 0;

  return (
    <Card className="overflow-hidden cursor-pointer group hover:shadow-md transition-shadow">
      {/* Banner */}
      <div
        className="h-36 bg-gradient-to-br from-[#3b5bdb]/20 to-[#845ef7]/20 relative overflow-hidden"
        onClick={onView}
      >
        {event.bannerUrl ? (
          <img src={event.bannerUrl} alt={event.title} className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Calendar size={36} className="text-[#3b5bdb]/40" />
          </div>
        )}
        <div className="absolute top-2 right-2">
          <StatusBadge status={event.status} />
        </div>
      </div>

      <CardContent className="p-4 space-y-2">
        <h3
          className="font-semibold text-gray-900 line-clamp-1 group-hover:text-[#3b5bdb] transition-colors cursor-pointer"
          onClick={onView}
        >
          {event.title}
        </h3>

        {event.location && (
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <MapPin size={12} />
            <span className="truncate">{event.location}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <Calendar size={12} />
          <span>{formatDate(event.startAt)}</span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <Ticket size={12} />
          <span>{totalSold} ticket{totalSold !== 1 ? 's' : ''} sold</span>
          {event.maxCapacity > 0 && <span>/ {event.maxCapacity} max</span>}
        </div>

        {canWrite && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gray-100">
            <button
              onClick={onView}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-50 hover:bg-gray-100 rounded-lg text-gray-600 transition-colors"
            >
              <Eye size={11} /> View
            </button>
            <button
              onClick={onEdit}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-50 hover:bg-gray-100 rounded-lg text-gray-600 transition-colors"
            >
              <Pencil size={11} /> Edit
            </button>
            {event.status === 'draft' && (
              <button
                onClick={onPublish}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-green-50 hover:bg-green-100 rounded-lg text-green-700 transition-colors"
              >
                <Send size={11} /> Publish
              </button>
            )}
            {event.status === 'published' && (
              <>
                <button
                  onClick={onEnd}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-yellow-50 hover:bg-yellow-100 rounded-lg text-yellow-700 transition-colors"
                >
                  End
                </button>
                <button
                  onClick={onCancel}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-red-50 hover:bg-red-100 rounded-lg text-red-700 transition-colors"
                >
                  Cancel
                </button>
              </>
            )}
            {event.status === 'ended' && (
              <button
                onClick={onPublish}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-green-50 hover:bg-green-100 rounded-lg text-green-700 transition-colors"
              >
                <Send size={11} /> Republish
              </button>
            )}
            {event.status === 'cancelled' && (
              <button
                onClick={onPublish}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-green-50 hover:bg-green-100 rounded-lg text-green-700 transition-colors"
              >
                <Send size={11} /> Republish
              </button>
            )}
            {canDelete && (
              <button
                onClick={onDelete}
                className="flex items-center gap-1 px-2 py-1 text-xs bg-red-50 hover:bg-red-100 rounded-lg text-red-700 transition-colors ml-auto"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
