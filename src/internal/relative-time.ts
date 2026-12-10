/**
 * How far an instant is from now, in the words of a locale (spec phase 8 §3.4). No React and no
 * browser globals. Under a day it counts the time that went by; from a day on it counts calendar
 * days, which the caller reads in its zone, so that the words agree with a day group. A month is 30
 * days here, and the eleventh month is the last: 364 days is "11 months ago" and 365 days is "1
 * year ago".
 */

import { relativeTimeFormat } from './intl';

export type RelativeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const whole = (n: number) => Math.trunc(n) || 0; // never -0

/**
 * The unit and the whole number of it for `ms` (instant minus now), cut toward zero. Under 24
 * hours: seconds, minutes, hours. From 24 hours: `days`, the calendar days from today to the day of
 * the instant (whole days of `ms` when not given), counted as days under a week, weeks under 30
 * days, months under 365 and years. When `days` is 0 (a day of 25 hours) or points the other way
 * than `ms` (two written offsets far apart), the hours stay.
 */
export function relativeUnit(ms: number, days?: number): { value: number; unit: RelativeUnit } {
  const abs = Math.abs(ms);
  if (abs < MINUTE) return { value: 0, unit: 'second' };
  if (abs < HOUR) return { value: whole(ms / MINUTE), unit: 'minute' };
  const calendar = days ?? whole(ms / DAY);
  if (abs < DAY || Math.sign(calendar) !== Math.sign(ms)) {
    return { value: whole(ms / HOUR), unit: 'hour' };
  }
  const span = Math.abs(calendar);
  if (span < 7) return { value: calendar, unit: 'day' };
  if (span < 30) return { value: whole(calendar / 7), unit: 'week' };
  if (span < 365) {
    return { value: Math.sign(calendar) * Math.min(11, Math.trunc(span / 30)), unit: 'month' };
  }
  return { value: whole(calendar / 365), unit: 'year' };
}

/**
 * `instant` as words relative to `now` in `locale`: "5 minutes ago", "yesterday", "2 days ago", "1
 * week ago", "in 2 hours". `days` is the calendar days from today to the day of the instant in the
 * caller's zone. Seconds, minutes, hours and days take the words of the locale where it has them
 * ("now", "yesterday"); weeks, months and years are always counted, since "last week" names the
 * calendar week before this one, which a count of 7 days does not follow.
 */
export function relativeTime(instant: number, now: number, locale: string, days?: number): string {
  const { value, unit } = relativeUnit(instant - now, days);
  const counted = unit === 'week' || unit === 'month' || unit === 'year';
  return relativeTimeFormat(locale, counted ? 'always' : 'auto').format(value, unit);
}
