import { expect, it } from 'vitest';

import { summariseAttempts } from '@/lib/quiz-results';

const attempt = (
  studentEmail: string,
  attemptNumber: number,
  score: number,
) => ({
  id: `${studentEmail}${attemptNumber}`,
  studentEmail,
  attemptNumber,
  score,
  maxScore: 4,
  submittedAt: '2027-01-01T12:00:00Z',
});

it('counts one attempt per pupil, by the quiz policy', () => {
  const attempts = [
    attempt('b@school.test', 2, 1),
    attempt('b@school.test', 1, 3),
    attempt('a@school.test', 1, 4),
  ];
  const highest = summariseAttempts(attempts, 'highest');
  expect(highest.pupils.map((p) => [p.pupil, p.counted.score])).toEqual([
    ['a@school.test', 4],
    ['b@school.test', 3],
  ]);
  expect(highest.average).toBe(88);
  expect(summariseAttempts(attempts, 'latest').average).toBe(63);
});
