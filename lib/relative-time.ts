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

const MOMENT: Intl.DateTimeFormatOptions = {
  timeZone: 'Europe/London',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};
const THIS_YEAR = new Intl.DateTimeFormat('en-GB', MOMENT);
const OTHER_YEAR = new Intl.DateTimeFormat('en-GB', {
  ...MOMENT,
  year: 'numeric',
});

/** The day and time at school, e.g. "Fri 8 Jan, 16:00", with the year only when it is not this one. */
export function formatMoment(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return (sameYear ? THIS_YEAR : OTHER_YEAR)
    .format(date)
    .replace(/^(\w+),/, '$1')
    .replace(' at ', ', ');
}

const SCHOOL_DAY = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** The school day a moment falls on: "Today", "Tomorrow" or "Friday 8 January". */
export function formatDay(iso: string, now = new Date()): string {
  const day = SCHOOL_DAY.format(new Date(iso));
  if (day === SCHOOL_DAY.format(now)) return 'Today';
  if (day === SCHOOL_DAY.format(new Date(now.getTime() + 24 * 60 * 60 * 1000)))
    return 'Tomorrow';
  return day.replace(',', '').replace(` ${now.getFullYear()}`, '');
}

/** "Fri 8 Jan, 16:00 (in 3 days)". "In 3 days" alone never says by what time. */
export function formatDeadline(iso: string): string {
  return `${formatMoment(iso)} (${formatRelativeTime(iso)})`;
}

/** True once a deadline is behind us. No deadline is never past. */
export function isPast(iso: string | null): boolean {
  return iso !== null && new Date(iso).getTime() < Date.now();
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
