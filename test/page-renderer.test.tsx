import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PageBlocks, PageRenderer } from '@/components/page-renderer';

describe('page file rendering', () => {
  it('offers authorised PDF preview and download separately', () => {
    render(
      <PageBlocks
        content={{
          schemaVersion: 1,
          blocks: [
            {
              id: 'pdf',
              type: 'file',
              fileId: '00000000-0000-4000-8000-000000000001',
              label: 'Worksheet',
            },
          ],
        }}
        files={{
          '00000000-0000-4000-8000-000000000001': {
            url: 'https://storage.example/preview',
            downloadUrl: 'https://storage.example/download',
            filename: 'worksheet.pdf',
            mediaType: 'application/pdf',
            sizeBytes: 1024,
          },
        }}
      />,
    );

    expect(screen.getByText('Review PDF: Worksheet')).toBeInTheDocument();
    expect(screen.getByTitle('PDF preview: Worksheet')).toHaveAttribute(
      'src',
      'https://storage.example/preview',
    );
    expect(screen.getByRole('link', { name: /Worksheet/ })).toHaveAttribute(
      'href',
      'https://storage.example/download',
    );
  });
});

it('gives a page one main heading and a way back', () => {
  render(
    <PageRenderer
      page={{
        id: 'p',
        title: 'Fractions',
        content: { schemaVersion: 1, blocks: [] },
      }}
      files={{}}
    />,
  );
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(
    screen
      .getAllByRole('link', { name: 'Resources' })
      .every((link) => link.getAttribute('href') === '/resources'),
  ).toBe(true);
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
});
