import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { QuestionBankView } from '@/components/question-bank/QuestionBankView';

const { archiveBankItemAction } = vi.hoisted(() => ({
  archiveBankItemAction: vi.fn(),
}));
vi.mock('@/app/actions/question-bank', () => ({
  archiveBankItemAction,
  createBankItemAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/question-bank',
}));

it('searches questions and answers, and asks before archiving', () => {
  const item = (id: string, prompt: string, answer: string) => ({
    id,
    prompt,
    choices: [{ id: 'a', label: answer }],
    correctChoiceId: 'a',
    tags: [],
    createdAt: '2026-12-01T12:00:00Z',
  });
  render(
    <QuestionBankView
      writableTags={[]}
      items={[
        item('1', 'Capital of France?', 'Paris'),
        item('2', '2 + 2', '4'),
      ]}
    />,
  );
  fireEvent.change(screen.getByLabelText('Search questions'), {
    target: { value: 'paris' },
  });
  expect(screen.getByText('1 of 2 questions')).toBeInTheDocument();
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(
    screen.getByRole('button', { name: 'Archive question Capital of France?' }),
  );
  expect(archiveBankItemAction).not.toHaveBeenCalled();
});
