import { datePattern, formatDate, parseDate } from '../../internal/date';
import {
  formatTime,
  parseTime,
  timePattern,
  timeSlots,
  type TimeOptions,
  type TimePrecision,
} from '../../internal/time';
import { instantOf, wallClockOf, type WallClock } from '../../internal/zone';

/** A date and a time as one text: the locale's date, a space, the locale's time. */
export function dateTimeText(
  date: string,
  time: string,
  locale: string,
  options: TimeOptions,
): string {
  return `${formatDate(date, locale)} ${formatTime(time, locale, options)}`;
}

/** The text of an instant on the clocks of `zone`; '' when the instant has no day in that zone. */
export function instantText(
  instant: number,
  zone: string,
  locale: string,
  options: TimeOptions,
): string {
  const wall = wallClockOf(instant, zone);
  return wall ? dateTimeText(wall.date, wall.time, locale, options) : '';
}

/** The placeholder for typing a date and a time: 'dd/mm/yyyy hh:mm'. */
export function dateTimePattern(locale: string, options: TimeOptions): string {
  return `${datePattern(locale)} ${timePattern(locale, options)}`;
}

/**
 * Reads a date and a time. The date ends with the third group of digits; what follows is the time,
 * after whatever the locale writes behind its date ('.' in ko-KR and hu-HU, ' г.' in bg-BG) and the
 * comma of 'en-US'. Nothing after the date is midnight.
 */
export function readDateTimeText(
  text: string,
  locale: string,
  options: { precision: TimePrecision },
): WallClock | null {
  const groups = [...text.matchAll(/\d+/g)];
  const third = groups[2];
  if (!third) return null;
  const end = third.index + third[0].length;
  const date = parseDate(text.slice(0, end), locale);
  if (date === null) return null;

  let rest = lower(text.slice(end).trimStart(), locale);
  const tail = lower(trailingOf(formatDate('2026-11-14', locale)), locale).trim();
  if (tail !== '' && rest.startsWith(tail)) rest = rest.slice(tail.length);
  rest = rest.replace(/^[\s,]+/u, '');
  if (rest === '') return { date, time: options.precision === 'second' ? '00:00:00' : '00:00' };
  const time = parseTime(rest, locale, options);
  return time === null ? null : { date, time };
}

function trailingOf(written: string): string {
  const last = [...written.matchAll(/\d+/g)].at(-1);
  return last ? written.slice(last.index + last[0].length) : '';
}

function lower(text: string, locale: string): string {
  try {
    return text.toLocaleLowerCase(locale);
  } catch {
    return text.toLowerCase();
  }
}

/**
 * The times of one day on the clocks of `zone` every `step` minutes, in `[min, max]` (instants, both
 * ends in). A time the clocks skip is left out and a time they show twice is listed once.
 */
export function daySlots(
  day: string,
  zone: string,
  options: { step: number; min?: number | undefined; max?: number | undefined },
): string[] {
  return timeSlots({ step: options.step }).filter((slot) => {
    const instant = instantOf(day, slot, zone);
    const wall = wallClockOf(instant, zone);
    if (!wall || wall.date !== day || wall.time !== `${slot}:00`) return false;
    if (options.min !== undefined && instant < options.min) return false;
    if (options.max !== undefined && instant > options.max) return false;
    return true;
  });
}

/**
 * Brings `ms` into `[min, max]` where `min` is rounded up and `max` down to a whole minute (a whole
 * second with `precision="second"`). `null` when no instant is left between the two.
 */
export function clampInstant(
  ms: number,
  options: { min?: number | undefined; max?: number | undefined; precision: TimePrecision },
): number | null {
  const unit = options.precision === 'second' ? 1000 : 60_000;
  const low = options.min === undefined ? undefined : Math.ceil(options.min / unit) * unit;
  const high = options.max === undefined ? undefined : Math.floor(options.max / unit) * unit;
  if (low !== undefined && high !== undefined && low > high) return null;
  if (low !== undefined && ms < low) return low;
  if (high !== undefined && ms > high) return high;
  return ms;
}
