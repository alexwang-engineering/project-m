import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import ParentLoginPage from '@/app/parent/login/page';

const { signInWithOtp } = vi.hoisted(() => ({ signInWithOtp: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signInWithOtp } }),
}));

it('sends with Enter, recovers from a lost connection, and can send again', async () => {
  const user = userEvent.setup();
  signInWithOtp.mockRejectedValueOnce(new Error('offline'));
  signInWithOtp.mockResolvedValueOnce({ error: null });
  render(<ParentLoginPage />);
  const field = screen.getByLabelText('Your email address');
  await user.type(field, 'mum@example.com{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Check your connection',
  );
  await user.type(field, '{Enter}');
  expect(await screen.findByRole('status')).toHaveTextContent(
    'mum@example.com',
  );
  await user.click(screen.getByRole('button', { name: /Nothing arrived/ }));
  expect(screen.getByLabelText('Your email address')).toHaveValue(
    'mum@example.com',
  );
});
