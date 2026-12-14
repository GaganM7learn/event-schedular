import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicEvent } from '../../types/event';
import { AppApiError } from '../../utils/errorUtils';
import { RegistrationModal } from './RegistrationModal';

const mockFetchPublicEventsForDate = vi.fn();
vi.mock('../../services/eventsService', () => ({
  fetchPublicEventsForDate: (...args: unknown[]) => mockFetchPublicEventsForDate(...args),
}));

const mockSubmitStudentRegistration = vi.fn();
vi.mock('../../services/registrationsService', () => ({
  submitStudentRegistration: (...args: unknown[]) => mockSubmitStudentRegistration(...args),
}));

const sampleEvent: PublicEvent = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  title: 'AI Systems Hackathon',
  description: 'Build an AI prototype.',
  event_date: '2026-12-20',
  start_time: '09:00:00',
  end_time: '17:00:00',
  location: 'Innovation Lab',
  is_active: true,
  registration_count: 4,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

describe('RegistrationModal end-to-end public student workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchPublicEventsForDate.mockResolvedValue([sampleEvent]);
  });

  it('supports individual participation with Member 5 set to None and renders print-ready confirmation', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    mockSubmitStudentRegistration.mockResolvedValueOnce({
      registration_id: 'reg-12345678-abcd',
      event_id: sampleEvent.id,
      event_title: sampleEvent.title,
      event_date: sampleEvent.event_date,
      start_time: sampleEvent.start_time,
      location: sampleEvent.location,
      student_name: 'Jordan Patel',
      college_name: 'Metro Engineering College',
      academic_year: 2,
      member_1: 'Jordan Patel',
      member_2: null,
      member_3: null,
      member_4: null,
      member_5: null,
      created_at: '2026-12-14T11:30:00Z',
    });

    render(
      <RegistrationModal
        isOpen
        dateKey="2026-12-20"
        eventsOnDate={[sampleEvent]}
        onClose={vi.fn()}
        onRegistrationComplete={onComplete}
      />,
    );

    await waitFor(() => {
      expect(mockFetchPublicEventsForDate).toHaveBeenCalledWith('2026-12-20');
    });

    await user.click(screen.getByRole('button', { name: 'Continue to Registration Form' }));

    await user.type(screen.getByLabelText(/Student Name/i), 'Jordan Patel');
    await user.type(screen.getByLabelText(/College Name/i), 'Metro Engineering College');
    await user.selectOptions(screen.getByLabelText(/^Academic Year/i), '2');
    await user.type(screen.getByLabelText(/^Member 1/i), 'Jordan Patel');

    // Explicitly choose None for Member 5
    const member5None = screen.getByRole('checkbox', { name: /None \(No 5th member\)/i });
    await user.click(member5None);
    expect(screen.getByLabelText(/Member 5/i)).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Confirm Registration' }));

    await waitFor(() => {
      expect(screen.getByText('Registration Confirmed')).toBeInTheDocument();
    });

    expect(mockSubmitStudentRegistration).toHaveBeenCalledWith(
      expect.objectContaining({
        event_id: sampleEvent.id,
        expected_event_date: '2026-12-20',
        student_name: 'Jordan Patel',
        college_name: 'Metro Engineering College',
        academic_year: 2,
        member_1: 'Jordan Patel',
        member_2: null,
        member_5: null,
        website: '',
      }),
    );

    expect(screen.getByText(/Individual Participation/i)).toBeInTheDocument();
    expect(screen.getByText(/REG-1234/i)).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Print Confirmation' }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it('prevents double submission while processing and supports safe idempotent retry after failure', async () => {
    const user = userEvent.setup();

    let rejectFirst!: (err: Error) => void;
    mockSubmitStudentRegistration
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValueOnce({
        registration_id: 'reg-retry-9999',
        event_id: sampleEvent.id,
        event_title: sampleEvent.title,
        event_date: sampleEvent.event_date,
        start_time: sampleEvent.start_time,
        location: sampleEvent.location,
        student_name: 'Maya Lin',
        college_name: 'State Tech',
        academic_year: 4,
        member_1: 'Maya Lin',
        member_2: 'Arjun Rao',
        member_3: 'Sam Kim',
        member_4: null,
        member_5: null,
        created_at: '2026-12-14T11:35:00Z',
      });

    render(
      <RegistrationModal
        isOpen
        dateKey="2026-12-20"
        eventsOnDate={[sampleEvent]}
        initialEventId={sampleEvent.id}
        onClose={vi.fn()}
        onRegistrationComplete={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Student Name/i), 'Maya Lin');
    await user.type(screen.getByLabelText(/College Name/i), 'State Tech');
    await user.selectOptions(screen.getByLabelText(/^Academic Year/i), '4');
    await user.type(screen.getByLabelText(/^Member 1/i), 'Maya Lin');
    await user.type(screen.getByLabelText(/Member 2/i), 'Arjun Rao');
    await user.type(screen.getByLabelText(/Member 3/i), 'Sam Kim');

    const submitBtn = screen.getByRole('button', { name: 'Confirm Registration' });
    await user.click(submitBtn);

    // Button enters disabled loading state while in flight
    const loadingBtn = screen.getByRole('button', { name: /Submitting/i });
    expect(loadingBtn).toBeDisabled();
    expect(mockSubmitStudentRegistration).toHaveBeenCalledTimes(1);

    // Simulate transient network failure
    rejectFirst(new AppApiError('Temporary network interruption', { code: 'NETWORK_ERROR', status: 0 }));

    await waitFor(() => {
      expect(screen.getByText('Registration could not be completed')).toBeInTheDocument();
    });
    expect(screen.queryByText('Registration Confirmed')).not.toBeInTheDocument();

    // Retry uses the exact same idempotency_key
    await user.click(screen.getByRole('button', { name: 'Retry Safely' }));
    await waitFor(() => {
      expect(screen.getByText('Registration Confirmed')).toBeInTheDocument();
    });

    const firstKey = mockSubmitStudentRegistration.mock.calls[0][0].idempotency_key;
    const secondKey = mockSubmitStudentRegistration.mock.calls[1][0].idempotency_key;
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
    expect(screen.getByText(/3 Members/i)).toBeInTheDocument();
  });
});
