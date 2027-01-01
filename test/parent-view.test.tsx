import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ParentView } from '@/components/parent/ParentView';

it('dates announcements, says what a deadline is for, and can sign out', () => {
  const child = (id: string) => ({
    pupil: { id, email: `${id}@school.test` },
    calendar: [
      {
        id: 'c',
        kind: 'quiz',
        title: `Quiz for ${id}`,
        occursAt: '2090-01-06T12:00:00Z',
        endsAt: null,
        isBroadcast: false,
      },
    ],
    announcements: [
      {
        id: 'a',
        title: 'Trip',
        body: 'Form at https://example.com/form.',
        isBroadcast: false,
        createdAt: '2020-06-01T11:00:00Z',
      },
    ],
    grades: [],
  });
  render(<ParentView pupilData={[child('ann'), child('ben')]} />);
  expect(screen.getByText('Mon 1 Jun 2020, 12:00')).toBeInTheDocument();
  expect(screen.getByText('Quiz due')).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'https://example.com/form' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  const ben = screen.getByRole('button', { name: 'ben@school.test' });
  fireEvent.click(ben);
  expect(ben).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Quiz for ben')).toBeInTheDocument();
});
