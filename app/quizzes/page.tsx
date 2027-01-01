import QuizzesView from '@/components/quizzes/QuizzesView';
import { createServerClient } from '@/lib/supabase/server';
import { listQuizzes, type QuizSummary } from '@/lib/content/quizzes';
import { getCurrentUserSummary } from '@/lib/content/dashboard';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata = { title: 'Quizzes' };

/** Empty when Supabase isn't configured, same as the assignments list. A failed load is an error, not "no quizzes". */
async function loadQuizzes(): Promise<{
  quizzes: readonly QuizSummary[];
  canCreate: boolean;
}> {
  if (!isSupabaseConfigured()) return { quizzes: [], canCreate: false };
  const supabase = await createServerClient();
  const [quizzes, user] = await Promise.all([
    listQuizzes(supabase),
    getCurrentUserSummary(supabase),
  ]);
  return {
    quizzes,
    canCreate: user?.role === 'teacher' || user?.role === 'admin',
  };
}

export default async function QuizzesPage() {
  const { quizzes, canCreate } = await loadQuizzes();
  return <QuizzesView quizzes={quizzes} canCreate={canCreate} />;
}
