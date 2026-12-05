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
 * How far from the start the days inside a range are looked at for an unavailable one: 36,525 days,
 * about 100 years. `isDateUnavailable` is not asked about a day further, so a range with an open end
 * (9999-12-31) is judged in milliseconds, not in the seconds that 2.9 million days take.
 */
export const INSIDE_DAYS = 36_525;

/**
 * Whether the range (its start not after its end) can be chosen: neither end is unavailable, its length
 * is within `[minDays, maxDays]`, and, unless `allowsUnavailableInRange`, no day between the ends is
 * unavailable, of the `INSIDE_DAYS` after the start.
 */
export function rangeAllowed(range: CalendarRange, rules: RangeRules): boolean {
  const [start, end] = range;
  if (isUnavailable(start, rules) || isUnavailable(end, rules)) return false;
  const days = daysBetween(start, end);
  // NaN: an end that is no date, from which the days inside could not be walked.
  if (Number.isNaN(days) || badLength(days, rules)) return false;
  // With no `isDateUnavailable`, a day between two ends inside `[min, max]` is available: nothing to
  // walk.
  if (rules.allowsUnavailableInRange || !rules.isDateUnavailable) return true;
  // Counted, not compared: a day past 9999-12-31 is written with five digits.
  let day = start;
  for (let left = Math.min(days - 2, INSIDE_DAYS); left > 0; left -= 1) {
    day = addDays(day, 1);
    if (isUnavailable(day, rules)) return false;
  }
  return true;
}

/**
 * How far one side of the start has been looked at (the day, and how many days from the start), and
 * the first unavailable day found there.
 */
interface Side {
  reached: string;
  steps: number;
  found: string | null;
}

/**
 * Which days a pending start `start` locks: a day that would end a range too short or too long, or one
 * with an unavailable day between it and the start (unless `allowsUnavailableInRange`), of the
 * `INSIDE_DAYS` on that side of the start. With `restart`, a day before the start is never locked:
 * pressing it starts a new range. A start that the rules refuse (they changed while it waited) ends no
 * range: every other day that could end one is locked.
 *
 * Lazy and remembered: each side of the start is looked at one day at a time, from the start, only as
 * far as the farthest day asked so far on that side (a day past `maxDays` is locked before that), and
 * no further once an unavailable day is found, so `isDateUnavailable` is asked about the start once and
 * about each other day at most once per lock.
 */
export function rangeLock(
  rules: RangeRules,
  start: string,
  restart: boolean,
): (date: string) => boolean {
  const after: Side = { reached: start, steps: 0, found: null };
  const before: Side = { reached: start, steps: 0, found: null };
  let startRefused: boolean | undefined;
  return (date) => {
    const side = compareIso(date, start);
    if (restart && side < 0) return false;
    const days = daysBetween(start, date);
    // NaN: a date that cannot be read, which no side could be walked to.
    if (Number.isNaN(days)) return false;
    startRefused ??= isUnavailable(start, rules);
    if (startRefused || badLength(days, rules)) return true;
    if (rules.allowsUnavailableInRange || side === 0) return false;
    const walk = side > 0 ? after : before;
    // A day strictly between the start and `date`, on this side.
    const between = (day: string) => compareIso(day, date) === -side;
    while (walk.found === null && walk.steps < INSIDE_DAYS) {
      const next = addDays(walk.reached, side);
      if (!between(next)) break;
      walk.reached = next;
      walk.steps += 1;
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
 * Who the warnings of `resolvePresets` name: the component the app rendered, and the list it gave, in the words
 * that start each warning.
 */
export interface PresetsOwner {
  /** The list: `<DateRangePicker> presets`. */
  list: string;
  /** The value of one of its presets: `<DateRangePicker> a preset's value`. */
  value: string;
}

/** The presets of a DateRangePicker (`presets`). */
const PICKER_PRESETS: PresetsOwner = {
  list: '<DateRangePicker> presets',
  value: "<DateRangePicker> a preset's value",
};

/**
 * The presets with their ranges for today, in order. An entry that is not a preset (no object with a string
 * `label`: a `null`, an `undefined`), and a preset whose function throws or whose range is not two dates in
 * order, is left out with a warning that names `owner` (a DateRangePicker's `presets` when left out).
 */
export function resolvePresets(
  presets: readonly DateRangePreset[],
  today: string,
  weekStartsOn: number,
  owner: PresetsOwner = PICKER_PRESETS,
): ResolvedPreset[] {
  const resolved: ResolvedPreset[] = [];
  // Typed as presets, but written by hand, often in plain JavaScript (`[cond && preset, …]`): checked as unknown.
  for (const entry of presets as readonly unknown[]) {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      typeof (entry as { label?: unknown }).label !== 'string'
    ) {
      devWarn(
        `${owner.list} has an entry that is not a preset ({ label, value }); it is left out.`,
      );
      continue;
    }
    const { label, value } = entry as DateRangePreset;
    let range: unknown = value;
    if (typeof value === 'function') {
      try {
        range = value(today, { weekStartsOn });
      } catch {
        devWarn(`${owner.value} function threw; it is left out.`);
        continue;
      }
    }
    if (!isRange(range)) {
      devWarn(
        `${owner.value} is not two dates written YYYY-MM-DD, the first not after the second; it is left out.`,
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
