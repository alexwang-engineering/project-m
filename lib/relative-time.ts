const RELATIVE_TIME = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
/** Each unit with its length in seconds, and the count at which the next unit takes over. */
const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number, number][] =
  [
    ['second', 1, 60],
    ['minute', 60, 60],
    ['hour', 60 * 60, 24],
    ['day', 60 * 60 * 24, 7],
    ['week', 60 * 60 * 24 * 7, 5],
    ['month', 60 * 60 * 24 * 30, 12],
    ['year', 60 * 60 * 24 * 365, Infinity],
  ];

/** Formats an ISO timestamp relative to now, e.g. "in 3 days" or "2 hours ago". */
export function formatRelativeTime(iso: string): string {
  const deltaSeconds = (new Date(iso).getTime() - Date.now()) / 1000;
  // Judged after rounding, so 59.7 minutes reads "1 hour", never "60 minutes".
  const [unit, size] =
    RELATIVE_UNITS.find(
      ([, seconds, limit]) =>
        Math.abs(Math.round(deltaSeconds / seconds)) < limit,
    ) ?? RELATIVE_UNITS[0]!;
  return RELATIVE_TIME.format(Math.round(deltaSeconds / size), unit);
}

const SCHOOL_HOUR = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  hour: 'numeric',
  hourCycle: 'h23',
});

/** Greets by the clock at school, which is also what keeps server and browser in agreement. */
export function greeting(now = new Date()): string {
  const hour = Number(SCHOOL_HOUR.format(now));
  if (hour >= 5 && hour < 12) return 'Good morning';
  return hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
}
