import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { QuizEditor } from '@/components/quizzes/QuizEditor';

const { createQuizAction, push } = vi.hoisted(() => ({
  createQuizAction: vi.fn(),
  push: vi.fn(),
}));
vi.mock('@/app/actions/quizzes', () => ({ createQuizAction }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/quizzes/new',
}));

const tag = { id: 't1', name: 'Y9MA1', displayName: 'Year 9 Maths' };

describe('quiz editor', () => {
  beforeEach(() => {
    createQuizAction.mockReset();
    createQuizAction.mockResolvedValue({ ok: true, quiz: { id: 'q1' } });
  });

  it('never gives two choices the same id', async () => {
    const user = userEvent.setup();
    render(<QuizEditor writableTags={[tag]} bankItems={[]} />);
    await user.type(screen.getByLabelText('Quiz title'), 'Primes');
    const audience = screen.getByRole('button', { name: 'Y9MA1' });
    expect(audience).toHaveAttribute('aria-pressed', 'false');
    await user.click(audience);
    expect(audience).toHaveAttribute('aria-pressed', 'true');
    await user.type(screen.getByLabelText('Question 1 prompt'), 'Which?');
    await user.click(screen.getByRole('button', { name: '+ Add choice' }));
    await user.click(
      screen.getAllByRole('button', { name: 'Remove choice' })[1]!,
    );
    await user.click(screen.getByRole('button', { name: '+ Add choice' }));
    for (const index of [1, 2, 3])
      await user.type(
        screen.getByLabelText(`Question 1, choice ${index} text`),
        `Choice ${index}`,
      );
    await user.click(screen.getByRole('button', { name: 'Create quiz' }));
    const ids = createQuizAction.mock.calls[0]![0].questions[0].choices.map(
      (choice: { id: string }) => choice.id,
    );
    expect(ids).toEqual(['a', 'c', 'b']);
  });
});

it('says what is still missing, such as a correct answer that was removed', async () => {
  const user = userEvent.setup();
  render(<QuizEditor writableTags={[tag]} bankItems={[]} />);
  expect(screen.getByText('Give the quiz a title.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '+ Add choice' }));
  await user.click(
    screen.getAllByRole('button', { name: 'Remove choice' })[0]!,
  );
  expect(
    screen.getByText('Question 1: mark the correct answer.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create quiz' })).toBeDisabled();
});
