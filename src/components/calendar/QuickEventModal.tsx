import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from '@/api/events';
import type { CreateCalendarEventPayload, UpdateCalendarEventPayload } from '@/api/events';
import type { CalendarEvent } from '@/types';
import { Button } from '@/components/ui/Button';

interface QuickEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate?: Date;
  editEvent?: CalendarEvent;
}

export function QuickEventModal({ isOpen, onClose, selectedDate, editEvent }: QuickEventModalProps) {
  const queryClient = useQueryClient();
  const isEditing = !!editEvent;

  // Initialize form with either edit data or new event defaults
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    location: string;
    startAt: string;
    endAt: string;
  }>(() => {
    if (editEvent) {
      // Parse existing event for editing
      const startDate = new Date(editEvent.startAt);
      const endDate = new Date(editEvent.endAt);
      return {
        title: editEvent.title,
        description: editEvent.description || '',
        location: editEvent.location || '',
        startAt: formatDateTimeLocal(startDate),
        endAt: formatDateTimeLocal(endDate),
      };
    }

    // New event defaults
    const now = selectedDate || new Date();
    const start = new Date(now);
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(10, 0, 0, 0);

    return {
      title: '',
      description: '',
      location: '',
      startAt: formatDateTimeLocal(start),
      endAt: formatDateTimeLocal(end),
    };
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (payload: CreateCalendarEventPayload) => createCalendarEvent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      onClose();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: (payload: UpdateCalendarEventPayload) => updateCalendarEvent(editEvent!.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      onClose();
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: () => deleteCalendarEvent(editEvent!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      title: formData.title,
      description: formData.description || undefined,
      location: formData.location || undefined,
      startAt: new Date(formData.startAt).toISOString(),
      endAt: new Date(formData.endAt).toISOString(),
    };

    if (isEditing) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = () => {
    if (isEditing && window.confirm('Are you sure you want to delete this calendar event?')) {
      deleteMutation.mutate();
    }
  };

  if (!isOpen) return null;

  const isLoading = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const error = createMutation.error || updateMutation.error || deleteMutation.error;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Edit Calendar Event' : 'Add Calendar Event'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 transition-colors"
            disabled={isLoading}
          >
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="title"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb]"
              placeholder="Event title"
              disabled={isLoading}
            />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb] resize-none"
              placeholder="Event description"
              rows={3}
              disabled={isLoading}
            />
          </div>

          {/* Location */}
          <div>
            <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
              Location
            </label>
            <input
              type="text"
              id="location"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb]"
              placeholder="Event location"
              disabled={isLoading}
            />
          </div>

          {/* Start Date/Time */}
          <div>
            <label htmlFor="startAt" className="block text-sm font-medium text-gray-700 mb-1">
              Start <span className="text-red-500">*</span>
            </label>
            <input
              type="datetime-local"
              id="startAt"
              required
              value={formData.startAt}
              onChange={(e) => setFormData({ ...formData, startAt: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb]"
              disabled={isLoading}
            />
          </div>

          {/* End Date/Time */}
          <div>
            <label htmlFor="endAt" className="block text-sm font-medium text-gray-700 mb-1">
              End <span className="text-red-500">*</span>
            </label>
            <input
              type="datetime-local"
              id="endAt"
              required
              value={formData.endAt}
              onChange={(e) => setFormData({ ...formData, endAt: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb]"
              disabled={isLoading}
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
              <p className="text-sm text-red-600">{(error as Error).message}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            {isEditing ? (
              <Button
                type="button"
                onClick={handleDelete}
                variant="outline"
                disabled={isLoading}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                Delete
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button type="button" onClick={onClose} variant="outline" disabled={isLoading}>
Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Saving...' : isEditing ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// Helper to format date for datetime-local input
function formatDateTimeLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
