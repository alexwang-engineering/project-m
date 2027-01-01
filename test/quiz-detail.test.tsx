import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import QuizDetailView from '@/components/quizzes/QuizDetailView';
import type { QuizDetail } from '@/lib/content/quizzes';

const submitAttempt = vi.hoisted(() => vi.fn());
vi.mock('@/app/actions/quizzes', () => ({
  submitQuizAttemptAction: submitAttempt,
}));

describe('a submission that never reaches the server', () => {
  it('says so and lets the student try again', async () => {
    submitAttempt.mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    render(
      <QuizDetailView
        quiz={{
          id: 'quiz-1',
          title: 'One question',
          dueAt: null,
          canManage: false,
          myAttempt: null,
          attempts: [],
          attemptLimit: 1,
          gradebookPolicy: 'highest',
          attemptCount: 0,
          questions: [
            {
              id: 'one',
              prompt: 'Choose one',
              kind: 'multiple_choice',
              weight: 1,
              choices: [
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ],
            },
          ],
        }}
      />,
    );
    await user.click(screen.getByLabelText('A'));
    await user.click(screen.getByRole('button', { name: 'Submit answers' }));
    expect(
      await screen.findByText(/server could not be reached/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Submit answers' }),
    ).toBeEnabled();
  });
});

describe('quiz answer controls', () => {
  it('submits radio and checkbox answers in their server contract shapes', async () => {
    submitAttempt.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(
      <QuizDetailView
        quiz={{
          id: 'quiz-1',
          title: 'Mixed quiz',
          dueAt: null,
          canManage: false,
          myAttempt: null,
          attempts: [],
          attemptLimit: 2,
          gradebookPolicy: 'highest',
          attemptCount: 0,
          questions: [
            {
              id: 'one',
              prompt: 'Choose one',
              kind: 'multiple_choice',
              weight: 2,
              choices: [
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ],
            },
            {
              id: 'many',
              prompt: 'Choose many',
              kind: 'multiple_answer',
              weight: 3,
              choices: [
                { id: 'a', label: 'Alpha' },
                { id: 'b', label: 'Beta' },
                { id: 'c', label: 'Gamma' },
              ],
            },
          ],
        }}
      />,
    );

    const submit = screen.getByRole('button', { name: 'Submit answers' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'B' }));
    await user.click(screen.getByRole('checkbox', { name: 'Alpha' }));
    await user.click(screen.getByRole('checkbox', { name: 'Gamma' }));
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(submitAttempt).toHaveBeenCalledWith({
      quizId: 'quiz-1',
      answers: { one: 'b', many: ['a', 'c'] },
    });
    expect(await screen.findByText('Attempt submitted')).toBeInTheDocument();
  });
});

const oneQuestion = {
  id: 'quiz-1',
  title: 'One question',
  dueAt: null as string | null,
  canManage: false,
  myAttempt: null as QuizDetail['myAttempt'],
  attempts: [],
  attemptLimit: 2,
  gradebookPolicy: 'highest' as const,
  attemptCount: 0,
  questions: ['one', 'two'].map((id) => ({
    id,
    prompt: `Question ${id}`,
    kind: 'multiple_choice' as const,
    weight: 1,
    choices: [
      { id: 'a', label: `${id} A` },
      { id: 'b', label: `${id} B` },
    ],
  })),
};

describe('after an attempt', () => {
  it('shows the score and offers the next attempt', async () => {
    const user = userEvent.setup();
    render(
      <QuizDetailView
        quiz={{
          ...oneQuestion,
          attemptCount: 1,
          myAttempt: {
            id: 'a1',
            studentEmail: null,
            score: 1,
            maxScore: 2,
            submittedAt: '2026-12-01T12:00:00Z',
            attemptNumber: 1,
          },
        }}
      />,
    );
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText(/used 1 of 2 attempts/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByLabelText('one A')).not.toBeChecked();
  });
});

it('does not let a student fill in a quiz after its deadline', () => {
  render(
    <QuizDetailView quiz={{ ...oneQuestion, dueAt: '2026-01-05T12:00:00Z' }} />,
  );
  expect(screen.getByText('This quiz is closed')).toBeInTheDocument();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
});

it('says which questions are still to do, and asks before leaving', async () => {
  const user = userEvent.setup();
  render(<QuizDetailView quiz={oneQuestion} />);
  const leaves = () =>
    window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(leaves()).toBe(true);
  await user.click(screen.getByLabelText('two A'));
  expect(
    screen.getByText('1 of 2 answered. Still to do: 1.'),
  ).toBeInTheDocument();
  expect(leaves()).toBe(false);
});
