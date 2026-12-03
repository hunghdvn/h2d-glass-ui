/** The props of the date, time and date-time controls (a day, a time of day, an instant), read the same way, with warnings that name them. */

import type { CalendarRange } from '../components/calendar/Calendar';
import { compareIso, isIsoDate, isIsoMonth } from './date';
import { compareTime, isIsoTime } from './time';
import type { HourCycle, TimePrecision } from './time';
import { devWarn } from './warn';
import { parseInstant, toIsoInstant } from './zone';

/**
 * `value` as it is, or undefined with a warning that names the component and the prop when it is not
 * a date written 'YYYY-MM-DD' (or, for `kind: 'month'`, a month written 'YYYY-MM').
 */
export function checkedIso(
  component: string,
  name: string,
  value: string | null | undefined,
  kind: 'date' | 'month' = 'date',
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (kind === 'date' ? isIsoDate(value) : isIsoMonth(value)) return value;
  devWarn(
    `${component}: ${name} "${String(value)}" is not ${
      kind === 'date' ? 'a date written YYYY-MM-DD' : 'a month written YYYY-MM'
    }; it is ignored.`,
  );
  return undefined;
}

/** Two dates written 'YYYY-MM-DD', the first not after the second. */
export function isRange(value: unknown): value is CalendarRange {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isIsoDate(value[0]) &&
    isIsoDate(value[1]) &&
    compareIso(value[0], value[1]) <= 0
  );
}

/**
 * `value` as it is, or undefined with a warning when it is not two dates written 'YYYY-MM-DD', the first
 * not after the second. Calendar keeps its own check, which puts the two ends in order.
 */
export function checkedRange(
  component: string,
  name: string,
  value: unknown,
): CalendarRange | undefined {
  if (value === undefined || value === null) return undefined;
  if (isRange(value)) return value;
  devWarn(
    `<${component}> ${name} is not two dates written YYYY-MM-DD, the first not after the second; it is ignored.`,
  );
  return undefined;
}

/** `value` as it is, or undefined with a warning when it is not a time written HH:mm or HH:mm:ss. */
export function checkedTime(
  component: string,
  name: string,
  value: string | null | undefined,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (isIsoTime(value)) return value;
  devWarn(`<${component}> ${name} is not a time written HH:mm or HH:mm:ss; it is ignored.`);
  return undefined;
}

/**
 * `value` as it is, or undefined with a warning when it is not an instant: an ISO 8601 date-time with an
 * offset (Z or +hh:mm) that a Date holds, in UTC years 1 to 9999.
 */
export function checkedInstant(
  component: string,
  name: string,
  value: string | null | undefined,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  const instant = typeof value === 'string' ? parseInstant(value) : null;
  if (instant !== null && toIsoInstant(instant) !== null) return value;
  devWarn(
    `<${component}> ${name} is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.`,
  );
  return undefined;
}

/**
 * The `step`, `precision` and `hourCycle` of a picker of times, checked in that order: one that makes
 * no sense is replaced by its default, with a warning that says which. `hourCycle` undefined is the
 * one of the locale.
 */
export function checkedTimeOptions(
  component: string,
  given: { step: number; hourCycle: unknown; precision: unknown },
): { step: number; hourCycle: HourCycle | undefined; precision: TimePrecision } {
  let step = 30;
  if (Number.isInteger(given.step) && given.step >= 1 && given.step <= 1440) step = given.step;
  else devWarn(`<${component}> step is a whole number of minutes from 1 to 1440; 30 is used.`);
  let precision: TimePrecision = 'minute';
  if (given.precision === 'second' || given.precision === 'minute') precision = given.precision;
  else devWarn(`<${component}> precision is 'minute' or 'second'; 'minute' is used.`);
  let hourCycle: HourCycle | undefined;
  if (given.hourCycle === undefined || given.hourCycle === 'h12' || given.hourCycle === 'h23') {
    hourCycle = given.hourCycle;
  } else {
    devWarn(`<${component}> hourCycle is 'h12' or 'h23'; the one of the locale is used.`);
  }
  return { step, hourCycle, precision };
}

/**
 * `min` and `max` as they can be used. A value that cannot be read is left out, so a typo shows a
 * control without that limit, not none; `min` after `max` is a mistake, and both are left out. Months
 * are read and warned about with the words of dates.
 */
export function checkedLimits(
  component: string,
  minProp: string | undefined,
  maxProp: string | undefined,
  kind: 'date' | 'month' | 'time' | 'instant' = 'date',
): { min: string | undefined; max: string | undefined } {
  if (kind === 'time') {
    const min = checkedTime(component, 'min', minProp);
    const max = checkedTime(component, 'max', maxProp);
    if (min !== undefined && max !== undefined && compareTime(min, max) > 0) {
      devWarn(
        `<${component}> min is after max; both are ignored. A range that passes midnight is not supported.`,
      );
      return { min: undefined, max: undefined };
    }
    return { min, max };
  }
  if (kind === 'instant') {
    const min = checkedInstant(component, 'min', minProp);
    const max = checkedInstant(component, 'max', maxProp);
    if (min !== undefined && max !== undefined && parseInstant(min)! > parseInstant(max)!) {
      devWarn(`<${component}> min is after max; both are ignored.`);
      return { min: undefined, max: undefined };
    }
    return { min, max };
  }
  const min = checkedIso(component, 'min', minProp, kind);
  const max = checkedIso(component, 'max', maxProp, kind);
  if (min !== undefined && max !== undefined && compareIso(min, max) > 0) {
    devWarn(`${component}: min (${min}) is after max (${max}); both are ignored.`);
    return { min: undefined, max: undefined };
  }
  return { min, max };
}
