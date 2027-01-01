import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { CalendarView } from '@/components/calendar/CalendarView';
import { formatDay } from '@/lib/relative-time';

const { cancelCalendarEventAction } = vi.hoisted(() => ({
  cancelCalendarEventAction: vi.fn(),
}));
vi.mock('@/app/actions/calendar', () => ({
  cancelCalendarEventAction,
  createCalendarEventAction: vi.fn(),
}));

const item = {
  id: 'e1',
  kind: 'event' as 'event' | 'quiz',
  title: 'Concert',
  at: new Date(Date.now() + 60_000).toISOString(),
  endsAt: null,
  isBroadcast: true,
  tags: [],
  createdBy: 'me',
};

function show(items: readonly (typeof item)[]) {
  render(
    <CalendarView
      items={items}
      writableTags={[{ id: 't', name: 'Y9MA1' }]}
      currentUserId="me"
      isAdmin
    />,
  );
}

it('names the school day, across midnight in London and into a new year', () => {
  const now = new Date('2026-12-30T12:00:00Z');
  expect(formatDay('2026-12-30T23:30:00Z', now)).toBe('Today');
  expect(formatDay('2026-12-31T09:00:00Z', now)).toBe('Tomorrow');
  expect(formatDay('2027-01-08T09:00:00Z', now)).toBe('Friday 8 January 2027');
});

it('groups by day and links a quiz to the quiz itself', () => {
  show([item, { ...item, id: 'q1', kind: 'quiz', title: 'Algebra' }]);
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Algebra' })).toHaveAttribute(
    'href',
    '/quizzes/q1',
  );
});

it('asks before cancelling an event for everyone', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  show([{ ...item, description: 'Bring your violin' } as typeof item]);
  expect(screen.getByText('Bring your violin')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel event Concert' }));
  expect(confirm).toHaveBeenCalled();
  expect(cancelCalendarEventAction).not.toHaveBeenCalled();
});

it('refuses an event that ends before it starts', () => {
  show([]);
  fireEvent.change(screen.getByLabelText('Starts at'), {
    target: { value: '2090-01-02T10:00' },
  });
  fireEvent.change(screen.getByLabelText('Ends at'), {
    target: { value: '2090-01-02T09:00' },
  });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'The end must be after the start.',
  );
});
