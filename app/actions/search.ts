'use server';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { search, type SearchOutcome } from '@/lib/content/search';
import { createServerClient } from '@/lib/supabase/server';

/** Runs a full-text search across every content type the caller can currently read. Finds nothing when signed out, rather than failing. */
export async function searchAction(query: unknown): Promise<SearchOutcome> {
  const client = (await createServerClient()) as SupabaseClient<Database>;
  const { data } = await client.auth.getUser();
  if (!data.user) return { ok: true, results: [] };
  return search(client, query);
}
