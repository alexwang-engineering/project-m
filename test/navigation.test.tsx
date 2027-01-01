import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { PrimaryNavigation } from '@/components/ui/PrimaryNavigation';

vi.mock('next/navigation', () => ({ usePathname: () => '/quizzes/q1' }));

it('marks the section you are in, and closes the phone menu on a tap elsewhere', async () => {
  const user = userEvent.setup();
  const { container } = render(<PrimaryNavigation />);
  const main = within(screen.getByRole('navigation', { name: 'Primary' }));
  expect(main.getByRole('link', { name: 'Quizzes' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(main.getByRole('link', { name: 'Resources' })).not.toHaveAttribute(
    'aria-current',
  );
  const menu = container.querySelector('details')!;
  await user.click(screen.getByText('Menu'));
  expect(menu).toHaveAttribute('open');
  await user.click(document.body);
  expect(menu).not.toHaveAttribute('open');
});
