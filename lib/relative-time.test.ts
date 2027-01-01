import { describe, expect, it } from 'vitest';

import { formatRelativeTime, greeting } from '@/lib/relative-time';

describe('relative time', () => {
  it('moves to the next unit instead of saying 60 minutes or 24 hours', () => {
    const ago = (minutes: number) =>
      formatRelativeTime(new Date(Date.now() - minutes * 60_000).toISOString());
    expect(ago(59.7)).toBe('1 hour ago');
    expect(ago(23.8 * 60)).toBe('yesterday');
    expect(ago(6.8 * 24 * 60)).toBe('last week');
    expect(ago(40)).toBe('40 minutes ago');
    expect(ago(3 * 24 * 60)).toBe('3 days ago');
    expect(ago(400 * 24 * 60)).toBe('last year');
  });
});

describe('greeting', () => {
  it('follows the clock at school, summer time included', () => {
    expect(greeting(new Date('2027-01-11T08:30:00Z'))).toBe('Good morning');
    expect(greeting(new Date('2027-01-11T14:00:00Z'))).toBe('Good afternoon');
    expect(greeting(new Date('2027-01-11T19:00:00Z'))).toBe('Good evening');
    expect(greeting(new Date('2027-07-12T11:30:00Z'))).toBe('Good afternoon');
  });
});
