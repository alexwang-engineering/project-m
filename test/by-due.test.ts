import { describe, expect, it } from 'vitest';

import { byDue } from '@/lib/by-due';
import { listAssignments } from '@/lib/content/assignments';
import { listQuizzes } from '@/lib/content/quizzes';
import { fakeClient } from './fake-client';

describe('work list order', () => {
  it('puts open work first, soonest first, and finished work last', () => {
    const now = Date.parse('2027-01-10T12:00:00Z');
    const items = [
      { id: 'done', dueAt: '2027-01-11T12:00:00Z' },
      { id: 'long-over', dueAt: '2026-10-01T12:00:00Z' },
      { id: 'whenever', dueAt: null },
      { id: 'next-week', dueAt: '2027-01-17T12:00:00Z' },
      { id: 'yesterday', dueAt: '2027-01-09T12:00:00Z' },
      { id: 'tomorrow', dueAt: '2027-01-11T12:00:00Z' },
    ];
    expect(
      byDue(items, (item) => item.id === 'done', now).map((item) => item.id),
    ).toEqual([
      'tomorrow',
      'next-week',
      'whenever',
      'yesterday',
      'long-over',
      'done',
    ]);
  });

  it('asks the database for the newest work, so old work cannot hide it', async () => {
    const { client, calls } = fakeClient({});
    await listAssignments(client);
    await listQuizzes(client);
    for (const table of ['assignments', 'quizzes'])
      expect(calls).toContainEqual([
        table,
        'order',
        'due_at',
        { ascending: false, nullsFirst: true },
      ]);
  });
});
