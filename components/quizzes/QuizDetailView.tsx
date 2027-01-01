'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';

import { EmptyState } from '@/components/ui/EmptyState';
import { SkipToContentLink } from '@/components/ui/SkipToContentLink';
import { SubPageHeader } from '@/components/ui/SubPageHeader';
import { formatDeadline, formatMoment, isPast } from '@/lib/relative-time';
import { submitQuizAttemptAction } from '@/app/actions/quizzes';
import type { QuizDetail } from '@/lib/content/quizzes';
import { attempt } from '@/lib/attempt';
import { useLeaveWarning } from '@/lib/leave-warning';
import { summariseAttempts } from '@/lib/quiz-results';

interface QuizDetailViewProps {
  quiz: QuizDetail;
}

function AttemptsList({ quiz }: { quiz: QuizDetail }) {
  if (quiz.attempts.length === 0) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={20} strokeWidth={2} />}
        title="No attempts yet"
        description="Nobody in the audience has taken this quiz yet."
      />
    );
  }
  const { pupils, average } = summariseAttempts(
    quiz.attempts,
    quiz.gradebookPolicy,
  );
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[13px] text-slate-600">
        {pupils.length} {pupils.length === 1 ? 'pupil has' : 'pupils have'}{' '}
        taken it. Class average {average}%, counting each {quiz.gradebookPolicy}{' '}
        attempt.
      </p>
      {pupils.map(({ pupil, counted, attempts }) => (
        <div
          key={pupil}
          className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-slate-900">
              {pupil}
            </p>
            <p
              className="text-[11.5px] text-slate-500"
              suppressHydrationWarning
            >
              Submitted {formatMoment(counted.submittedAt)}
              {attempts.length > 1 &&
                ` · all attempts: ${attempts.map((a) => `${a.score}/${a.maxScore}`).join(', ')}`}
            </p>
          </div>
          <span className="bg-brand-50 text-brand-700 flex-shrink-0 rounded-full px-3 py-1 text-[12.5px] font-bold">
            {counted.score}/{counted.maxScore}
          </span>
        </div>
      ))}
    </div>
  );
}

function TakeQuizForm({
  quiz,
  onSubmitted,
}: {
  quiz: QuizDetail;
  onSubmitted: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unanswered = quiz.questions.flatMap((q, index) =>
    answers[q.id]?.length ? [] : [index + 1],
  );
  const canSubmit = unanswered.length === 0 && !submitting;
  useLeaveWarning(unanswered.length < quiz.questions.length);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    const result = await attempt(
      submitQuizAttemptAction({ quizId: quiz.id, answers }),
    );
    setSubmitting(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onSubmitted();
  }

  return (
    <div className="flex flex-col gap-4">
      {quiz.questions.map((question, index) => {
        const answer = answers[question.id];
        return (
          <fieldset
            key={question.id}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <legend className="mb-3 px-1 text-[14px] font-medium text-slate-900">
              {index + 1}. {question.prompt}
              {question.weight > 1 && ` (${question.weight} points)`}
            </legend>
            <div className="flex flex-col gap-2">
              {question.choices.map((choice) => (
                <label
                  key={choice.id}
                  className="hover:border-brand-300 flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-[13.5px] text-slate-700"
                >
                  <input
                    type={
                      question.kind === 'multiple_answer' ? 'checkbox' : 'radio'
                    }
                    name={`question-${question.id}`}
                    checked={
                      question.kind === 'multiple_answer'
                        ? Array.isArray(answer) && answer.includes(choice.id)
                        : answer === choice.id
                    }
                    onChange={() =>
                      setAnswers((prev) => {
                        if (question.kind === 'multiple_choice') {
                          return { ...prev, [question.id]: choice.id };
                        }
                        const previousAnswer = prev[question.id];
                        const selected: string[] = Array.isArray(previousAnswer)
                          ? previousAnswer
                          : [];
                        return {
                          ...prev,
                          [question.id]: selected.includes(choice.id)
                            ? selected.filter((id) => id !== choice.id)
                            : [...selected, choice.id],
                        };
                      })
                    }
                  />
                  {choice.label}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}

      <p className="text-[12.5px] text-slate-500">
        Attempt {quiz.attemptCount + 1}
        {quiz.attemptLimit === null ? '' : ` of ${quiz.attemptLimit}`} ·
        Gradebook uses your {quiz.gradebookPolicy} result.
      </p>

      <p role="status" className="text-[12.5px] font-semibold text-slate-700">
        {unanswered.length === 0
          ? 'Every question is answered.'
          : `${quiz.questions.length - unanswered.length} of ${quiz.questions.length} answered. Still to do: ${unanswered.join(', ')}.`}
      </p>

      {error && (
        <p role="alert" className="text-[12.5px] text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="bg-brand-600 hover:bg-brand-700 flex h-10 items-center justify-center gap-2 self-start rounded-xl px-5 text-[13px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting && <Loader2 size={14} className="animate-spin" />}
        Submit answers
      </button>
    </div>
  );
}

function ResultCard({
  quiz,
  onRetry,
}: {
  quiz: QuizDetail;
  onRetry: (() => void) | null;
}) {
  const result = quiz.myAttempt;
  if (!result) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={20} strokeWidth={2} />}
        title="Attempt submitted"
        description="Your answers have been recorded and graded."
      />
    );
  }
  const counted =
    quiz.attemptCount < 2
      ? 'Your result'
      : quiz.gradebookPolicy === 'highest'
        ? 'Your best result'
        : 'Your latest result';
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
      <p className="text-[13px] font-semibold text-slate-700">{counted}</p>
      <span className="bg-brand-50 text-brand-700 rounded-full px-4 py-2 text-[20px] font-bold">
        {result.score}/{result.maxScore}
      </span>
      <p className="text-[13px] text-slate-500" suppressHydrationWarning>
        Attempt {result.attemptNumber}, submitted{' '}
        {formatMoment(result.submittedAt)}
      </p>
      {onRetry ? (
        <>
          <p className="text-[13px] text-slate-500">
            {quiz.attemptLimit === null
              ? 'You can take it as often as you like.'
              : `You have used ${quiz.attemptCount} of ${quiz.attemptLimit} attempts.`}{' '}
            The gradebook keeps your {quiz.gradebookPolicy} result.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="bg-brand-600 hover:bg-brand-700 h-10 rounded-xl px-5 text-[13px] font-semibold text-white transition"
          >
            Try again
          </button>
        </>
      ) : (
        <p className="text-[13px] text-slate-500">
          {quiz.attemptLimit !== null && quiz.attemptCount >= quiz.attemptLimit
            ? 'You have no attempts left.'
            : 'The deadline has passed, so there are no more attempts.'}
        </p>
      )}
    </div>
  );
}

export default function QuizDetailView({ quiz }: QuizDetailViewProps) {
  const canAttempt =
    quiz.attemptLimit === null || quiz.attemptCount < quiz.attemptLimit;
  // The server refuses a late attempt, so nobody should fill one in first.
  const closed = isPast(quiz.dueAt);
  const [taking, setTaking] = useState(quiz.myAttempt === null);
  return (
    <div className="min-h-screen bg-[#f7f8fa]">
      <SkipToContentLink />
      <SubPageHeader
        backHref="/quizzes"
        backLabel="Quizzes"
        title={quiz.title}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[720px] px-8 pt-9 pb-24"
      >
        <div className="mb-6">
          <h2 className="text-[20px] font-bold tracking-tight text-slate-900">
            {quiz.canManage
              ? 'Results'
              : closed && !quiz.myAttempt
                ? 'Closed'
                : taking && canAttempt && !closed
                  ? 'Take the quiz'
                  : 'Your result'}
          </h2>
          {quiz.dueAt && (
            <p
              className="mt-0.5 text-[13px] text-slate-500"
              suppressHydrationWarning
            >
              Due {formatDeadline(quiz.dueAt)}
            </p>
          )}
        </div>

        {quiz.canManage ? (
          <AttemptsList quiz={quiz} />
        ) : closed && !quiz.myAttempt ? (
          <EmptyState
            icon={<Lock size={20} strokeWidth={2} />}
            title="This quiz is closed"
            description="Its deadline has passed, so it no longer takes answers. Ask your teacher if you missed it."
          />
        ) : taking && canAttempt && !closed ? (
          <TakeQuizForm quiz={quiz} onSubmitted={() => setTaking(false)} />
        ) : (
          <ResultCard
            quiz={quiz}
            onRetry={canAttempt && !closed ? () => setTaking(true) : null}
          />
        )}
      </main>
    </div>
  );
}
