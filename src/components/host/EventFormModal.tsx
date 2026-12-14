import React, { useEffect, useState } from 'react';
import { formatZodErrors } from '../../../shared/validation/common';
import { eventInputSchema } from '../../../shared/validation/eventSchema';
import type { EventFormPayload, HostEvent } from '../../types/event';
import { extractErrorMessage } from '../../utils/errorUtils';
import { toTimeInputValue } from '../../utils/formatters';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';

export interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: HostEvent | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (payload: EventFormPayload, existingId?: string) => Promise<void>;
}

interface FormState {
  title: string;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  description: string;
  is_active: boolean;
}

const emptyState: FormState = {
  title: '',
  event_date: '',
  start_time: '',
  end_time: '',
  location: '',
  description: '',
  is_active: true,
};

export const EventFormModal: React.FC<EventFormModalProps> = ({
  isOpen,
  editingEvent,
  defaultDate = '',
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<FormState>(emptyState);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setServerError(null);

    if (editingEvent) {
      setForm({
        title: editingEvent.title,
        event_date: editingEvent.event_date,
        start_time: toTimeInputValue(editingEvent.start_time),
        end_time: toTimeInputValue(editingEvent.end_time),
        location: editingEvent.location ?? '',
        description: editingEvent.description ?? '',
        is_active: editingEvent.is_active,
      });
    } else {
      setForm({
        ...emptyState,
        event_date: defaultDate,
      });
    }
  }, [isOpen, editingEvent, defaultDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = eventInputSchema.safeParse({
      title: form.title,
      event_date: form.event_date,
      start_time: form.start_time.trim() || null,
      end_time: form.end_time.trim() || null,
      location: form.location.trim() || null,
      description: form.description.trim() || null,
      is_active: form.is_active,
    });

    if (!parsed.success) {
      setFieldErrors(formatZodErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      await onSave(parsed.data, editingEvent?.id);
      onClose();
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to save event.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingEvent ? 'Edit Event' : 'Create New Event'}
      subtitle={
        editingEvent
          ? 'Updates synchronize immediately with the student calendar.'
          : 'Active events become immediately visible on the public student portal.'
      }
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Input
          label="Event Title"
          required
          placeholder="e.g., Robotics Workshop"
          value={form.title}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          error={fieldErrors.title?.[0]}
          disabled={isSaving}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Event Date"
            type="date"
            required
            value={form.event_date}
            onChange={(e) => setForm((p) => ({ ...p, event_date: e.target.value }))}
            error={fieldErrors.event_date?.[0]}
            disabled={isSaving}
          />
          <Input
            label="Start Time (optional)"
            type="time"
            value={form.start_time}
            onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
            error={fieldErrors.start_time?.[0]}
            disabled={isSaving}
          />
          <Input
            label="End Time (optional)"
            type="time"
            value={form.end_time}
            onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
            error={fieldErrors.end_time?.[0]}
            disabled={isSaving}
          />
        </div>

        <Input
          label="Location (optional)"
          placeholder="e.g., Engineering Hall Room 204"
          value={form.location}
          onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
          error={fieldErrors.location?.[0]}
          disabled={isSaving}
        />

        <Textarea
          label="Description (optional)"
          rows={3}
          placeholder="Agenda, eligibility, or team guidelines..."
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          error={fieldErrors.description?.[0]}
          disabled={isSaving}
        />

        <label className="flex items-center gap-2.5 text-sm font-medium text-[#0f3d46] cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
            disabled={isSaving}
            className="w-4 h-4 accent-[#0d4b56]"
          />
          Active on Public Student Calendar
        </label>

        <div className="pt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="turquoise" isLoading={isSaving}>
            {isSaving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Publish Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
