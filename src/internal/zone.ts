/**
 * Instants and wall clocks in an IANA time zone, through `Intl.DateTimeFormat#formatToParts` alone
 * (spec phase 7 §3.4): no date library, no Temporal. No React and no browser globals, so a server
 * component can import it.
 */

import { isIsoDate, toIso } from './date';
import { dateTimeFormat } from './intl';

/** A day and a time of day as people read a clock: 'YYYY-MM-DD' and 'HH:mm:ss'. */
export interface WallClock {
  date: string;
  time: string;
}

const DAY = 86_400_000;
// The latest instant a `Date` holds: past it `Intl` throws.
const MAX_INSTANT = 8.64e15;

const known = new Map<string, boolean>();

/** Whether `zone` is a time zone `Intl` knows. The answer is kept for each string. */
export function isTimeZone(zone: unknown): zone is string {
  if (typeof zone !== 'string') return false;
  let result = known.get(zone);
  if (result === undefined) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
      result = true;
    } catch {
      result = false;
    }
    known.set(zone, result);
  }
  return result;
}

/**
 * The time zone of the machine. It reads the browser, so call it on the client only. 'UTC' when the
 * machine reports none `Intl` knows: ICU says 'Etc/Unknown' when it cannot tell the zone (TZ=XYZ).
 */
export function machineTimeZone(): string {
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return isTimeZone(zone) ? zone : 'UTC';
}

// `Date.UTC` would read years 0 to 99 as 1900 to 1999; `setUTCFullYear` takes the year as written.
function utc(year: number, month: number, day: number, h = 0, m = 0, s = 0): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(h, m, s, 0);
  return date.getTime();
}

interface Wall {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

// The wall clock of an instant, read from the parts. The year is the astronomical one (0 is 1 BC):
// `Intl` writes the year of the era, so without the era a year before 1 would read as a year after.
function wallOf(instant: number, zone: string): Wall | null {
  if (!(Math.abs(instant) <= MAX_INSTANT)) return null;
  const parts = dateTimeFormat('en-US', {
    timeZone: zone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    era: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant);
  const wall: Wall = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  let before = false;
  for (const part of parts) {
    const value = Number(part.value);
    switch (part.type) {
      case 'era':
        before = /^b/i.test(part.value);
        break;
      case 'year':
        wall.year = value;
        break;
      case 'month':
        wall.month = value;
        break;
      case 'day':
        wall.day = value;
        break;
      case 'hour':
        wall.hour = value;
        break;
      case 'minute':
        wall.minute = value;
        break;
      case 'second':
        wall.second = value;
        break;
    }
  }
  if (before) wall.year = 1 - wall.year;
  return wall;
}

// The wall clock of an instant read as if it were UTC, in milliseconds; `null` out of range.
function wallAsUtc(instant: number, zone: string): number | null {
  const wall = wallOf(instant, zone);
  return wall && utc(wall.year, wall.month, wall.day, wall.hour, wall.minute, wall.second);
}

/**
 * The day and the time on the clocks of `zone` at `instant`, or `null` when the instant is not one a
 * `Date` holds or the day falls outside years 1 to 9999 in that zone.
 * Throws a `RangeError` for a zone `Intl` does not know: pass one `isTimeZone` accepts.
 */
export function wallClockOf(instant: number, zone: string): WallClock | null {
  const wall = wallOf(instant, zone);
  if (!wall || wall.year < 1 || wall.year > 9999) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  return {
    date: toIso(wall.year, wall.month, wall.day),
    time: `${two(wall.hour)}:${two(wall.minute)}:${two(wall.second)}`,
  };
}

/**
 * How far the clocks of `zone` are ahead of UTC at `instant`, in milliseconds: positive to the east.
 * `formatToParts` has no milliseconds, so the instant is cut to the second first. `NaN` when the
 * instant is not one a `Date` holds.
 * Throws a `RangeError` for a zone `Intl` does not know: pass one `isTimeZone` accepts.
 */
export function offsetAt(instant: number, zone: string): number {
  const wall = wallAsUtc(instant, zone);
  return wall === null ? Number.NaN : wall - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant a clock of `zone` shows `date` ('YYYY-MM-DD') and `time` ('HH:mm' or 'HH:mm:ss') at.
 * An hour that is shown twice is the first one; an hour that is skipped is moved on by the length of
 * the skip, as `disambiguation: 'compatible'` of Temporal does (spec phase 7 §3.4).
 * Throws a `RangeError` for a zone `Intl` does not know: pass one `isTimeZone` accepts.
 */
export function instantOf(date: string, time: string, zone: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const [hour = 0, minute = 0, second = 0] = time.split(':').map(Number);
  const wall = utc(year, month, day, hour, minute, second);
  // The offsets a day before and a day after are the ones from before and after any change of hour
  // near the wall clock: no zone changes twice in two days.
  const before = offsetAt(wall - DAY, zone);
  const after = offsetAt(wall + DAY, zone);
  const fits = [wall - before, wall - after].filter(
    (candidate) => wallAsUtc(candidate, zone) === wall,
  );
  return fits.length === 0 ? wall - before : Math.min(...fits);
}

/**
 * The day it is now on the clocks of `zone`. It reads the clock, so call it after mounting.
 * Throws a `RangeError` for a zone `Intl` does not know: pass one `isTimeZone` accepts.
 */
export function todayIn(zone: string): string {
  return wallClockOf(Date.now(), zone)?.date ?? '';
}

// ISO 8601 with an offset, and nothing else. Without one, JavaScript would read the text in the zone
// of the machine, and a server in UTC would write a different time from a browser in Hanoi (§3.9).
const DATETIME =
  /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:(Z)|([+-])(\d{2}):(\d{2}))$/;

/** The instant of an ISO 8601 date-time with an offset, or `null` when it is not a real moment. */
export function parseInstant(text: string): number | null {
  const match = DATETIME.exec(text);
  if (!match) return null;
  const [, day, hour, minute, second = '0', fraction = '0', zulu, sign, offsetHour, offsetMinute] =
    match;
  if (!isIsoDate(day)) return null;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return null;
  let offset = 0;
  if (!zulu) {
    if (Number(offsetHour) > 23 || Number(offsetMinute) > 59) return null;
    offset = (Number(offsetHour) * 60 + Number(offsetMinute)) * 60_000 * (sign === '-' ? -1 : 1);
  }
  // The fraction is cut to milliseconds, so the text handed to `Date.parse` is the one form every
  // engine reads the same way.
  const millis = fraction.padEnd(3, '0').slice(0, 3);
  const utcTime = Date.parse(`${day}T${hour}:${minute}:${second.padStart(2, '0')}.${millis}Z`);
  return Number.isNaN(utcTime) ? null : utcTime - offset;
}

/**
 * The calendar day of an instant on the clocks of `zone`; `null` outside years 1 to 9999.
 * Throws a `RangeError` for a zone `Intl` does not know: pass one `isTimeZone` accepts.
 */
export function dayInZone(instant: number, zone: string): string | null {
  return wallClockOf(instant, zone)?.date ?? null;
}

/** `toISOString` of an instant, or `null` when it is not finite or its UTC year is outside 1 to 9999. */
export function toIsoInstant(ms: number): string | null {
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_INSTANT) return null;
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  return year >= 1 && year <= 9999 ? date.toISOString() : null;
}

/**
 * The offset written in an ISO 8601 date-time, in minutes east of UTC ('+07:00' is 420, 'Z' and
 * '-00:00' are 0); `null` for any text `parseInstant` refuses.
 */
export function writtenOffset(text: string): number | null {
  if (parseInstant(text) === null) return null;
  const match = DATETIME.exec(text);
  if (!match || match[6]) return 0;
  const minutes = Number(match[8]) * 60 + Number(match[9]);
  // `|| 0`: '-00:00' must not give -0.
  return (match[7] === '-' ? -minutes : minutes) || 0;
}

/**
 * The day and the time on a clock `minutes` ahead of UTC at `instant`; `null` when the instant is
 * not one a `Date` holds or the day falls outside years 1 to 9999.
 */
export function wallClockAtOffset(instant: number, minutes: number): WallClock | null {
  if (!(Math.abs(instant) <= MAX_INSTANT)) return null;
  const date = new Date(instant + minutes * 60_000);
  const year = date.getUTCFullYear();
  if (Number.isNaN(year) || year < 1 || year > 9999) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  return {
    date: toIso(year, date.getUTCMonth() + 1, date.getUTCDate()),
    time: `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}`,
  };
}
