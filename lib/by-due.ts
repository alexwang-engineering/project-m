/** Orders work for a list: still to do (soonest deadline first, then no deadline), then overdue and finished work, newest first. */
export function byDue<T extends { readonly dueAt: string | null }>(
  items: readonly T[],
  isDone: (item: T) => boolean,
  now = Date.now(),
): T[] {
  const due = (item: T) =>
    item.dueAt === null ? Infinity : new Date(item.dueAt).getTime();
  const group = (item: T) => (isDone(item) ? 2 : due(item) < now ? 1 : 0);
  return [...items].sort((a, b) => {
    const order = group(a) - group(b);
    if (order !== 0) return order;
    if (due(a) === due(b)) return 0;
    const sooner = due(a) < due(b) ? -1 : 1;
    return group(a) === 0 ? sooner : -sooner;
  });
}
