import { expect, it } from 'vitest';

import { auditRange } from '@/lib/audit-range';

it('includes the whole of the last day chosen', () => {
  const { from, to } = auditRange('2026-12-01', '2026-12-01');
  const lateThatDay = new Date(2026, 11, 1, 23, 30).toISOString();
  const earlyThatDay = new Date(2026, 11, 1, 0, 1).toISOString();
  expect(from! <= earlyThatDay && lateThatDay <= to!).toBe(true);
  expect(auditRange('', '')).toEqual({ from: undefined, to: undefined });
});
