import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { RosterSyncPanel } from '@/components/admin/RosterSyncPanel';

const syncRosterAction = vi.hoisted(() => vi.fn());
vi.mock('@/app/actions/roster-sync', () => ({ syncRosterAction }));

it('does not let a file with unreadable lines be applied', async () => {
  syncRosterAction.mockResolvedValue({
    ok: true,
    report: {
      runId: 'r',
      dryRun: true,
      rowsProcessed: 1,
      peopleValidated: 1,
      errors: [],
      roleGrants: [],
      membershipGrants: [],
      membershipClosures: [],
      accountsToDisable: [],
      intentsQueued: [],
    },
  });
  const user = userEvent.setup();
  const { container } = render(<RosterSyncPanel />);
  const choose = async (csv: string) => {
    const file = new File([csv], 'roster.csv', { type: 'text/csv' });
    file.text = async () => csv;
    await user.upload(container.querySelector('input')!, file);
    await user.click(await screen.findByRole('button', { name: /Preview/ }));
    return screen.findByRole('button', { name: 'Apply' });
  };
  const good = 'email,systemRole,tags\na@school.test,student,Y9MA1';
  expect(await choose(`${good}\nb@school.test,pupil,Y9MA1`)).toBeDisabled();
  expect(screen.getByText(/would disable/)).toBeInTheDocument();
  expect(await choose(good)).toBeEnabled();
});
