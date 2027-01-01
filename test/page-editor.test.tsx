import { render, screen, waitFor } from '@testing-library/react';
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
  attachFileToPageAction: vi.fn(),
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

describe('creating a page', () => {
  it('keeps an unfinished block when the new page opens', async () => {
    mocks.createPageAction.mockResolvedValue({
      ok: true,
      page: { id: 'p9', version: 1 },
    });
    const user = userEvent.setup();
    const { unmount } = render(
      <PageEditor
        writableTags={tags}
        initial={{
          ...existing,
          id: null,
          version: null,
          title: '',
          slug: '',
          blocks: [],
        }}
      />,
    );
    await user.type(screen.getByLabelText('Page title'), 'Decimals');
    await user.click(screen.getByRole('button', { name: 'Add block' }));
    await user.click(screen.getByRole('button', { name: 'YouTube video' }));
    await user.type(screen.getByLabelText('Video title'), 'Intro');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(mocks.replace).toHaveBeenCalledWith('/pages/p9/edit');
    unmount();

    const created = { ...existing, id: 'p9', version: 1, blocks: [] };
    const next = render(<PageEditor writableTags={tags} initial={created} />);
    expect(screen.getByLabelText('Video title')).toHaveValue('Intro');
    expect(screen.getByRole('alert')).toHaveTextContent('needs a video link');
    next.unmount();

    // Opening the page again later starts from the server's copy.
    render(<PageEditor writableTags={tags} initial={created} />);
    expect(screen.queryByLabelText('Video title')).not.toBeInTheDocument();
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

it('keeps what is typed while a picture uploads, even if the block moves', async () => {
  let finish: (value: unknown) => void = () => {};
  mocks.beginFileUploadAction.mockReturnValue(
    new Promise((resolve) => (finish = resolve)),
  );
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x' }));
  const user = userEvent.setup();
  render(
    <PageEditor
      writableTags={tags}
      initial={{
        ...existing,
        blocks: [
          ...existing.blocks,
          {
            id: 'b2',
            type: 'image',
            fileId: '',
            alt: '',
            captionHtml: '',
            previewUrl: '',
            uploading: false,
          },
        ],
      }}
    />,
  );
  await user.upload(
    screen.getByLabelText('Choose image'),
    new File(['x'], 'cell.png', { type: 'image/png' }),
  );
  await user.type(screen.getByLabelText('Image alt text'), 'A plant cell');
  await user.click(screen.getAllByRole('button', { name: 'Move up' })[1]!);
  await waitFor(() => expect(mocks.beginFileUploadAction).toHaveBeenCalled());
  finish({ ok: false, message: 'Too big.' });
  expect(await screen.findByText('Too big.')).toBeInTheDocument();
  expect(screen.getByLabelText('Image alt text')).toHaveValue('A plant cell');
  expect(screen.getAllByRole('button', { name: 'Remove block' })).toHaveLength(
    2,
  );
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(mocks.updatePageAction.mock.calls[0]![0].content.blocks).toHaveLength(
    1,
  );
});

it('shows what is unsaved, and saves with the keyboard', async () => {
  const user = userEvent.setup();
  render(<PageEditor writableTags={tags} initial={existing} />);
  expect(screen.getByText('Saved')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Page title'), ' 2');
  expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  await user.keyboard('{Control>}s{/Control}');
  expect(await screen.findByText('Saved')).toBeInTheDocument();
  expect(mocks.updatePageAction.mock.calls[0]![0].title).toBe('Fractions 2');
});

it('saves pending changes before publishing, and does not publish half a page', async () => {
  mocks.setPageLifecycleAction.mockResolvedValue({
    ok: true,
    page: { id: 'p1', version: 5 },
  });
  const user = userEvent.setup();
  render(<PageEditor writableTags={tags} initial={existing} />);
  await user.click(screen.getByRole('button', { name: 'Add block' }));
  await user.click(screen.getByRole('button', { name: 'YouTube video' }));
  await user.type(screen.getByLabelText('Video title'), 'Intro');
  await user.click(screen.getByRole('button', { name: 'Save and publish' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('not finished');
  expect(mocks.setPageLifecycleAction).not.toHaveBeenCalled();
  await user.click(screen.getAllByRole('button', { name: 'Remove block' })[1]!);
  await user.type(screen.getByLabelText('Page title'), '!');
  await user.click(screen.getByRole('button', { name: 'Save and publish' }));
  await waitFor(() =>
    expect(mocks.setPageLifecycleAction).toHaveBeenCalledWith(
      expect.objectContaining({ expectedVersion: 4, nextState: 'published' }),
    ),
  );
});

it('puts a removed block back where it was', async () => {
  const user = userEvent.setup();
  render(
    <PageEditor
      writableTags={tags}
      initial={{
        ...existing,
        blocks: [
          { id: 'c1', type: 'code', code: 'first', language: '' },
          { id: 'c2', type: 'code', code: 'second', language: '' },
        ],
      }}
    />,
  );
  const code = () =>
    screen.getAllByLabelText<HTMLTextAreaElement>('Code').map((f) => f.value);
  await user.click(screen.getAllByRole('button', { name: 'Remove block' })[0]!);
  expect(code()).toEqual(['second']);
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(code()).toEqual(['first', 'second']);
});

it('closes the block menu with Escape, and shows a save error in full', async () => {
  mocks.updatePageAction.mockResolvedValue({
    ok: false,
    code: 'conflict',
    message: 'conflict',
  });
  const user = userEvent.setup();
  render(<PageEditor writableTags={tags} initial={existing} />);
  const menu = screen.getByRole('button', { name: 'Add block' });
  await user.click(menu);
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  await user.keyboard('{Escape}');
  expect(menu).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your version is kept in this browser.',
  );
});

it('shows the restored text in the fields, not the old text', async () => {
  const stored = new Map([
    [
      'project-m:page-recovery:p1:3',
      JSON.stringify({
        pageId: 'p1',
        baseVersion: 3,
        savedAt: '2026-12-30T12:00:00Z',
        title: 'Fractions',
        slug: 'fractions',
        tagIds: ['t1'],
        blocks: [{ id: 'b1', type: 'paragraph', html: 'Halves and thirds' }],
      }),
    ],
  ]);
  vi.stubGlobal('localStorage', {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  const user = userEvent.setup();
  render(<PageEditor writableTags={tags} initial={existing} />);
  await user.click(
    await screen.findByRole('button', { name: 'Restore draft' }),
  );
  expect(screen.getByText('Halves and thirds')).toBeInTheDocument();
  vi.unstubAllGlobals();
});

it('turns what is typed as an address into one the server accepts', async () => {
  const user = userEvent.setup();
  render(<PageEditor writableTags={tags} initial={existing} />);
  const slug = screen.getByLabelText('Page URL slug');
  await user.clear(slug);
  await user.type(slug, 'Équations & Maths 1');
  await user.tab();
  expect(slug).toHaveValue('equations-maths-1');
});
