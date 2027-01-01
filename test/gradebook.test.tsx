import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import GradebookView from '@/components/gradebook/GradebookView';
import { getGradebook } from '@/lib/content/gradebook';
import { fakeClient } from './fake-client';

vi.mock('@/lib/content/pages-editor', () => ({
  listWritableTags: async () => [],
}));

it('counts resubmitted work once, with its newest mark, and averages percentages', async () => {
  const mark = (id: string, grade: number) => ({
    id,
    assignments: { id: 'essay', title: 'Essay' },
    assignment_grades: { grade, graded_at: '2026-12-01T12:00:00Z' },
  });
  const { client } = fakeClient({
    assignment_submissions: [mark('new', 80), mark('old', 20)],
    quiz_attempts: [
      {
        id: 'q',
        score: 2,
        max_score: 4,
        submitted_at: '2026-12-02T12:00:00Z',
        attempt_number: 1,
        quizzes: { id: 'quiz', title: 'Quiz', gradebook_policy: 'highest' },
      },
    ],
  });
  Object.assign(client, { rpc: async () => ({ data: [], error: null }) });
  const data = await getGradebook(client);
  expect(data.studentRows.map((row) => row.scoreLabel)).toEqual([
    '2/4',
    '80/100',
  ]);
  render(<GradebookView data={data} />);
  expect(screen.getByText(/65/)).toBeInTheDocument();
  expect(screen.getByText('2/4 · 50%')).toBeInTheDocument();
});
