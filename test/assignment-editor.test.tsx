import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { AssignmentEditor } from '@/components/assignments/AssignmentEditor';

vi.mock('@/app/actions/assignments', () => ({
  createAssignmentAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/assignments/new',
}));

it('refuses a due date that pupils could never meet', () => {
  render(
    <AssignmentEditor
      writableTags={[{ id: 't1', name: 'Y9MA1', displayName: 'Maths' }]}
      instructionPages={[]}
      assignableStudents={[]}
    />,
  );
  fireEvent.change(screen.getByLabelText('Assignment title'), {
    target: { value: 'Essay' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Y9MA1' }));
  expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
  const due = screen.getByLabelText('Due (optional)');
  fireEvent.change(due, { target: { value: '2020-01-01T09:00' } });
  expect(screen.getByText('The due date is in the past.')).toBeInTheDocument();
  fireEvent.change(due, { target: { value: '2090-01-01T09:00' } });
  fireEvent.change(screen.getByLabelText('Available (optional)'), {
    target: { value: '2090-02-01T09:00' },
  });
  expect(screen.getByText(/must be after the date/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
});
