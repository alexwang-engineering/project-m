import { describe, expect, it } from 'vitest';

import { MAX_ROSTER_ROWS, parseRosterCsv } from '@/lib/content/roster-csv';

describe('parseRosterCsv', () => {
  it('rejects more rows than the database import ceiling', () => {
    const row = 'student@merchanttaylors.com,student,Y9MA1';
    const parsed = parseRosterCsv(
      ['email,systemRole,tags', ...Array(MAX_ROSTER_ROWS + 1).fill(row)].join(
        '\n',
      ),
    );

    expect(parsed.rows).toEqual([]);
    expect(parsed.parseErrors[0]).toContain(`${MAX_ROSTER_ROWS} rows`);
  });

  it('names the real line in the file, and never sends half a row', () => {
    const parsed = parseRosterCsv(
      [
        '"email","systemRole","tags"',
        '',
        '"a@school.test","student","Y9MA1;Y9EN1"',
        'b@school.test,student,Y9MA1;Y9EN1:boss',
      ].join('\n'),
    );
    expect(parsed.rows.map((row) => row.email)).toEqual(['a@school.test']);
    expect(parsed.rows[0]!.memberships).toHaveLength(2);
    expect(parsed.parseErrors).toEqual([
      'Line 4: invalid role "boss" for tag Y9EN1.',
    ]);
  });
});

it('reports a person listed twice and an address that is not one', () => {
  const parsed = parseRosterCsv(
    [
      '\uFEFFemail,systemRole,tags',
      'a@school.test,student,Y9MA1',
      'not an email,student,Y9MA1',
      'A@school.test,student,Y9EN1',
    ].join('\n'),
  );
  expect(parsed.rows).toHaveLength(1);
  expect(parsed.parseErrors).toEqual([
    'Line 3: "not an email" is not an email.',
    'Line 4: a@school.test is already on line 2. Put all their tags on one line.',
  ]);
});
