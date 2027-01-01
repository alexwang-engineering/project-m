'use client';

import Link from 'next/link';
import { CheckCircle2, Clock, HelpCircle, Plus } from 'lucide-react';

import { EmptyState } from '@/components/ui/EmptyState';
import { SkipToContentLink } from '@/components/ui/SkipToContentLink';
import { SubPageHeader } from '@/components/ui/SubPageHeader';
import { formatDeadline, isPast } from '@/lib/relative-time';
import type { QuizSummary } from '@/lib/content/quizzes';
import { Groups, type Group } from '@/components/ui/Groups';

interface QuizzesViewProps {
  quizzes: readonly QuizSummary[];
  canCreate: boolean;
}

const TEACHER_GROUPS: readonly Group<QuizSummary>[] = [
  { title: 'Open', includes: (quiz) => !isPast(quiz.dueAt) },
  { title: 'Finished', includes: () => true },
];
const STUDENT_GROUPS: readonly Group<QuizSummary>[] = [
  {
    title: 'To do',
    includes: (quiz) => !quiz.hasAttempted && !isPast(quiz.dueAt),
  },
  { title: 'Taken', includes: (quiz) => quiz.hasAttempted },
  { title: 'Missed', includes: () => true },
];

function QuizCard({
  quiz,
  forStudent,
}: {
  quiz: QuizSummary;
  forStudent: boolean;
}) {
  const overdue = isPast(quiz.dueAt);
  return (
    <Link
      href={`/quizzes/${quiz.id}`}
      className="hover:border-brand-300 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-[18px] shadow-sm transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[14px] leading-snug font-semibold tracking-tight text-slate-900">
            {quiz.title}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {quiz.tags.map((tag) => (
              <span
                key={tag.name}
                className="flex h-5 items-center rounded-md border border-slate-200 bg-slate-50 px-2 text-[10.5px] font-bold text-slate-500"
              >
                {tag.name}
              </span>
            ))}
          </div>
        </div>
        {quiz.hasAttempted && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 size={13} strokeWidth={2.4} />
            Attempted
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
        <Clock size={13} strokeWidth={2} />
        {quiz.dueAt ? (
          <span
            className={
              overdue && forStudent && !quiz.hasAttempted
                ? 'font-semibold text-[#c2483a]'
                : ''
            }
            suppressHydrationWarning
          >
            Due {formatDeadline(quiz.dueAt)}
          </span>
        ) : (
          <span>No deadline</span>
        )}
      </div>
    </Link>
  );
}

export default function QuizzesView({ quizzes, canCreate }: QuizzesViewProps) {
  return (
    <div className="min-h-screen bg-[#f7f8fa]">
      <SkipToContentLink />
      <SubPageHeader
        backHref="/"
        backLabel="Dashboard"
        title="Quizzes"
        actions={
          canCreate ? (
            <>
              <Link
                href="/question-bank"
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-[12.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                Question bank
              </Link>
              <Link
                href="/quizzes/new"
                className="bg-brand-600 hover:bg-brand-700 flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold text-white transition"
              >
                <Plus size={14} strokeWidth={2.4} />
                New quiz
              </Link>
            </>
          ) : undefined
        }
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[900px] px-8 pt-9 pb-24"
      >
        {quizzes.length === 0 ? (
          <EmptyState
            icon={<HelpCircle size={20} strokeWidth={2} />}
            title="No quizzes yet"
            description={
              canCreate
                ? 'Create one with New quiz. Pupils with its tags can take it straight away.'
                : 'Quizzes set for your tags will appear here once a teacher publishes one.'
            }
          />
        ) : (
          <Groups
            items={quizzes}
            groups={canCreate ? TEACHER_GROUPS : STUDENT_GROUPS}
          >
            {(quiz) => (
              <QuizCard key={quiz.id} quiz={quiz} forStudent={!canCreate} />
            )}
          </Groups>
        )}
      </main>
    </div>
  );
}
