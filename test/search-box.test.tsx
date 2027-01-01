import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchBox } from '@/components/search/SearchBox';

const searchAction = vi.hoisted(() => vi.fn());
vi.mock('@/app/actions/search', () => ({ searchAction }));

const quiz = {
  id: 'q1',
  kind: 'quiz',
  title: 'Atoms quiz',
  snippet: 'Protons and neutrons',
  href: '/quizzes/q1',
};

describe('search box', () => {
  beforeEach(() => {
    searchAction.mockReset();
  });

  it('says so when a search fails, and works again for the next one', async () => {
    const user = userEvent.setup();
    searchAction.mockRejectedValueOnce(new Error('offline'));
    render(<SearchBox />);
    await user.type(screen.getByRole('searchbox'), 'atoms');
    expect(
      (await screen.findAllByText(/not available right now/)).length,
    ).toBeGreaterThan(0);
    searchAction.mockResolvedValueOnce({ ok: true, results: [quiz] });
    await user.type(screen.getByRole('searchbox'), ' q');
    expect(
      await screen.findByRole('link', { name: /Atoms quiz/ }),
    ).toHaveAttribute('href', '/quizzes/q1');
    expect(screen.getByRole('status')).toHaveTextContent('1 result');
    expect(screen.getByText('Protons and neutrons')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('link')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('does not show old results under new words', async () => {
    const user = userEvent.setup();
    searchAction.mockResolvedValueOnce({ ok: true, results: [quiz] });
    searchAction.mockReturnValueOnce(new Promise(() => {}));
    render(<SearchBox />);
    await user.type(screen.getByRole('searchbox'), 'atoms');
    await screen.findByRole('link', { name: /Atoms quiz/ });
    await user.type(screen.getByRole('searchbox'), 'x');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('No results.')).not.toBeInTheDocument();
  });
});
