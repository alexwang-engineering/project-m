import AssignmentsView from '@/components/assignments/AssignmentsView';
import { createServerClient } from '@/lib/supabase/server';
import { listAssignments } from '@/lib/content/assignments';
import { getCurrentUserSummary } from '@/lib/content/dashboard';
import type { AssignmentSummary } from '@/lib/content/assignments';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata = { title: 'Assignments' };

/** Empty when Supabase isn't configured, same as the dashboard. A failed load is an error, not "no assignments". */
async function loadAssignments(): Promise<{
  assignments: readonly AssignmentSummary[];
  canCreate: boolean;
}> {
  if (!isSupabaseConfigured()) return { assignments: [], canCreate: false };
  const supabase = await createServerClient();
  const [assignments, user] = await Promise.all([
    listAssignments(supabase),
    getCurrentUserSummary(supabase),
  ]);
  return {
    assignments,
    canCreate: user?.role === 'teacher' || user?.role === 'admin',
  };
}

export default async function AssignmentsPage() {
  const { assignments, canCreate } = await loadAssignments();
  return <AssignmentsView assignments={assignments} canCreate={canCreate} />;
}
