/**
 * How far an instant is from now, in the words of a locale (spec phase 8 §3.4). No React and no
 * browser globals. A month is 30 days here, and the eleventh month is the last: 364 days is "11
 * months ago" and 365 days is "1 year ago".
 */

import { relativeTimeFormat } from './intl';

export type RelativeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The unit and the whole number of it for `ms` (instant minus now), cut toward zero. */
export function relativeUnit(ms: number): { value: number; unit: RelativeUnit } {
  const abs = Math.abs(ms);
  const whole = (n: number) => Math.trunc(n) || 0; // never -0
  if (abs < MINUTE) return { value: 0, unit: 'second' };
  if (abs < HOUR) return { value: whole(ms / MINUTE), unit: 'minute' };
  if (abs < DAY) return { value: whole(ms / HOUR), unit: 'hour' };
  if (abs < 7 * DAY) return { value: whole(ms / DAY), unit: 'day' };
  if (abs < 30 * DAY) return { value: whole(ms / (7 * DAY)), unit: 'week' };
  if (abs < 365 * DAY) {
    return { value: Math.sign(ms) * Math.min(11, Math.trunc(abs / (30 * DAY))), unit: 'month' };
  }
  return { value: whole(ms / (365 * DAY)), unit: 'year' };
}

/** `instant` as words relative to `now` in `locale`: "5 minutes ago", "yesterday", "in 2 hours". */
export function relativeTime(instant: number, now: number, locale: string): string {
  const { value, unit } = relativeUnit(instant - now);
  return relativeTimeFormat(locale).format(value, unit);
}
