import type { QuizAttemptSummary } from '@/lib/content/quizzes';

export interface PupilResult {
  readonly pupil: string;
  /** The attempt the gradebook counts. */
  readonly counted: QuizAttemptSummary;
  readonly attempts: readonly QuizAttemptSummary[];
}

const percent = (attempt: QuizAttemptSummary) =>
  attempt.maxScore > 0 ? (attempt.score / attempt.maxScore) * 100 : 0;

/** One line per pupil with the attempt that counts, and the class average of those. */
export function summariseAttempts(
  attempts: readonly QuizAttemptSummary[],
  policy: 'highest' | 'latest',
): { readonly pupils: readonly PupilResult[]; readonly average: number } {
  const byPupil = new Map<string, QuizAttemptSummary[]>();
  for (const attempt of attempts) {
    const pupil = attempt.studentEmail ?? 'Unknown student';
    byPupil.set(pupil, [...(byPupil.get(pupil) ?? []), attempt]);
  }
  const pupils = [...byPupil]
    .map(([pupil, own]) => {
      const inOrder = own.toSorted((a, b) => a.attemptNumber - b.attemptNumber);
      const counted = inOrder.reduce((best, next) =>
        policy === 'latest' || percent(next) >= percent(best) ? next : best,
      );
      return { pupil, counted, attempts: inOrder };
    })
    .toSorted((a, b) => a.pupil.localeCompare(b.pupil));
  const total = pupils.reduce((sum, { counted }) => sum + percent(counted), 0);
  return {
    pupils,
    average: pupils.length ? Math.round(total / pupils.length) : 0,
  };
}
