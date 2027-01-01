import type { ReactNode } from 'react';

export interface Group<T> {
  readonly title: string;
  readonly includes: (item: T) => boolean;
}

/** Cards under headings. Each item goes to the first group that includes it, and empty groups are left out. */
export function Groups<T>({
  items,
  groups,
  children,
}: {
  readonly items: readonly T[];
  readonly groups: readonly Group<T>[];
  readonly children: (item: T) => ReactNode;
}) {
  const home = new Map(
    items.map((item) => [item, groups.find((group) => group.includes(item))]),
  );
  return groups.map((group) => {
    const members = items.filter((item) => home.get(item) === group);
    if (members.length === 0) return null;
    return (
      <section key={group.title} className="mb-10">
        <h2 className="mb-3 text-[15px] font-bold text-slate-900">
          {group.title}{' '}
          <span className="font-semibold text-slate-500">{members.length}</span>
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">{members.map(children)}</div>
      </section>
    );
  });
}
