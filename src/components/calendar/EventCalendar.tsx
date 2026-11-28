import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { CalendarEvent, CalendarNote } from '@/types';
import { Button } from '@/components/ui/Button';

interface EventCalendarProps {
  events: CalendarEvent[];
  notes?: CalendarNote[];
  onEventClick?: (event: CalendarEvent) => void;
  onNoteClick?: (note: CalendarNote) => void;
  onDateClick?: (date: Date) => void;
}

export default function EventCalendar({ events, notes = [], onEventClick, onNoteClick, onDateClick }: EventCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [agendaDate, setAgendaDate] = useState<Date | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Get first day of month and number of days
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startDayOfWeek = firstDay.getDay(); // 0 = Sunday

  // Generate calendar grid
  const calendarDays = useMemo(() => {
    const days: (Date | null)[] = [];
    
    // Add empty cells for days before month starts
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    
    return days;
  }, [year, month, daysInMonth, startDayOfWeek]);

  // Group events and notes by date
  const itemsByDate = useMemo(() => {
    const map = new Map<string, { events: CalendarEvent[]; notes: CalendarNote[] }>();
    
    // Add events (spanning multiple days)
    events.forEach((event) => {
      const start = new Date(event.startAt);
      const end = new Date(event.endAt);
      
      const current = new Date(start);
      while (current <= end) {
        const key = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}`;
        if (!map.has(key)) {
          map.set(key, { events: [], notes: [] });
        }
        map.get(key)!.events.push(event);
        current.setDate(current.getDate() + 1);
      }
    });

    // Add notes (single day only)
    notes.forEach((note) => {
      const date = new Date(note.date);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (!map.has(key)) {
        map.set(key, { events: [], notes: [] });
      }
      map.get(key)!.notes.push(note);
    });
    
    return map;
  }, [events, notes]);

  const getItemsForDate = (date: Date) => {
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return itemsByDate.get(key) || { events: [], notes: [] };
  };

  const openDayAgenda = (date: Date) => {
    setAgendaDate(date);
  };

  const closeDayAgenda = () => {
    setAgendaDate(null);
  };

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.getDate() === today.getDate() &&
           date.getMonth() === today.getMonth() &&
           date.getFullYear() === today.getFullYear();
  };

  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const STATUS_COLORS: Record<string, string> = {
    draft: 'bg-yellow-400',
    published: 'bg-green-500',
    cancelled: 'bg-red-500',
    ended: 'bg-gray-400',
  };

  const getColorClass = (color: string): string => {
    const colorMap: Record<string, string> = {
      blue: '#3b82f6',
      green: '#10b981',
      yellow: '#fbbf24',
      red: '#ef4444',
      purple: '#a855f7',
      pink: '#ec4899',
      orange: '#f97316',
      gray: '#9ca3af',
    };
    return colorMap[color] || colorMap.blue;
  };

  const agendaItems = useMemo(() => {
    if (!agendaDate) {
      return { events: [] as CalendarEvent[], notes: [] as CalendarNote[] };
    }

    const items = getItemsForDate(agendaDate);
    return {
      events: [...items.events].sort(
        (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
      ),
      notes: [...items.notes],
    };
  }, [agendaDate, itemsByDate]);

  const formatAgendaDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatEventTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">{monthName}</h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={goToToday}>
            Today
          </Button>
          <div className="flex">
            <button
              onClick={goToPreviousMonth}
              className="p-2 hover:bg-gray-100 rounded-l-lg border border-gray-200"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={goToNextMonth}
              className="p-2 hover:bg-gray-100 rounded-r-lg border-l-0 border border-gray-200"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="px-2 py-3 text-center text-xs font-semibold text-gray-600">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {calendarDays.map((date, index) => {
          if (!date) {
            return <div key={`empty-${index}`} className="aspect-square border-b border-r border-gray-100" />;
          }

          const { events: dayEvents, notes: dayNotes } = getItemsForDate(date);
          const isTodayDate = isToday(date);
          const totalItems = dayEvents.length + dayNotes.length;
          const hasMoreItems = totalItems > 3;
          const visibleEventCount = hasMoreItems ? Math.min(dayEvents.length, 2) : Math.min(dayEvents.length, 3);
          const remainingSlots = hasMoreItems ? Math.max(0, 2 - visibleEventCount) : Math.max(0, 3 - visibleEventCount);
          const visibleNoteCount = Math.min(dayNotes.length, remainingSlots);

          return (
            <div
              key={index}
              onClick={() => onDateClick?.(date)}
              className={`aspect-square border-b border-r border-gray-100 p-2 hover:bg-gray-50 transition cursor-pointer ${
                isTodayDate ? 'bg-blue-50' : ''
              }`}
            >
              <div className="flex flex-col h-full">
                <div className={`text-sm font-medium mb-1 ${
                  isTodayDate ? 'text-blue-600' : 'text-gray-700'
                }`}>
                  {date.getDate()}
                </div>
                <div className="flex-1 overflow-hidden space-y-0.5">
                  {/* Display events */}
                  {dayEvents.slice(0, visibleEventCount).map((event) => (
                    <div
                      key={`event-${event.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick?.(event);
                      }}
                      className={`text-xs px-1.5 py-0.5 rounded truncate text-white font-medium hover:opacity-80 transition ${
                        STATUS_COLORS[event.status] || 'bg-gray-400'
                      }`}
                      title={event.title}
                    >
                      <span className="truncate">{event.title}</span>
                    </div>
                  ))}
                  
                  {/* Display notes */}
                  {dayNotes.slice(0, visibleNoteCount).map((note) => (
                    <div
                      key={`note-${note.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onNoteClick?.(note);
                      }}
                      className={`text-xs px-1.5 py-0.5 rounded truncate text-white font-medium hover:opacity-80 transition bg-${note.color}-500`}
                      style={{ backgroundColor: getColorClass(note.color) }}
                      title={note.title}
                    >
                      📝 <span className="truncate">{note.title}</span>
                    </div>
                  ))}
                </div>
                {hasMoreItems && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDayAgenda(date);
                    }}
                    className="text-xs text-blue-600 hover:text-blue-700 hover:underline px-1.5 text-left mt-0.5"
                  >
                    +{totalItems - (visibleEventCount + visibleNoteCount)} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Day agenda modal */}
      {agendaDate && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={closeDayAgenda}
        >
          <div
            className="bg-white w-full max-w-xl rounded-xl shadow-2xl max-h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">All items for this day</h3>
                <p className="text-sm text-gray-500">{formatAgendaDate(agendaDate)}</p>
              </div>
              <button
                type="button"
                onClick={closeDayAgenda}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto max-h-[calc(85vh-80px)] space-y-6">
              <section>
                <h4 className="text-sm font-semibold text-gray-700 mb-2">
                  Events ({agendaItems.events.length})
                </h4>
                {agendaItems.events.length === 0 ? (
                  <p className="text-sm text-gray-400">No events</p>
                ) : (
                  <div className="space-y-2">
                    {agendaItems.events.map((event) => (
                      <button
                        key={`agenda-event-${event.id}`}
                        type="button"
                        onClick={() => {
                          onEventClick?.(event);
                          closeDayAgenda();
                        }}
                        className="w-full text-left border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className={`inline-block w-2.5 h-2.5 rounded-full ${STATUS_COLORS[event.status] || 'bg-gray-400'}`}
                          />
                          <span className="text-sm font-medium text-gray-900 truncate">{event.title}</span>
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatEventTime(event.startAt)} - {formatEventTime(event.endAt)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h4 className="text-sm font-semibold text-gray-700 mb-2">
                  Notes ({agendaItems.notes.length})
                </h4>
                {agendaItems.notes.length === 0 ? (
                  <p className="text-sm text-gray-400">No notes</p>
                ) : (
                  <div className="space-y-2">
                    {agendaItems.notes.map((note) => (
                      <button
                        key={`agenda-note-${note.id}`}
                        type="button"
                        onClick={() => {
                          onNoteClick?.(note);
                          closeDayAgenda();
                        }}
                        className="w-full text-left border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: getColorClass(note.color) }}
                          />
                          <span className="text-sm font-medium text-gray-900 truncate">{note.title}</span>
                        </div>
                        {note.description && (
                          <div className="text-xs text-gray-500 line-clamp-2">{note.description}</div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="px-6 py-3 border-t border-gray-200 bg-gray-50 flex items-center gap-4 text-xs">
        <span className="text-gray-600 font-medium">Status:</span>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-yellow-400" />
          <span className="text-gray-700">Draft</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-green-500" />
          <span className="text-gray-700">Published</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-red-500" />
          <span className="text-gray-700">Cancelled</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-gray-400" />
          <span className="text-gray-700">Ended</span>
        </div>
      </div>
    </div>
  );
}
