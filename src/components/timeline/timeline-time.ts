/**
 * The time of a Timeline item and the words for it (spec phase 8 §3.4). A `time` is an ISO date or
 * an ISO date-time with an offset. No React and no browser globals, so a server component can import
 * it; it never warns (the component does).
 */

import { addDays, compareIso, daysBetween, formatDate, isIsoDate } from '../../internal/date';
import { formatTime, hourCycleOf } from '../../internal/time';
import { relativeTime } from '../../internal/relative-time';
import {
  parseInstant,
  toIsoInstant,
  wallClockAtOffset,
  wallClockOf,
  writtenOffset,
  type WallClock,
} from '../../internal/zone';

export type TimelineTime =
  { kind: 'date'; day: string } | { kind: 'instant'; instant: number; offset: number };

export type TimelineTimeFormat = 'time' | 'date' | 'datetime' | 'relative';

export interface TimeWordsOptions {
  format: TimelineTimeFormat;
  groupBy: 'none' | 'day' | 'month';
  upcoming: boolean;
  zone: string | undefined;
  now: number | undefined;
  /**
   * The day of `now` that the day groups use, from which a relative time counts its days. Without
   * it a relative time counts whole days of elapsed time.
   */
  today: string | undefined;
  locale: string;
  separator: string;
}

export interface TimeWords {
  text: string;
  /** Set together with `day` when the text has both, so a `gutter` can draw two lines. */
  clock: string | null;
  day: string | null;
}

// Numbering stays Latin in the weekday line, as in every other date and time text of the library.
const WEEKDAY: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  numberingSystem: 'latn',
};
const WEEKDAY_YEAR: Intl.DateTimeFormatOptions = { ...WEEKDAY, year: 'numeric' };

/** The time a `time` string says, or `null` when it is neither an ISO date nor a real moment. */
export function readTime(text: unknown): TimelineTime | null {
  if (typeof text !== 'string') return null;
  if (isIsoDate(text)) return { kind: 'date', day: text };
  const instant = parseInstant(text);
  if (instant === null || toIsoInstant(instant) === null) return null;
  const offset = writtenOffset(text);
  return offset === null ? null : { kind: 'instant', instant, offset };
}

function wallOf(time: Extract<TimelineTime, { kind: 'instant' }>, zone: string | undefined) {
  return zone === undefined
    ? wallClockAtOffset(time.instant, time.offset)
    : wallClockOf(time.instant, zone);
}

/**
 * The calendar day of a time: a date is its own day; an instant is read on the clocks of `zone`, or
 * of its written offset when there is no zone yet.
 */
export function dayOf(time: TimelineTime, zone: string | undefined): string | null {
  return time.kind === 'date' ? time.day : (wallOf(time, zone)?.date ?? null);
}

function clockOf(wall: WallClock, locale: string): string {
  return formatTime(wall.time, locale, { hourCycle: hourCycleOf(locale), precision: 'minute' });
}

/** The default `timeFormat` for a `groupBy`. */
export function defaultTimeFormat(groupBy: 'none' | 'day' | 'month'): TimelineTimeFormat {
  return groupBy === 'day' ? 'time' : 'datetime';
}

/** The words of a time for its `timeFormat`, and the parts a `gutter` draws on two lines. */
export function timeWords(time: TimelineTime, options: TimeWordsOptions): TimeWords {
  const { format, groupBy, upcoming, zone, now, today, locale, separator } = options;
  if (time.kind === 'date') {
    if (upcoming) {
      return { text: formatDate(time.day, locale, WEEKDAY), clock: null, day: null };
    }
    if (format === 'time' && groupBy === 'day') return { text: '', clock: null, day: null };
    return { text: formatDate(time.day, locale), clock: null, day: null };
  }
  const wall = wallOf(time, zone);
  if (!wall) return { text: '', clock: null, day: null };
  const clock = clockOf(wall, locale);
  if (upcoming) {
    const day = formatDate(wall.date, locale, WEEKDAY);
    return { text: day + separator + clock, clock, day };
  }
  if (format === 'time') return { text: clock, clock, day: null };
  const day = formatDate(wall.date, locale);
  if (format === 'date') return { text: day, clock: null, day: null };
  if (format === 'relative' && now !== undefined) {
    // Days on the calendar of the groups (spec phase 8 §3.4), so an item under the group of the
    // day before yesterday never reads "yesterday".
    const days =
      today === undefined
        ? undefined
        : compareIso(wall.date, today) * (daysBetween(today, wall.date) - 1);
    return { text: relativeTime(time.instant, now, locale, days), clock: null, day: null };
  }
  return { text: day + separator + clock, clock, day };
}

/** The full text for the `title` attribute: the weekday, the date and the time. */
export function timeTitle(time: TimelineTime, zone: string | undefined, locale: string): string {
  if (time.kind === 'date') return formatDate(time.day, locale);
  const wall = wallOf(time, zone);
  if (!wall) return '';
  return formatDate(wall.date, locale, WEEKDAY_YEAR) + ' ' + clockOf(wall, locale);
}

/** The label of a day group: "Today", "Yesterday", "Tomorrow", or the date. */
export function dayLabel(
  day: string,
  today: string | undefined,
  labels: { today: string; yesterday: string; tomorrow: string },
  locale: string,
): string {
  if (today !== undefined) {
    if (day === today) return labels.today;
    if (day === addDays(today, -1)) return labels.yesterday;
    if (day === addDays(today, 1)) return labels.tomorrow;
  }
  return formatDate(day, locale);
}
