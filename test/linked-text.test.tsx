import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { LinkedText } from '@/components/ui/LinkedText';

it('links web addresses only, without the full stop after them', () => {
  const { container } = render(
    <LinkedText text="See https://example.com/a?b=1. Not javascript:alert(1) or <b>this</b>." />,
  );
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    'https://example.com/a?b=1',
  );
  expect(container).toHaveTextContent(
    'See https://example.com/a?b=1. Not javascript:alert(1) or <b>this</b>.',
  );
});
