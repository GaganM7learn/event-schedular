import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchPublicEventsForDate } from '../../services/eventsService';
import type { PublicEvent } from '../../types/event';
import type { RegistrationConfirmation } from '../../types/registration';
import { extractErrorMessage } from '../../utils/errorUtils';
import { formatReadableDate } from '../../utils/formatters';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { EventSelectorStep } from './EventSelectorStep';
import { RegistrationFormStep } from './RegistrationFormStep';
import { RegistrationSuccessView } from './RegistrationSuccessView';

export interface RegistrationModalProps {
  isOpen: boolean;
  dateKey: string | null;
  eventsOnDate: PublicEvent[];
  initialEventId?: string | null;
  onClose: () => void;
  onRegistrationComplete: () => void;
}

type Step = 'select-event' | 'fill-form' | 'confirmed';

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  dateKey,
  eventsOnDate: initialEventsOnDate,
  initialEventId = null,
  onClose,
  onRegistrationComplete,
}) => {
  const [dateEvents, setDateEvents] = useState<PublicEvent[]>(initialEventsOnDate);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [step, setStep] = useState<Step>('select-event');
  const [confirmation, setConfirmation] = useState<RegistrationConfirmation | null>(null);

  const loadDateEvents = useCallback(async (targetDate: string, preferredEventId: string | null) => {
    setIsLoadingEvents(true);
    setLoadError(null);
    try {
      const fresh = await fetchPublicEventsForDate(targetDate);
      setDateEvents(fresh);
      if (preferredEventId && fresh.some((e) => e.id === preferredEventId)) {
        setSelectedEventId(preferredEventId);
      } else {
        setSelectedEventId(fresh[0]?.id ?? '');
      }
    } catch (err) {
      setDateEvents([]);
      setLoadError(extractErrorMessage(err, 'Unable to load events for this date.'));
    } finally {
      setIsLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !dateKey) return;
    setConfirmation(null);

    if (initialEventId) {
      setDateEvents(initialEventsOnDate);
      setSelectedEventId(initialEventId);
      setStep('fill-form');
    } else {
      setStep('select-event');
    }

    void loadDateEvents(dateKey, initialEventId);
  }, [isOpen, dateKey, initialEventId, initialEventsOnDate, loadDateEvents]);

  if (!isOpen || !dateKey) return null;

  const selectedEvent = dateEvents.find((evt) => evt.id === selectedEventId) ?? dateEvents[0] ?? null;

  const modalTitle =
    step === 'confirmed'
      ? 'Registration Complete'
      : step === 'fill-form' && selectedEvent
        ? 'Student Event Registration'
        : `Register — ${formatReadableDate(dateKey)}`;

  const modalSubtitle =
    step === 'select-event' && !isLoadingEvents && !loadError && dateEvents.length > 0
      ? `${dateEvents.length} active event${dateEvents.length === 1 ? '' : 's'} on this date`
      : undefined;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      maxWidthClass="max-w-lg"
    >
      {step === 'confirmed' && confirmation ? (
        <RegistrationSuccessView confirmation={confirmation} onDone={onClose} />
      ) : isLoadingEvents && step === 'select-event' ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading events for selected date">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : loadError && step === 'select-event' ? (
        <div className="space-y-4">
          <Alert variant="error" title="Could not load events">
            {loadError}
          </Alert>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="turquoise"
              onClick={() => void loadDateEvents(dateKey, initialEventId)}
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </div>
      ) : step === 'fill-form' && selectedEvent ? (
        <RegistrationFormStep
          eventsOnDate={dateEvents}
          selectedEventId={selectedEvent.id}
          onSelectEventId={setSelectedEventId}
          canGoBack={dateEvents.length > 0 && !initialEventId}
          onBack={() => setStep('select-event')}
          onCancel={onClose}
          onSuccess={(result) => {
            setConfirmation(result);
            setStep('confirmed');
            onRegistrationComplete();
          }}
        />
      ) : (
        <EventSelectorStep
          dateKey={dateKey}
          events={dateEvents}
          selectedEventId={selectedEventId}
          onSelectEventId={setSelectedEventId}
          onContinue={() => setStep('fill-form')}
          onClose={onClose}
        />
      )}
    </Modal>
  );
};
