import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { linkAddress, RichTextField } from '@/components/pages/RichTextField';

it('completes a typed address and refuses a dangerous one', () => {
  expect(linkAddress('example.com/a')).toBe('https://example.com/a');
  expect(linkAddress('example.com:8080')).toBe('https://example.com:8080');
  expect(linkAddress('http://example.com')).toBe('http://example.com');
  expect(linkAddress('office@school.test')).toBe('mailto:office@school.test');
  expect(linkAddress('javascript:alert(1)')).toBeNull();
  expect(linkAddress('hello')).toBeNull();
  expect(linkAddress('')).toBeNull();
});

it('names the field, and says why a link was not added', () => {
  render(
    <RichTextField
      fieldKey="a"
      html="Hello"
      onChange={vi.fn()}
      placeholder="Write a paragraph..."
    />,
  );
  expect(
    screen.getByRole('textbox', { name: 'Write a paragraph...' }),
  ).toHaveTextContent('Hello');
  fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
  fireEvent.change(screen.getByLabelText('Link URL'), {
    target: { value: 'hello' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'not a web or email address',
  );
});
