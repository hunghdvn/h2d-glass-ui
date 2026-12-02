/** The date props of Calendar and DatePicker, read the same way, with warnings that name them. */

import { compareIso, isIsoDate, isIsoMonth } from './date';
import { compareTime, isIsoTime } from './time';
import { devWarn } from './warn';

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
 * `min` and `max` as they can be used. A value that cannot be read is left out, so a typo shows a
 * control without that limit, not none; `min` after `max` is a mistake, and both are left out.
 */
export function checkedLimits(
  component: string,
  minProp: string | undefined,
  maxProp: string | undefined,
  kind: 'date' | 'time' = 'date',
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
  const min = checkedIso(component, 'min', minProp);
  const max = checkedIso(component, 'max', maxProp);
  if (min !== undefined && max !== undefined && compareIso(min, max) > 0) {
    devWarn(`${component}: min (${min}) is after max (${max}); both are ignored.`);
    return { min: undefined, max: undefined };
  }
  return { min, max };
}
