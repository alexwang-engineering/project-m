import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ResourcesView } from '@/components/resources/ResourcesView';

// An account role, not an ARIA one, which is what the linter takes a literal for.
const STUDENT = 'student' as const;
const resource = (id: string, type: 'page' | 'quiz') => ({
  id,
  type,
  title: id,
  href: `/${id}`,
  manageHref: null,
  lifecycle: 'published' as const,
  updatedAt: '2026-12-01T12:00:00Z',
  tags: [],
  subject: 'Maths',
  year: 'Year 9',
});

it('filters by type, counts, and can clear a search that finds nothing', () => {
  render(
    <ResourcesView
      role={STUDENT}
      resources={[resource('Algebra', 'page'), resource('Test', 'quiz')]}
    />,
  );
  fireEvent.change(screen.getByLabelText('Filter by type'), {
    target: { value: 'quiz' },
  });
  expect(screen.getByText('1 of 2 resources')).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText('Search resources'), {
    target: { value: 'nothing' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Show everything' }));
  expect(screen.getByText('2 resources')).toBeInTheDocument();
});

it('does not blame the search when there is nothing to find', () => {
  render(<ResourcesView role={STUDENT} resources={[]} />);
  expect(screen.getByText('No resources yet')).toBeInTheDocument();
});
