import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PageEditor,
  type PageEditorProps,
} from '@/components/pages/PageEditor';

const mocks = vi.hoisted(() => ({
  createPageAction: vi.fn(),
  updatePageAction: vi.fn(),
  duplicatePageAction: vi.fn(),
  setPageLifecycleAction: vi.fn(),
  beginFileUploadAction: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('@/app/actions/pages', () => mocks);
vi.mock('@/app/actions/files', () => mocks);
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
  usePathname: () => '/pages/new',
}));

const tags = [{ id: 't1', name: 'Y9MA1', displayName: 'Year 9 Maths' }];
const existing: PageEditorProps['initial'] = {
  id: 'p1',
  parentId: null,
  title: 'Fractions',
  slug: 'fractions',
  version: 3,
  lifecycle: 'draft',
  tagIds: ['t1'],
  blocks: [{ id: 'b1', type: 'paragraph', html: 'Halves' }],
};

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  mocks.updatePageAction.mockResolvedValue({
    ok: true,
    page: { id: 'p1', version: 4 },
  });
});

describe('page editor', () => {
  it('says which blocks a save left out, and why', async () => {
    const user = userEvent.setup();
    render(<PageEditor writableTags={tags} initial={existing} />);
    await user.click(screen.getByRole('button', { name: 'Add block' }));
    await user.click(screen.getByRole('button', { name: 'YouTube video' }));
    await user.type(
      screen.getByLabelText('YouTube video ID or URL'),
      'dQw4w9WgXcQ',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'YouTube video (block 2): it needs a title',
    );
    await user.type(screen.getByLabelText('Video title'), 'Intro');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      mocks.updatePageAction.mock.calls[1]![0].content.blocks,
    ).toHaveLength(2);
  });
});
