import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { createCalendarNote, updateCalendarNote, deleteCalendarNote } from '@/api/events';
import type { CreateCalendarNotePayload, UpdateCalendarNotePayload } from '@/api/events';
import type { CalendarNote } from '@/types';
import { Button } from '@/components/ui/Button';

interface QuickNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate?: Date;
  editNote?: CalendarNote;
}

const COLOR_OPTIONS = [
  { value: 'blue', label: 'Blue', class: 'bg-blue-500' },
  { value: 'green', label: 'Green', class: 'bg-green-500' },
  { value: 'yellow', label: 'Yellow', class: 'bg-yellow-400' },
  { value: 'red', label: 'Red', class: 'bg-red-500' },
  { value: 'purple', label: 'Purple', class: 'bg-purple-500' },
  { value: 'pink', label: 'Pink', class: 'bg-pink-500' },
  { value: 'orange', label: 'Orange', class: 'bg-orange-500' },
  { value: 'gray', label: 'Gray', class: 'bg-gray-400' },
];

export function QuickNoteModal({ isOpen, onClose, selectedDate, editNote }: QuickNoteModalProps) {
  const queryClient = useQueryClient();
  const isEditing = !!editNote;

  // Initialize form with either edit data or new note defaults
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    date: string;
    color: string;
  }>(() => {
    if (editNote) {
      return {
        title: editNote.title,
        description: editNote.description || '',
        date: formatDateLocal(new Date(editNote.date)),
        color: editNote.color || 'blue',
      };
    }

    // New note defaults
    const date = selectedDate || new Date();
    return {
      title: '',
      description: '',
      date: formatDateLocal(date),
      color: 'blue',
    };
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (payload: CreateCalendarNotePayload) => createCalendarNote(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-notes'] });
      onClose();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: (payload: UpdateCalendarNotePayload) => updateCalendarNote(editNote!.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-notes'] });
      onClose();
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: () => deleteCalendarNote(editNote!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendar-notes'] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Convert date to ISO string
    const date = new Date(formData.date);
    date.setHours(0, 0, 0, 0); // Start of day

    const payload = {
      title: formData.title,
      description: formData.description || undefined,
      date: date.toISOString(),
      color: formData.color,
    };

    if (isEditing) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = () => {
    if (isEditing && window.confirm('Are you sure you want to delete this note?')) {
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
            {isEditing ? 'Edit Calendar Note' : 'Add Calendar Note'}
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
              placeholder="Note title"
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
              placeholder="Optional description"
              rows={3}
              disabled={isLoading}
            />
          </div>

          {/* Date */}
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-1">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              id="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/20 focus:border-[#3b5bdb]"
              disabled={isLoading}
            />
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: option.value })}
                  className={`w-10 h-10 rounded-lg ${option.class} transition-all ${
                    formData.color === option.value
                      ? 'ring-2 ring-offset-2 ring-[#3b5bdb]'
                      : 'opacity-60 hover:opacity-100'
                  }`}
                  title={option.label}
                  disabled={isLoading}
                />
              ))}
            </div>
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
                {isLoading ? 'Saving...' : isEditing ? 'Update' : 'Add'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// Helper to format date for date input (YYYY-MM-DD)
function formatDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
