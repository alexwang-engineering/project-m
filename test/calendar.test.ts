import { describe, expect, it } from 'vitest';

import { listUpcoming } from '@/lib/content/calendar';
import { fakeClient } from './fake-client';

const at = (hours: number) =>
  new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
const event = (id: string, starts: number, ends: number | null) => ({
  id,
  title: id,
  starts_at: at(starts),
  ends_at: ends === null ? null : at(ends),
  is_broadcast: true,
  created_by: 'x',
  calendar_event_tags: [],
});

describe('upcoming calendar', () => {
  it('leaves out what is over, and keeps an event still running and an extended deadline', async () => {
    const { client, calls } = fakeClient({
      assignments: [
        {
          id: 'past',
          title: 'past',
          due_at: at(-48),
          assignment_exceptions: [],
        },
        {
          id: 'extended',
          title: 'extended',
          due_at: at(-48),
          assignment_exceptions: [
            { student_id: 'me', extended_due_at: at(24) },
            { student_id: 'other', extended_due_at: at(1) },
          ],
        },
      ],
      quizzes: [{ id: 'quiz', title: 'quiz', due_at: at(5) }],
      calendar_events: [
        event('over', -5, -4),
        event('running', -1, 1),
        event('later', 48, null),
      ],
    });
    const items = await listUpcoming(client);
    expect(items.map((item) => item.id)).toEqual([
      'running',
      'quiz',
      'extended',
      'later',
    ]);
    // The database must be asked for the future too, or old rows fill the limit.
    expect(calls).toContainEqual([
      'quizzes',
      'gte',
      'due_at',
      expect.any(String),
    ]);
    expect(
      calls.some(
        ([table, method, filter]) =>
          table === 'calendar_events' &&
          method === 'or' &&
          String(filter).startsWith('starts_at.gte.'),
      ),
    ).toBe(true);
  });
});
