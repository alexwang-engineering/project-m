import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('gives every page its own browser tab title', () => {
  const untitled = readdirSync('app', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('page.tsx'))
    .map((file) => join('app', file))
    .filter((file) => {
      const source = readFileSync(file, 'utf8');
      return !/metadata|generateMetadata|'use client'/i.test(source);
    });
  // The dashboard uses the site's own title, and a published page its content's.
  expect(untitled.sort()).toEqual(['app/[...slug]/page.tsx', 'app/page.tsx']);
});
