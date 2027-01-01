'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';

import { useClickOutside } from '@/lib/use-click-outside';

const primaryLinks = [
  { href: '/resources', label: 'Resources' },
  { href: '/assignments', label: 'Assignments' },
  { href: '/quizzes', label: 'Quizzes' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/announcements', label: 'Announcements' },
  { href: '/gradebook', label: 'Gradebook' },
] as const;

export function PrimaryNavigation({ isAdmin = false }: { isAdmin?: boolean }) {
  const links = isAdmin
    ? [...primaryLinks, { href: '/admin', label: 'Admin' }]
    : primaryLinks;
  const [open, setOpen] = useState(false);
  const menuRef = useClickOutside<HTMLDetailsElement>(() => setOpen(false));
  const pathname = usePathname() ?? '';
  const current = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined;

  return (
    <>
      <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current(link.href)}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-blue-50 transition hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white"
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <details
        ref={menuRef}
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className="group relative lg:hidden"
      >
        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-3 text-sm font-semibold text-white transition hover:bg-white/20 [&::-webkit-details-marker]:hidden">
          <Menu size={17} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Menu</span>
        </summary>
        <nav
          aria-label="Primary mobile"
          className="fixed inset-x-4 top-16 z-50 grid overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl sm:absolute sm:inset-x-auto sm:top-[calc(100%+0.5rem)] sm:left-0 sm:min-w-56"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current(link.href)}
              onClick={() => setOpen(false)}
              className="aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-700 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </details>
    </>
  );
}
