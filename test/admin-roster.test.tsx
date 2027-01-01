import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { AdminRoster } from '@/components/admin/AdminRoster';

const { revokeGuardianLinkAction } = vi.hoisted(() => ({
  revokeGuardianLinkAction: vi.fn(),
}));
vi.mock('@/app/actions/admin', () => ({}));
vi.mock('@/app/actions/guardians', () => ({ revokeGuardianLinkAction }));

const user = (email: string, role: 'student' | 'institution_admin') => ({
  id: email,
  email,
  state: 'active' as const,
  systemRoles: [role],
  tagMemberships: [],
});

it('finds people, uses readable roles, and asks before cutting off a parent', () => {
  render(
    <AdminRoster
      users={[
        user('ann@school.test', 'student'),
        user('head@school.test', 'institution_admin'),
      ]}
      tags={[]}
      guardianLinks={[
        {
          id: 'g',
          pupilId: 'ann@school.test',
          pupilEmail: 'ann@school.test',
          guardianEmail: 'mum@example.com',
          reason: 'Parent',
          createdAt: '2026-12-01T12:00:00Z',
          activatedAt: null,
          revokedAt: null,
        },
      ]}
    />,
  );
  expect(screen.queryByText('institution_admin')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search the roster'), {
    target: { value: 'ann' },
  });
  expect(screen.getByText('1 of 2 accounts')).toBeInTheDocument();
  const row = screen.getByRole('button', { name: /ann@school.test/ });
  fireEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'true');
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
  expect(revokeGuardianLinkAction).not.toHaveBeenCalled();
});
