import { describe, expect, it } from 'vitest';

import { greeting } from '@/lib/relative-time';

describe('greeting', () => {
  it('follows the clock at school, summer time included', () => {
    expect(greeting(new Date('2027-01-11T08:30:00Z'))).toBe('Good morning');
    expect(greeting(new Date('2027-01-11T14:00:00Z'))).toBe('Good afternoon');
    expect(greeting(new Date('2027-01-11T19:00:00Z'))).toBe('Good evening');
    expect(greeting(new Date('2027-07-12T11:30:00Z'))).toBe('Good afternoon');
  });
});
