import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

export type Call = readonly [table: string, method: string, ...args: unknown[]];

/** A stand-in Supabase client: every query on a table resolves to its rows, and `calls` records how it was asked. */
export function fakeClient(
  tables: Readonly<Record<string, readonly unknown[]>>,
  userId = 'me',
): { client: SupabaseClient<Database>; calls: Call[] } {
  const calls: Call[] = [];
  const from = (table: string) => {
    const query: unknown = new Proxy(
      {},
      {
        get: (_target, method: string) =>
          method === 'then'
            ? (resolve: (value: unknown) => void) =>
                resolve({ data: tables[table] ?? [], error: null })
            : (...args: unknown[]) => {
                calls.push([table, method, ...args]);
                return query;
              },
      },
    );
    return query;
  };
  return {
    client: {
      from,
      auth: {
        getUser: async () => ({
          data: { user: { id: userId, email: 'me@school.test' } },
          error: null,
        }),
      },
    } as unknown as SupabaseClient<Database>,
    calls,
  };
}
