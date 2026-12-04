/** Pure date helpers shared by Calendar and DatePicker (and any future date control). */

import { dateTimeFormat as getFormatter } from './intl';

// The instant of a calendar date at UTC midnight. `Date.UTC(y, …)` would read years 0–99 as
// 1900–1999, and parsing an ISO string would depend on the engine; `setUTCFullYear` takes the year
// as written. Every date is handled in UTC, so no time zone or daylight saving shifts a day.
function utc(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime();
}

// Day 0 of the next month is the last day of this one.
function daysInMonth(year: number, month: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month, 0);
  return date.getUTCDate();
}

function readDate(instant: number): { year: number; month: number; day: number } {
  const date = new Date(instant);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** 'YYYY-MM' of a date, or of a month. */
export function isoMonthOf(iso: string): string {
  return iso.slice(0, 7);
}

/** A real calendar date written 'YYYY-MM-DD', year 0001–9999 ('2026-02-29' is false). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1 || year > 9999) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  return true;
}

/** A month written 'YYYY-MM', year 0001–9999, month 01–12. */
export function isIsoMonth(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  if (year < 1 || year > 9999) return false;
  if (month < 1 || month > 12) return false;
  return true;
}

/** The parts of a valid ISO date, or null when `isIsoDate` is false. */
export function parseIso(iso: string): { year: number; month: number; day: number } | null {
  if (!isIsoDate(iso)) return null;
  return {
    year: Number(iso.slice(0, 4)),
    month: Number(iso.slice(5, 7)),
    day: Number(iso.slice(8, 10)),
  };
}

/** Writes the parts as 'YYYY-MM-DD', zero-padded (year to 4 digits). No validation. */
export function toIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDays(iso: string, days: number): string {
  const parts = parseIso(iso);
  if (!parts) return iso;
  const instant = utc(parts.year, parts.month, parts.day) + days * 86400000;
  const next = readDate(instant);
  return toIso(next.year, next.month, next.day);
}

/** Adds months and keeps the day when it exists; otherwise the last day of the month (31 Jan + 1 → 28/29 Feb). */
export function addMonths(iso: string, months: number): string {
  const parts = parseIso(iso);
  if (!parts) return iso;
  const total = parts.year * 12 + (parts.month - 1) + months;
  const newYear = Math.floor(total / 12);
  const newMonth = (((total % 12) + 12) % 12) + 1;
  const maxDay = daysInMonth(newYear, newMonth);
  const newDay = Math.min(parts.day, maxDay);
  return toIso(newYear, newMonth, newDay);
}

/** addMonths by 12 × years (29 Feb + 1 year → 28 Feb). */
export function addYears(iso: string, years: number): string {
  return addMonths(iso, years * 12);
}

/** -1, 0 or 1. Works on two dates or on two months. */
export function compareIso(a: string, b: string): -1 | 0 | 1 {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** The year and month of a valid 'YYYY-MM', or null when `isIsoMonth` is false. */
function parseIsoMonth(month: string): { year: number; month: number } | null {
  if (!isIsoMonth(month)) return null;
  return { year: Number(month.slice(0, 4)), month: Number(month.slice(5, 7)) };
}

/** Writes the parts as 'YYYY-MM', zero-padded (year to 4 digits). No validation. */
function toIsoMonth(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/**
 * Adds months to a month written 'YYYY-MM'. The result may fall outside years 0001–9999, where it is no
 * month `isIsoMonth` accepts: the caller checks. A month that cannot be read comes back as it is.
 */
export function addMonthsToMonth(month: string, months: number): string {
  const parts = parseIsoMonth(month);
  if (!parts) return month;
  const total = parts.year * 12 + (parts.month - 1) + months;
  return toIsoMonth(Math.floor(total / 12), (((total % 12) + 12) % 12) + 1);
}

/** -1, 0 or 1, for two months written 'YYYY-MM'. */
export function compareMonth(a: string, b: string): -1 | 0 | 1 {
  return compareIso(a, b);
}

/** The first day of the date's month. A date that cannot be read comes back as it is, here and below. */
export function startOfMonth(date: string): string {
  const parts = parseIso(date);
  return parts ? toIso(parts.year, parts.month, 1) : date;
}

/** The last day of the date's month. */
export function endOfMonth(date: string): string {
  const parts = parseIso(date);
  return parts ? toIso(parts.year, parts.month, daysInMonth(parts.year, parts.month)) : date;
}

/** The first day of the date's quarter (1 January, 1 April, 1 July, 1 October). */
export function startOfQuarter(date: string): string {
  const parts = parseIso(date);
  return parts ? toIso(parts.year, parts.month - ((parts.month - 1) % 3), 1) : date;
}

/** The last day of the date's quarter. */
export function endOfQuarter(date: string): string {
  const parts = parseIso(date);
  if (!parts) return date;
  const month = parts.month - ((parts.month - 1) % 3) + 2;
  return toIso(parts.year, month, daysInMonth(parts.year, month));
}

/** 1 January of the date's year. */
export function startOfYear(date: string): string {
  const parts = parseIso(date);
  return parts ? toIso(parts.year, 1, 1) : date;
}

/** 31 December of the date's year. */
export function endOfYear(date: string): string {
  const parts = parseIso(date);
  return parts ? toIso(parts.year, 12, 31) : date;
}

/** The days of the range between two dates, both ends counted, in either order; NaN when one is no date. */
export function daysBetween(a: string, b: string): number {
  const start = parseIso(a);
  const end = parseIso(b);
  if (!start || !end) return Number.NaN;
  const span = utc(end.year, end.month, end.day) - utc(start.year, start.month, start.day);
  return Math.abs(span) / 86400000 + 1;
}

/** `min` when iso is before it, else `max` when iso is after it, else iso. `min` is checked first. */
export function clampIso(iso: string, min?: string, max?: string): string {
  if (min !== undefined && compareIso(iso, min) < 0) return min;
  if (max !== undefined && compareIso(iso, max) > 0) return max;
  return iso;
}

/** What a date control puts out of reach: the days before `min`, after `max`, and the ones marked. */
export interface DateLimits {
  min?: string | undefined;
  max?: string | undefined;
  isDateUnavailable?: ((date: string) => boolean) | undefined;
}

/** Whether the date is before `min`, after `max`, or one that `isDateUnavailable` marks. */
export function isUnavailable(date: string, { min, max, isDateUnavailable }: DateLimits): boolean {
  return (
    (min !== undefined && compareIso(date, min) < 0) ||
    (max !== undefined && compareIso(date, max) > 0) ||
    isDateUnavailable?.(date) === true
  );
}

/** Same year and month. Each side may be a date or a month. */
export function isSameMonth(a: string, b: string): boolean {
  return isoMonthOf(a) === isoMonthOf(b);
}

/** The last date on or before iso whose weekday (0 = Sunday … 6 = Saturday) is weekStartsOn. */
export function startOfWeek(iso: string, weekStartsOn: number): string {
  const parts = parseIso(iso);
  if (!parts) return iso;
  const instant = utc(parts.year, parts.month, parts.day);
  const weekday = new Date(instant).getUTCDay();
  const diff = (weekday - weekStartsOn + 7) % 7;
  return addDays(iso, -diff);
}

/** startOfWeek + 6 days. */
export function endOfWeek(iso: string, weekStartsOn: number): string {
  return addDays(startOfWeek(iso, weekStartsOn), 6);
}

/** 6 rows × 7 cells from startOfWeek(the 1st of the month); `month` is 'YYYY-MM' (a full date uses its month). */
export function monthGrid(
  month: string,
  weekStartsOn: number,
): { date: string; inMonth: boolean }[][] {
  const monthStr = isoMonthOf(month);
  const monthParts = monthStr.split('-');
  const year = Number(monthParts[0]!);
  const monthNum = Number(monthParts[1]!);
  const firstOfMonth = toIso(year, monthNum, 1);
  let cursor = startOfWeek(firstOfMonth, weekStartsOn);
  const rows: { date: string; inMonth: boolean }[][] = [];
  for (let r = 0; r < 6; r++) {
    const row: { date: string; inMonth: boolean }[] = [];
    for (let c = 0; c < 7; c++) {
      row.push({ date: cursor, inMonth: isoMonthOf(cursor) === monthStr });
      cursor = addDays(cursor, 1);
    }
    rows.push(row);
  }
  return rows;
}

// The typed-text form. Some locales default to another calendar (th-TH is Buddhist, fa-IR Persian)
// or to non-Latin digits (ar-EG, bn-BD, mr-IN, ne-NP); the year would then drift when parseDate reads
// it back, and `d` could not read the digits at all. Spec §2 leaves both out of scope, so pin them.
const DEFAULT_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  calendar: 'gregory',
  numberingSystem: 'latn',
};

/** The month's long name and year in the locale ('November 2026'). `month` may be a date. */
export function formatMonthYear(month: string, locale: string): string {
  const monthStr = isoMonthOf(month);
  const monthParts = monthStr.split('-');
  const year = Number(monthParts[0]!);
  const monthNum = Number(monthParts[1]!);
  const options: Intl.DateTimeFormatOptions = {
    month: 'long',
    year: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  };
  return getFormatter(locale, options).format(utc(year, monthNum, 1));
}

/** Seven weekday names starting at weekStartsOn. */
export function weekdayNames(
  locale: string,
  weekStartsOn: number,
  width: 'short' | 'narrow' | 'long',
): string[] {
  const options: Intl.DateTimeFormatOptions = {
    weekday: width,
    calendar: 'gregory',
    timeZone: 'UTC',
  };
  const formatter = getFormatter(locale, options);
  const base = utc(2026, 11, 1);
  const names: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dayIndex = (weekStartsOn + i) % 7;
    names.push(formatter.format(new Date(base + dayIndex * 86400000)));
  }
  return names;
}

/**
 * The date in the locale. Without options: the locale's numeric form with two-digit day and month
 * ({ year: 'numeric', month: '2-digit', day: '2-digit' }), and a four-digit year ('11/14/0050').
 * Options replace those fields. The time zone
 * is always UTC, whatever `options.timeZone` says, so the day never shifts.
 */
export function formatDate(
  iso: string,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const parts = parseIso(iso);
  if (!parts) return iso;
  const finalOptions: Intl.DateTimeFormatOptions = {
    ...(options ?? DEFAULT_DATE_OPTIONS),
    // Pinned after the spread so it holds when `options` is passed: the grid is Gregorian. Digits stay
    // the locale's there (the full-date aria-label); only the typed-text default is Latin.
    calendar: 'gregory',
    timeZone: 'UTC',
  };
  const formatter = getFormatter(locale, finalOptions);
  const instant = utc(parts.year, parts.month, parts.day);
  if (options) return formatter.format(instant);
  // `year: 'numeric'` writes year 50 as "50", which parseDate reads back as 2050, and year 123 as
  // "123", which it refuses: the typed form always has four digits of year, as an ISO date has.
  return formatter
    .formatToParts(instant)
    .map((part) => (part.type === 'year' ? part.value.padStart(4, '0') : part.value))
    .join('');
}

/** The placeholder for typing a date: formatDate's default form with yyyy, mm, dd ('mm/dd/yyyy'). */
export function datePattern(locale: string): string {
  const formatter = getFormatter(locale, { ...DEFAULT_DATE_OPTIONS, timeZone: 'UTC' });
  const parts = formatter.formatToParts(utc(2026, 11, 14));
  return parts
    .map((part) => {
      if (part.type === 'year') return 'yyyy';
      if (part.type === 'month') return 'mm';
      if (part.type === 'day') return 'dd';
      return part.value;
    })
    .join('');
}

/** Reads typed text in the locale's day, month, year order; null when it is not a real date. */
export function parseDate(text: string, locale: string): string | null {
  const formatter = getFormatter(locale, { ...DEFAULT_DATE_OPTIONS, timeZone: 'UTC' });
  const order = formatter
    .formatToParts(utc(2026, 11, 14))
    .filter((part) => part.type === 'day' || part.type === 'month' || part.type === 'year')
    .map((part) => part.type);

  const groups = text.match(/\d+/g);
  if (!groups || groups.length !== 3) return null;

  const values: Record<string, string> = {};
  order.forEach((type, index) => {
    values[type] = groups[index]!;
  });

  const dayStr = values.day;
  const monthStr = values.month;
  const yearStr = values.year;
  if (!dayStr || !monthStr || !yearStr) return null;
  if (dayStr.length < 1 || dayStr.length > 2) return null;
  if (monthStr.length < 1 || monthStr.length > 2) return null;
  if (yearStr.length !== 2 && yearStr.length !== 4) return null;

  const day = Number(dayStr);
  const month = Number(monthStr);
  const year = yearStr.length === 2 ? 2000 + Number(yearStr) : Number(yearStr);
  const iso = toIso(year, month, day);
  if (!isIsoDate(iso)) return null;
  return iso;
}

/** A part of the typed form of a month: its month, its year, or the text around them. */
type MonthPart = { type: 'month' } | { type: 'year' } | { type: 'literal'; value: string };

const monthForms = new Map<string, readonly MonthPart[]>();

/**
 * The typed form of a month in the locale: formatDate's default form of the 1st of the month without
 * its day and one literal next to it, the one after the day, or the one before it when the day is the
 * last of the three numbers ('01/11/2026' → '11/2026', '2026-11-01' → '2026-11', '2026. 11. 01.' →
 * '2026. 11.'). The literals of that numeric form are the same for every date, so the parts are read
 * once per locale and kept; the numbers are written in.
 */
function monthForm(locale: string): readonly MonthPart[] {
  const known = monthForms.get(locale);
  if (known) return known;
  const parts = getFormatter(locale, { ...DEFAULT_DATE_OPTIONS, timeZone: 'UTC' }).formatToParts(
    utc(2026, 11, 1),
  );
  const day = parts.findIndex((part) => part.type === 'day');
  const numbers = parts.filter(
    (part) => part.type === 'day' || part.type === 'month' || part.type === 'year',
  );
  const beside = numbers[numbers.length - 1]?.type === 'day' ? day - 1 : day + 1;
  const form = parts.flatMap((part, index): MonthPart[] => {
    if (part.type === 'month' || part.type === 'year') return [{ type: part.type }];
    if (index === day || (index === beside && part.type === 'literal')) return [];
    return [{ type: 'literal', value: part.value }];
  });
  monthForms.set(locale, form);
  return form;
}

/**
 * A month written 'YYYY-MM' in the locale's typed form ('11/2026', '2026-11', '11.2026'), with a
 * four-digit year as formatDate writes it. A month that cannot be read comes back as it is.
 */
export function formatMonth(month: string, locale: string): string {
  if (!isIsoMonth(month)) return month;
  return monthForm(locale)
    .map((part) => {
      if (part.type === 'year') return month.slice(0, 4);
      if (part.type === 'month') return month.slice(5, 7);
      return part.value;
    })
    .join('');
}

/** The placeholder for typing a month: formatMonth's form with mm and yyyy ('mm/yyyy'). */
export function monthPattern(locale: string): string {
  return monthForm(locale)
    .map((part) => {
      if (part.type === 'year') return 'yyyy';
      if (part.type === 'month') return 'mm';
      return part.value;
    })
    .join('');
}

/**
 * Reads typed text as a month: exactly two runs of digits, in the order of the locale's typed form,
 * whatever is between them; a month of 1 or 2 digits, a year of 4 digits or of 2 (2000 + n). Null
 * when it is not a month 0001-01 to 9999-12.
 */
export function parseMonth(text: string, locale: string): string | null {
  const groups = text.match(/\d+/g);
  if (!groups || groups.length !== 2) return null;
  const form = monthForm(locale);
  const yearFirst =
    form.findIndex((part) => part.type === 'year') <
    form.findIndex((part) => part.type === 'month');
  const monthStr = yearFirst ? groups[1]! : groups[0]!;
  const yearStr = yearFirst ? groups[0]! : groups[1]!;
  if (monthStr.length > 2) return null;
  if (yearStr.length !== 2 && yearStr.length !== 4) return null;
  const year = yearStr.length === 2 ? 2000 + Number(yearStr) : Number(yearStr);
  const iso = toIsoMonth(year, Number(monthStr));
  return isIsoMonth(iso) ? iso : null;
}

/** A part of the typed form of a date: its day, its month, its year, or the text around them. */
type DatePart = { type: 'day' | 'month' | 'year' } | { type: 'literal'; value: string };

const shortForms = new Map<string, { full: readonly DatePart[]; short: readonly DatePart[] }>();

/**
 * The forms of `formatShortDate` in the locale, from formatDate's default form of 2026-11-01: `full` is every
 * part; `short` has no year. When the year is the last of the three numbers, the literal before it goes with it,
 * and so does every part after it ('01/11/2026' → '01/11', '01.11.2026 г.' → '01.11'); else the literal right
 * after it does ('2026-11-01' → '11-01', '2026. 11. 01.' → '11. 01.'). The literals of that numeric form are
 * the same for every date, so the parts are read once per locale and kept; the numbers are written in.
 */
function shortForm(locale: string) {
  const known = shortForms.get(locale);
  if (known) return known;
  const full = getFormatter(locale, { ...DEFAULT_DATE_OPTIONS, timeZone: 'UTC' })
    .formatToParts(utc(2026, 11, 1))
    .map((part): DatePart =>
      part.type === 'day' || part.type === 'month' || part.type === 'year'
        ? { type: part.type }
        : { type: 'literal', value: part.value },
    );
  const year = full.findIndex((part) => part.type === 'year');
  const numbers = full.filter((part) => part.type !== 'literal');
  let short: readonly DatePart[] = full;
  if (year >= 0 && numbers[numbers.length - 1]?.type === 'year') {
    short = full.slice(0, full[year - 1]?.type === 'literal' ? year - 1 : year);
  } else if (year >= 0) {
    short = full.filter(
      (part, index) => index !== year && !(index === year + 1 && part.type === 'literal'),
    );
  }
  const form = { full, short };
  shortForms.set(locale, form);
  return form;
}

/**
 * A date in the locale's typed form, short: two-digit day and month, and the year as its last two digits
 * (`withYear`) or not at all ('01/11/26' or '01/11', '26-11-01' or '11-01'). For a field that says a range in
 * little room; it is not read back. A date that cannot be read comes back as it is.
 */
export function formatShortDate(iso: string, locale: string, withYear: boolean): string {
  if (!isIsoDate(iso)) return iso;
  const form = shortForm(locale);
  return (withYear ? form.full : form.short)
    .map((part) => {
      if (part.type === 'literal') return part.value;
      if (part.type === 'year') return iso.slice(2, 4);
      return part.type === 'month' ? iso.slice(5, 7) : iso.slice(8, 10);
    })
    .join('');
}

/** The month's name on its own in the locale ('Tháng 9', 'Sep', '9月'). */
export function monthShortName(month: string, locale: string): string {
  const parts = parseIsoMonth(month);
  if (!parts) return month;
  const options: Intl.DateTimeFormatOptions = {
    month: 'short',
    calendar: 'gregory',
    timeZone: 'UTC',
  };
  return getFormatter(locale, options).format(utc(parts.year, parts.month, 1));
}

/** Today on the user's machine (local time, not UTC), as 'YYYY-MM-DD'. */
export function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
