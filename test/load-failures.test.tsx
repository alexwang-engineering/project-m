import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HomePage from '@/app/page';
import AssignmentsPage from '@/app/assignments/page';
import QuizzesPage from '@/app/quizzes/page';

const { createServerClient } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({ createServerClient }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));

const pages = [HomePage, AssignmentsPage, QuizzesPage];

describe('a failed load', () => {
  beforeEach(() => {
    createServerClient.mockRejectedValue(new Error('down'));
  });
  afterEach(() => vi.unstubAllEnvs());

  it('is reported instead of looking like an empty list', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://school.test');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'key');
    for (const Page of pages) await expect(Page()).rejects.toThrow('down');
  });

  it('still renders empty when nothing is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    for (const Page of pages) await expect(Page()).resolves.toBeTruthy();
  });
});
