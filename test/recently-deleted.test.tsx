import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { RecentlyDeletedView } from '@/components/resources/RecentlyDeletedView';

vi.mock('@/app/actions/recently-deleted', () => ({
  restoreDeletedItemAction: async () => ({ ok: true }),
}));

it('says what was restored and links to it', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(
    <RecentlyDeletedView
      items={[
        {
          id: 'p1',
          kind: 'page',
          title: 'Algebra',
          deletedAt: '2026-12-20T12:00:00Z',
          restoreUntil: '2027-01-19T12:00:00Z',
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
  expect(await screen.findByRole('link', { name: 'Open it' })).toHaveAttribute(
    'href',
    '/pages/p1/edit',
  );
});
