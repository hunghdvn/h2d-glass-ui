/**
 * Wall-clock times as strings: 'HH:mm' or 'HH:mm:ss', hours 00 to 23. No `Date`, no time zone: the
 * text a control shows and reads is written with `Intl.DateTimeFormat` on a fixed UTC day.
 */

import { dateTimeFormat } from './intl';

export type HourCycle = 'h12' | 'h23';
export type TimePrecision = 'minute' | 'second';

export interface TimeOptions {
  hourCycle: HourCycle;
  precision: TimePrecision;
}

const ISO_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const DAY_START = Date.UTC(2026, 0, 1);

/** True for a string written 'HH:mm' or 'HH:mm:ss' with hours 00 to 23. */
export function isIsoTime(value: unknown): value is string {
  return typeof value === 'string' && ISO_TIME.test(value);
}

/** The seconds since midnight of a valid time. */
export function timeToSeconds(time: string): number {
  return (
    Number(time.slice(0, 2)) * 3600 +
    Number(time.slice(3, 5)) * 60 +
    (time.length > 5 ? Number(time.slice(6, 8)) : 0)
  );
}

function two(n: number): string {
  return String(n).padStart(2, '0');
}

/** The time of a second of the day, written with seconds only for `precision: 'second'`. */
export function secondsToTime(seconds: number, precision: TimePrecision): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return precision === 'second' ? `${two(h)}:${two(m)}:${two(s)}` : `${two(h)}:${two(m)}`;
}

/** Orders two valid times by the second, so '08:30' equals '08:30:00'. */
export function compareTime(a: string, b: string): -1 | 0 | 1 {
  const x = timeToSeconds(a);
  const y = timeToSeconds(b);
  if (x < y) return -1;
  if (x > y) return 1;
  return 0;
}

/** The time without a zero seconds part: '08:30:00' becomes '08:30'. */
export function canonicalTime(time: string): string {
  return time.length === 8 && time.endsWith(':00') ? time.slice(0, 5) : time;
}

/** `given`, else the hour cycle of the locale: h11 counts as h12, h24 and unknown as h23. */
export function hourCycleOf(locale: string, given?: HourCycle): HourCycle {
  if (given !== undefined) return given;
  const cycle = dateTimeFormat(locale, { hour: 'numeric', timeZone: 'UTC' }).resolvedOptions()
    .hourCycle;
  return cycle === 'h12' || cycle === 'h11' ? 'h12' : 'h23';
}

function formatter(
  locale: string,
  hourCycle: HourCycle,
  precision: TimePrecision,
): Intl.DateTimeFormat {
  return dateTimeFormat(locale, {
    hour: hourCycle === 'h23' ? '2-digit' : 'numeric',
    minute: '2-digit',
    second: precision === 'second' ? '2-digit' : undefined,
    hourCycle,
    timeZone: 'UTC',
    calendar: 'gregory',
    numberingSystem: 'latn',
  });
}

function instantOf(time: string): number {
  return DAY_START + timeToSeconds(time) * 1000;
}

/** The text of a time in the locale, for example '14:30', '2:30 PM', '午後2:30'. */
export function formatTime(time: string, locale: string, options: TimeOptions): string {
  return formatter(locale, options.hourCycle, options.precision).format(instantOf(time));
}

/** A time as the clock part (hours and minutes) and the day period, for a list row. */
export function timeParts(
  time: string,
  locale: string,
  hourCycle: HourCycle,
): { clock: string; period: string | null; periodFirst: boolean } {
  const parts = formatter(locale, hourCycle, 'minute').formatToParts(instantOf(time));
  const first = parts.findIndex((p) => p.type === 'hour');
  const last = parts.findIndex((p) => p.type === 'minute');
  const periodAt = parts.findIndex((p) => p.type === 'dayPeriod');
  return {
    clock: parts
      .slice(first, last + 1)
      .map((p) => p.value)
      .join(''),
    period: periodAt < 0 ? null : (parts[periodAt]?.value ?? null),
    periodFirst: periodAt >= 0 && periodAt < first,
  };
}

/** The shape to type, from the text of 00:00: 'hh:mm', 'hh:mm AM', 'hh h mm'. */
export function timePattern(locale: string, options: TimeOptions): string {
  const names = ['hh', 'mm', 'ss'];
  let i = 0;
  return formatTime('00:00:00', locale, options).replace(/\d+/gu, () => names[i++] ?? 'ss');
}

function lowerCase(text: string, locale: string): string {
  try {
    return text.toLocaleLowerCase(locale);
  } catch {
    return text.toLowerCase();
  }
}

function lower(text: string, locale: string): string {
  return lowerCase(text.replace(/\s+/gu, ' ').trim(), locale);
}

interface PeriodWord {
  word: string;
  /** The hours of the day (0 to 23) the word can mark. */
  hours: ReadonlySet<number>;
}

const AM_HOURS = Array.from({ length: 12 }, (_, h) => h);
const PM_HOURS = AM_HOURS.map((h) => h + 12);
const periodCache = new Map<string, PeriodWord[]>();

/**
 * The words that mark a day period, each with the hours it covers: the locale's own, those of its
 * flexible periods ('at night' covers hours on both sides of midnight), then the ones every locale
 * accepts. A word met twice covers the hours of both.
 */
function periodWords(locale: string): PeriodWord[] {
  const known = periodCache.get(locale);
  if (known) return known;
  const byWord = new Map<string, Set<number>>();
  const add = (raw: string, hours: readonly number[]) => {
    const word = lower(raw, locale);
    if (word === '') return;
    const set = byWord.get(word) ?? new Set<number>();
    for (const h of hours) set.add(h);
    byWord.set(word, set);
  };
  for (const [time, hours] of [
    ['01:00', AM_HOURS],
    ['13:00', PM_HOURS],
  ] as const) {
    const part = formatter(locale, 'h12', 'minute')
      .formatToParts(instantOf(time))
      .find((p) => p.type === 'dayPeriod');
    if (part) add(part.value, hours);
  }
  // Some engines write the period of a full time in other words than the period on its own
  // ('PM' against '오후' in ko-KR); people type the second. It changes with the hour ('새벽', '오전').
  const alone = dateTimeFormat(locale, {
    dayPeriod: 'short',
    timeZone: 'UTC',
    numberingSystem: 'latn',
  });
  const sampled = new Map<string, number[]>();
  for (let hour = 0; hour < 24; hour += 1) {
    const part = alone
      .formatToParts(instantOf(`${String(hour).padStart(2, '0')}:30`))
      .find((p) => p.type === 'dayPeriod');
    if (!part) continue;
    const word = lower(part.value, locale);
    sampled.set(word, [...(sampled.get(word) ?? []), hour]);
  }
  for (const [word, hours] of sampled) {
    // A word that is an AM or PM word in all but name means its whole half-day: one seen only before
    // noon that reaches 11 ('오전' is written for 6 to 11, read for 12:10 and 1:30 too), one seen only
    // from noon on that reaches 13. The others keep the hours they were seen at, so a typed
    // '1:30 at night' is never 13:30 and '11:30 noon' is no time: 'at night', 'in the evening', a
    // word written only at noon ('noon', '中午', '정오'), and any word that crosses noon or midnight
    // ('밤').
    if (hours.every((h) => h < 12) && hours.includes(11)) add(word, AM_HOURS);
    else if (hours.every((h) => h >= 12) && hours.includes(13)) add(word, PM_HOURS);
    else add(word, hours);
  }
  for (const word of ['a.m.', 'am', 'a']) add(word, AM_HOURS);
  for (const word of ['p.m.', 'pm', 'p']) add(word, PM_HOURS);
  const words = [...byWord].map(([word, hours]) => ({ word, hours }));
  words.sort((x, y) => y.word.length - x.word.length);
  periodCache.set(locale, words);
  return words;
}

interface Clock {
  h: number;
  m: number;
  s: number;
}

/** The hour, minute and second of the number part of a text, or null when it has no such shape. */
function clockNumbers(text: string): Clock | null {
  let h: string | undefined;
  let m: string | undefined;
  let s: string | undefined;
  if (/^\d{1,6}$/u.test(text)) {
    const n = text.length;
    if (n === 5) return null;
    if (n <= 2) h = text;
    else if (n <= 4) [h, m] = [text.slice(0, n - 2), text.slice(n - 2)];
    else [h, m, s] = [text.slice(0, 2), text.slice(2, 4), text.slice(4)];
  } else {
    const grouped = /^(\d{1,2})(?:\s?[:.h]\s?|\s)(\d{2})(?:(?:\s?[:.h]\s?|\s)(\d{2}))?$/u.exec(
      text,
    );
    const hourOnly = /^(\d{1,2})\s?h$/u.exec(text);
    if (grouped) [, h, m, s] = grouped;
    else if (hourOnly) h = hourOnly[1];
    else return null;
  }
  const clock = { h: Number(h), m: Number(m ?? 0), s: Number(s ?? 0) };
  return clock.m > 59 || clock.s > 59 ? null : clock;
}

/** The clock on 24 hours: 0 to 23 without a day period, 1 to 12 with one. */
function onDay(clock: Clock | null, hours: ReadonlySet<number> | null): Clock | null {
  if (!clock) return null;
  if (hours === null) return clock.h <= 23 ? clock : null;
  const h = hourIn(clock.h, hours);
  return h === null ? null : { ...clock, h };
}

/** The hour on 24 hours of a 12-hour clock's hour that the set holds; null unless exactly one is in it. */
function hourIn(h12: number, hours: ReadonlySet<number>): number | null {
  if (h12 < 1 || h12 > 12) return null;
  const am = h12 % 12;
  const inAm = hours.has(am);
  const inPm = hours.has(am + 12);
  if (inAm === inPm) return null;
  return inAm ? am : am + 12;
}

/** A literal part of a formatted time as a pattern: its spaces optional, its other characters as written. */
function literalPattern(text: string, locale: string): string {
  return lowerCase(text.replace(/\s+/gu, ' '), locale)
    .split(' ')
    .map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/gu, '\\$&'))
    .join('\\s*');
}

type ShapeGroup = 'hour' | 'minute' | 'second' | 'dayPeriod';

interface Shape {
  pattern: RegExp;
  groups: ShapeGroup[];
  hourCycle: HourCycle;
}

const shapeCache = new Map<string, Shape[]>();

/**
 * The shapes of the text `formatTime` writes at a locale, one per hour cycle and precision: the
 * numbers and the day period as groups, and the words between them as the locale writes them
 * ('14 h 30 min 15 s', 'ŋdi ga 2:30', '2:30 ч. pm').
 */
function shapesOf(locale: string): Shape[] {
  const known = shapeCache.get(locale);
  if (known) return known;
  const made: Shape[] = [];
  for (const hourCycle of ['h23', 'h12'] as const) {
    for (const precision of ['second', 'minute'] as const) {
      let source = '';
      const groups: ShapeGroup[] = [];
      for (const part of formatter(locale, hourCycle, precision).formatToParts(DAY_START)) {
        if (part.type === 'dayPeriod') {
          source += '(\\D+?)';
          groups.push(part.type);
        } else if (part.type === 'hour' || part.type === 'minute' || part.type === 'second') {
          source += part.type === 'hour' ? '(\\d{1,2})' : '(\\d{2})';
          groups.push(part.type);
        } else {
          source += literalPattern(part.value, locale);
        }
      }
      made.push({ pattern: new RegExp(`^${source}$`, 'u'), groups, hourCycle });
    }
  }
  shapeCache.set(locale, made);
  return made;
}

/**
 * The hour on 24 hours of a 12-hour clock and its day-period word: the one the locale writes with
 * that word (a word can change with the time of day, as 'in the evening' does), else the one an AM
 * or PM word says.
 */
function hourOfPeriod(clock: Clock, word: string, locale: string): number | null {
  if (clock.h < 1 || clock.h > 12) return null;
  for (const h of [clock.h % 12, (clock.h % 12) + 12]) {
    const period = formatter(locale, 'h12', 'second')
      .formatToParts(DAY_START + (h * 3600 + clock.m * 60 + clock.s) * 1000)
      .find((p) => p.type === 'dayPeriod');
    if (period && lower(period.value, locale) === word) return h;
  }
  const known = periodWords(locale).find((w) => w.word === word);
  return known ? hourIn(clock.h, known.hours) : null;
}

/** The clock of a text written in one of the locale's own shapes, or null when it has none of them. */
function readShape(plain: string, locale: string): Clock | null {
  for (const { pattern, groups, hourCycle } of shapesOf(locale)) {
    const match = pattern.exec(plain);
    if (!match) continue;
    const clock: Clock = { h: 0, m: 0, s: 0 };
    let word: string | null = null;
    for (const [i, group] of groups.entries()) {
      const value = match[i + 1] ?? '';
      if (group === 'dayPeriod') word = value.trim();
      else clock[group === 'hour' ? 'h' : group === 'minute' ? 'm' : 's'] = Number(value);
    }
    if (clock.m > 59 || clock.s > 59) continue;
    // A 24-hour text says the hour by itself, whatever word it carries.
    if (hourCycle === 'h23' || word === null) {
      if (clock.h <= 23) return clock;
      continue;
    }
    const h = hourOfPeriod(clock, word, locale);
    if (h !== null) return { ...clock, h };
  }
  return null;
}

/**
 * The time a text means, or null when it cannot be read. Reads the text `formatTime` writes at any
 * locale, its words included, and the short forms people type: '1430', '14h30', '2:30p', '9'.
 */
export function parseTime(
  text: string,
  locale: string,
  options: { precision: TimePrecision },
): string | null {
  const plain = lower(text, locale);
  if (plain === '') return null;
  let found = onDay(clockNumbers(plain), null);
  if (!found) {
    for (const { word, hours } of periodWords(locale)) {
      let rest: string | null = null;
      if (plain.startsWith(word)) rest = plain.slice(word.length).trim();
      else if (plain.endsWith(word)) rest = plain.slice(0, plain.length - word.length).trim();
      if (rest === null) continue;
      found = onDay(clockNumbers(rest), hours);
      if (found) break;
    }
  }
  // The locale's own words around the numbers ('min', 'ч.', 'ga') are read by its own shapes.
  if (!found) found = readShape(plain, locale);
  if (!found) return null;
  const seconds = found.h * 3600 + found.m * 60 + (options.precision === 'second' ? found.s : 0);
  return secondsToTime(seconds, options.precision);
}

/** The times of a day every `step` minutes from `min` (up to a whole minute) to `max`, both in. */
export function timeSlots(options: {
  step: number;
  min?: string | undefined;
  max?: string | undefined;
}): string[] {
  const step = Number.isFinite(options.step) && options.step >= 1 ? Math.floor(options.step) : 30;
  const start = options.min === undefined ? 0 : Math.ceil(timeToSeconds(options.min) / 60);
  const end = options.max === undefined ? 1439 : Math.floor(timeToSeconds(options.max) / 60);
  const slots: string[] = [];
  for (let m = start; m <= end; m += step) slots.push(secondsToTime(m * 60, 'minute'));
  return slots;
}

/** The index of the slot closest to the time, the earlier one on a tie; -1 for no slots. */
export function nearestSlot(slots: readonly string[], time: string): number {
  const target = timeToSeconds(time);
  let best = -1;
  let bestDistance = Infinity;
  slots.forEach((slot, i) => {
    const distance = Math.abs(timeToSeconds(slot) - target);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}

/** What a time control puts out of reach: times before `min`, after `max`, and the ones marked. */
export interface TimeLimits {
  min?: string | undefined;
  max?: string | undefined;
  isTimeUnavailable?: ((time: string) => boolean) | undefined;
}

export function isTimeUnavailableIn(time: string, limits: TimeLimits): boolean {
  if (limits.min !== undefined && compareTime(time, limits.min) < 0) return true;
  if (limits.max !== undefined && compareTime(time, limits.max) > 0) return true;
  return limits.isTimeUnavailable?.(time) === true;
}
