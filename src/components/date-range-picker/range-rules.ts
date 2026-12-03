/** The rules of a range of dates: which ranges a DateRangePicker takes, and which days a start locks. Pure. */

import type { CalendarRange } from '../calendar/Calendar';
import { addDays, compareIso, daysBetween, isUnavailable } from '../../internal/date';
import { isRange } from '../../internal/date-props';
import { devWarn } from '../../internal/warn';
import type { DateRangePreset } from './presets';

/** What a range must keep to: its ends in `[min, max]` and available, its length, the days inside. */
export interface RangeRules {
  min?: string | undefined;
  max?: string | undefined;
  isDateUnavailable?: ((date: string) => boolean) | undefined;
  allowsUnavailableInRange: boolean;
  minDays?: number | undefined;
  maxDays?: number | undefined;
}

/** Both empty, or both ranges with the same two ends. */
export function sameRange(a: CalendarRange | null, b: CalendarRange | null): boolean {
  if (a === null || b === null) return a === b;
  return a[0] === b[0] && a[1] === b[1];
}

/** A length of `days` (both ends counted) that is below `minDays` or above `maxDays`. */
function badLength(days: number, { minDays, maxDays }: RangeRules): boolean {
  return (minDays !== undefined && days < minDays) || (maxDays !== undefined && days > maxDays);
}

/**
 * Whether the range (its start not after its end) can be chosen: neither end is unavailable, its length
 * is within `[minDays, maxDays]`, and, unless `allowsUnavailableInRange`, no day between the ends is
 * unavailable.
 */
export function rangeAllowed(range: CalendarRange, rules: RangeRules): boolean {
  const [start, end] = range;
  if (isUnavailable(start, rules) || isUnavailable(end, rules)) return false;
  const days = daysBetween(start, end);
  // NaN: an end that is no date, from which the days inside could not be walked.
  if (Number.isNaN(days) || badLength(days, rules)) return false;
  // With no `isDateUnavailable`, a day between two ends inside `[min, max]` is available: nothing to
  // walk (an end of 9999-12-31 would be millions of days).
  if (rules.allowsUnavailableInRange || !rules.isDateUnavailable) return true;
  for (let day = addDays(start, 1); compareIso(day, end) < 0; day = addDays(day, 1)) {
    if (isUnavailable(day, rules)) return false;
  }
  return true;
}

/** How far one side of the start has been looked at, and the first unavailable day found there. */
interface Side {
  reached: string;
  found: string | null;
}

/**
 * Which days a pending start `start` locks: a day that would end a range too short or too long, or one
 * with an unavailable day between it and the start (unless `allowsUnavailableInRange`). With `restart`,
 * a day before the start is never locked: pressing it starts a new range.
 *
 * Lazy and remembered: each side of the start is looked at one day at a time, from the start, only as
 * far as the farthest day asked so far on that side (a day past `maxDays` is locked before that), and
 * no further once an unavailable day is found, so `isDateUnavailable` is asked about each day at most
 * once per lock.
 */
export function rangeLock(
  rules: RangeRules,
  start: string,
  restart: boolean,
): (date: string) => boolean {
  const after: Side = { reached: start, found: null };
  const before: Side = { reached: start, found: null };
  return (date) => {
    const side = compareIso(date, start);
    if (restart && side < 0) return false;
    const days = daysBetween(start, date);
    // NaN: a date that cannot be read, which no side could be walked to.
    if (Number.isNaN(days)) return false;
    if (badLength(days, rules)) return true;
    if (rules.allowsUnavailableInRange || side === 0) return false;
    const walk = side > 0 ? after : before;
    // A day strictly between the start and `date`, on this side.
    const between = (day: string) => compareIso(day, date) === -side;
    while (walk.found === null) {
      const next = addDays(walk.reached, side);
      if (!between(next)) break;
      walk.reached = next;
      if (isUnavailable(next, rules)) walk.found = next;
    }
    return walk.found !== null && between(walk.found);
  };
}

/** A preset as a DateRangePicker shows it: its label and its range for today. */
export interface ResolvedPreset {
  label: string;
  range: CalendarRange;
}

/**
 * The presets with their ranges for today, in order. One whose function throws, or whose range is not
 * two dates in order, is left out with a warning.
 */
export function resolvePresets(
  presets: readonly DateRangePreset[],
  today: string,
  weekStartsOn: number,
): ResolvedPreset[] {
  const resolved: ResolvedPreset[] = [];
  for (const { label, value } of presets) {
    // Typed as a range or a function, but written by hand, often in plain JavaScript: checked as unknown.
    let range: unknown = value;
    if (typeof value === 'function') {
      try {
        range = value(today, { weekStartsOn });
      } catch {
        devWarn("<DateRangePicker> a preset's value function threw; it is left out.");
        continue;
      }
    }
    if (!isRange(range)) {
      devWarn(
        "<DateRangePicker> a preset's value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.",
      );
      continue;
    }
    resolved.push({ label, range });
  }
  return resolved;
}

/** `minDays` and `maxDays` as they can be used: whole numbers from 1, the first not above the second. */
export function checkedDays(
  minDays: unknown,
  maxDays: unknown,
): { minDays: number | undefined; maxDays: number | undefined } {
  const read = (name: string, value: unknown): number | undefined => {
    if (value === undefined) return undefined;
    if (typeof value === 'number' && Number.isInteger(value) && value >= 1) return value;
    devWarn(`<DateRangePicker> ${name} is a whole number from 1; it is ignored.`);
    return undefined;
  };
  const min = read('minDays', minDays);
  const max = read('maxDays', maxDays);
  if (min !== undefined && max !== undefined && min > max) {
    devWarn('<DateRangePicker> minDays is more than maxDays; both are ignored.');
    return { minDays: undefined, maxDays: undefined };
  }
  return { minDays: min, maxDays: max };
}
