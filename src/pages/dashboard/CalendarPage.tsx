import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Calendar as CalendarIcon, Eye, MapPin, Clock, Plus } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { getCalendarEvents, getCalendarNotes } from '@/api/events';
import type { CalendarEvent, CalendarNote } from '@/types';
import EventCalendar from '@/components/calendar/EventCalendar';
import { QuickNoteModal } from '@/components/calendar/QuickNoteModal';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  ended: 'bg-gray-100 text-gray-600',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-500'}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CalendarPage() {
  const { activeProject, activeMemberRole } = useProject();
  const navigate = useNavigate();
  const canManageCalendar =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'admin' ||
    activeMemberRole === 'moderator';

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedNote, setSelectedNote] = useState<CalendarNote | null>(null);
  const [statusFilter, setStatusFilter] = useState('published');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<Date | undefined>(undefined);
  const [editingNote, setEditingNote] = useState<CalendarNote | undefined>(undefined);

  // Calculate date range for current month view
  const { startDate, endDate, startDateISO, endDateISO } = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59);
    
    return {
      startDate: start.toISOString().split('T')[0], // YYYY-MM-DD for events
      endDate: end.toISOString().split('T')[0],     // YYYY-MM-DD for events
      startDateISO: start.toISOString(),            // RFC3339 for notes
      endDateISO: end.toISOString(),                // RFC3339 for notes
    };
  }, [currentDate]);

  // Fetch calendar events (expects YYYY-MM-DD)
  const { data: events = [], isLoading: eventsLoading } = useQuery({
    queryKey: ['calendar-events', activeProject?.id, startDate, endDate, statusFilter],
    queryFn: () => getCalendarEvents({
      startDate,
      endDate,
      status: statusFilter || undefined,
    }),
    enabled: !!activeProject,
  });

  // Fetch calendar notes (expects RFC3339)
  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['calendar-notes', activeProject?.id, startDateISO, endDateISO],
    queryFn: () => getCalendarNotes({
      startDate: startDateISO,
      endDate: endDateISO,
    }),
    enabled: !!activeProject,
  });

  const isLoading = eventsLoading || notesLoading;

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setSelectedNote(null);
  };

  const handleNoteClick = (note: CalendarNote) => {
    setSelectedNote(note);
    setSelectedEvent(null);
  };

  const handleDateClick = (date: Date) => {
    // Open modal to create new note on selected date
    setModalDate(date);
    setEditingNote(undefined);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setModalDate(undefined);
    setEditingNote(undefined);
  };

  const handleAddNote = () => {
    setModalDate(new Date());
    setEditingNote(undefined);
    setIsModalOpen(true);
  };

  const handleEditSelectedNote = () => {
    if (!selectedNote || !canManageCalendar) return;
    setModalDate(new Date(selectedNote.date));
    setEditingNote(selectedNote);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <CalendarIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Event Calendar</h1>
            <p className="text-sm text-gray-500">View and manage association events</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-1)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-hex)]"
          >
            <option value="">All Events</option>
            <option value="published">Published Only</option>
            {canManageCalendar && <option value="draft">Drafts</option>}
            <option value="ended">Ended</option>
          </select>

          <Button onClick={handleAddNote} variant="outline">
            <Plus size={16} />
            Add Note
          </Button>

          <Button onClick={() => navigate('/dashboard/events')}>
            Manage Events
          </Button>
        </div>
      </div>

      {/* Modal */}
      <QuickNoteModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        selectedDate={modalDate}
        editNote={editingNote}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <EventCalendar
            events={events}
            notes={notes}
            onEventClick={handleEventClick}
            onNoteClick={handleNoteClick}
            onDateClick={handleDateClick}
          />
        </div>

        {/* Details Panel */}
        <div>
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900">
                {selectedEvent
                  ? 'Event Details'
                  : selectedNote
                    ? 'Note Details'
                    : 'Select Event or Note'}
              </h3>
            </CardHeader>
            <CardContent>
              {selectedEvent ? (
                <div className="space-y-4">
                  {selectedEvent.bannerUrl && (
                    <img
                      src={selectedEvent.bannerUrl}
                      alt={selectedEvent.title}
                      className="w-full h-32 object-cover rounded-lg"
                    />
                  )}

                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="font-semibold text-gray-900 text-base">
                        {selectedEvent.title}
                      </h4>
                      <StatusBadge status={selectedEvent.status} />
                    </div>
                    
                    {selectedEvent.description && (
                      <p className="text-sm text-gray-600 line-clamp-3 mb-3">
                        {selectedEvent.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2 text-gray-600">
                      <Clock size={16} className="mt-0.5 shrink-0" />
                      <div>
                        <div>Start: {formatDateTime(selectedEvent.startAt)}</div>
                        <div>End: {formatDateTime(selectedEvent.endAt)}</div>
                      </div>
                    </div>

                    {selectedEvent.location && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <MapPin size={16} className="shrink-0" />
                        <span>{selectedEvent.location}</span>
                      </div>
                    )}
                  </div>

                  <Button
                    className="w-full"
                    onClick={() => navigate(`/dashboard/events/${selectedEvent.id}`)}
                  >
                    <Eye size={16} />
                    View Full Details
                  </Button>
                  {canManageCalendar && (
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => navigate('/dashboard/events', { state: { editEventId: selectedEvent.id } })}
                    >
                      Edit Event
                    </Button>
                  )}
                </div>
              ) : selectedNote ? (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-gray-900 text-base mb-2">
                      {selectedNote.title}
                    </h4>
                    {selectedNote.description ? (
                      <p className="text-sm text-gray-600 whitespace-pre-wrap">
                        {selectedNote.description}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-400">No description</p>
                    )}
                  </div>

                  <div className="space-y-2 text-sm text-gray-600">
                    <div>
                      Date: {new Date(selectedNote.date).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </div>
                    <div className="flex items-center gap-2">
                      <span>Color:</span>
                      <span
                        className="inline-block w-3 h-3 rounded-full"
                        style={{ backgroundColor: selectedNote.color || '#3b82f6' }}
                      />
                      <span className="capitalize">{selectedNote.color || 'blue'}</span>
                    </div>
                  </div>

                  {canManageCalendar && (
                    <Button className="w-full" variant="outline" onClick={handleEditSelectedNote}>
                      Edit Note
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CalendarIcon size={48} className="mx-auto text-gray-300 mb-3" />
                  <p className="text-sm text-gray-500">
                    Click on an event or note label to see details
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Upcoming Events List */}
          {events.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <h3 className="text-lg font-semibold text-gray-900">
                  Upcoming Events ({events.filter(e => new Date(e.startAt) > new Date()).length})
                </h3>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {events
                    .filter(e => new Date(e.startAt) > new Date() && e.status === 'published')
                    .slice(0, 5)
                    .map((event) => (
                      <div
                        key={event.id}
                        onClick={() => setSelectedEvent(event)}
                        className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-gray-900 text-sm truncate">
                              {event.title}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {formatDateTime(event.startAt)}
                            </div>
                          </div>
                          <StatusBadge status={event.status} />
                        </div>
                      </div>
                    ))}
                  {events.filter(e => new Date(e.startAt) > new Date() && e.status === 'published').length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-4">
                      No upcoming published events
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
