import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Dashboard, { type DashboardPage } from '@/components/Dashboard';

const SAMPLE_PAGES: DashboardPage[] = [
  {
    id: 'p1',
    title: 'Organic Mechanisms — Nucleophilic Substitution',
    canonicalUrl: '/chemistry/organic-chemistry/mechanisms',
    updatedAt: new Date().toISOString(),
    tags: [{ name: 'L6CH2', displayName: 'Lower Sixth Chemistry Set 2' }],
  },
  {
    id: 'p2',
    title: 'Trigonometry Revision Pack',
    canonicalUrl: '/maths/year-9/set-1/trigonometry',
    updatedAt: new Date().toISOString(),
    tags: [{ name: 'Y9MA1', displayName: 'Year 9 Maths Set 1' }],
  },
];

const SAMPLE_USER = {
  email: 'j.dale@merchanttaylors.com',
  role: 'teacher' as const,
};

describe('Dashboard', () => {
  it('renders the primary navigation and tag feed', () => {
    render(
      <Dashboard pages={SAMPLE_PAGES} updates={[]} currentUser={SAMPLE_USER} />,
    );

    expect(screen.getByText('Project', { exact: false })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Notifications' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /Y9MA1/ }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(
      screen.getByText('Organic Mechanisms — Nucleophilic Substitution'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: /Organic Mechanisms — Nucleophilic Substitution/,
      }),
    ).toHaveAttribute('href', '/chemistry/organic-chemistry/mechanisms');
    expect(
      screen.queryByRole('link', { name: 'Admin' }),
    ).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no authorized pages', () => {
    render(<Dashboard pages={[]} updates={[]} currentUser={SAMPLE_USER} />);

    expect(screen.getByText('No pages yet')).toBeInTheDocument();
  });

  it('shows the real signed-in identity, not a hardcoded placeholder', () => {
    render(<Dashboard pages={[]} updates={[]} currentUser={SAMPLE_USER} />);

    expect(screen.getAllByText('J Dale').length).toBeGreaterThan(0);
    expect(screen.getAllByText('teacher').length).toBeGreaterThan(0);
    expect(screen.queryByText('Jonathan Dale')).not.toBeInTheDocument();
  });

  it('renders a generic guest state when signed out', () => {
    const { container } = render(
      <Dashboard pages={[]} updates={[]} currentUser={null} />,
    );
    const view = within(container);

    expect(view.getByText('Welcome to Project M')).toBeInTheDocument();
    expect(
      view.getByRole('link', { name: 'Sign in with Microsoft' }),
    ).toHaveAttribute('href', '/auth/login');
    expect(
      view.queryByText('student', { exact: false }),
    ).not.toBeInTheDocument();
    expect(
      view.queryByRole('button', { name: 'Create' }),
    ).not.toBeInTheDocument();
    expect(view.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('shows administrative navigation only to administrators', () => {
    render(
      <Dashboard
        pages={[]}
        updates={[]}
        currentUser={{ ...SAMPLE_USER, role: 'admin' }}
      />,
    );

    expect(screen.getAllByRole('link', { name: 'Admin' })[0]).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  it('shows real tag-scoped announcements in notifications', async () => {
    const { container } = render(
      <Dashboard
        pages={[]}
        updates={[
          {
            id: 'a1',
            title: 'Bring your calculator',
            createdAt: new Date().toISOString(),
            tags: ['Y9MA1'],
          },
        ]}
        currentUser={SAMPLE_USER}
      />,
    );
    const view = within(container);

    fireEvent.click(view.getByRole('button', { name: 'Notifications' }));
    expect(
      await view.findByRole('link', { name: /Bring your calculator/ }),
    ).toHaveAttribute('href', '/announcements');
  });

  it('closes a menu with Escape and puts focus back on its button', () => {
    render(
      <Dashboard pages={SAMPLE_PAGES} updates={[]} currentUser={SAMPLE_USER} />,
    );
    const bell = screen.getByRole('button', { name: 'Notifications' });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    bell.focus();
    fireEvent.click(bell);
    expect(screen.getByText('No new tag updates.')).toBeInTheDocument();
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(bell, { key: 'Escape' });
    expect(screen.queryByText('No new tag updates.')).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('tells a student that the built-in timetable is only an example', () => {
    render(
      <Dashboard
        pages={[]}
        updates={[]}
        currentUser={{ email: 'a@school.test', role: 'student' }}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'Example timetable' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not your own/)).toBeInTheDocument();
  });

  it('says the feed is only the recent pages, and links to the rest', () => {
    render(
      <Dashboard pages={SAMPLE_PAGES} updates={[]} currentUser={SAMPLE_USER} />,
    );
    expect(
      screen.getByRole('heading', { name: 'Recently updated pages' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'See all resources' }),
    ).toHaveAttribute('href', '/resources');
    expect(screen.getByRole('button', { name: /All tags/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
