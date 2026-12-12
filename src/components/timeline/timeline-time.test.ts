import { describe, expect, it } from 'vitest';
import {
  dayLabel,
  dayOf,
  defaultTimeFormat,
  readTime,
  timeTitle,
  timeWords,
  type TimelineTime,
  type TimelineTimeFormat,
} from './timeline-time';

const ZONE = 'Asia/Ho_Chi_Minh';
const NOW = Date.parse('2026-11-14T12:00:00+07:00');
const I = readTime('2026-11-14T10:42:00+07:00')!;
const U = readTime('2026-11-16T14:30:00+07:00')!;
const D = readTime('2021-03-03')!;
const VI = { today: 'Hôm nay', yesterday: 'Hôm qua', tomorrow: 'Ngày mai' };
const words = (time: TimelineTime, format: TimelineTimeFormat, locale: string, more = {}) =>
  timeWords(time, {
    format,
    groupBy: 'none',
    upcoming: false,
    zone: ZONE,
    now: NOW,
    today: undefined,
    locale,
    separator: ' · ',
    ...more,
  });

describe('readTime', () => {
  it('reads a date, an instant with its written offset, and nothing else', () => {
    expect(D).toEqual({ kind: 'date', day: '2021-03-03' });
    expect(I).toEqual({
      kind: 'instant',
      instant: Date.parse('2026-11-14T03:42:00Z'),
      offset: 420,
    });
    expect(readTime('2026-11-14T03:42:00Z')).toEqual({
      kind: 'instant',
      instant: Date.parse('2026-11-14T03:42:00Z'),
      offset: 0,
    });
    for (const bad of ['2026-11-14T10:42', '2026-02-30', '14/11/2026', '', 42, null, undefined]) {
      expect(readTime(bad)).toBeNull();
    }
  });
});

describe('timeWords', () => {
  it.each([
    ['vi-VN', ['10:42', '14/11/2026', '14/11/2026 · 10:42', '1 giờ trước'], '03/03/2021'],
    ['en-US', ['10:42 AM', '11/14/2026', '11/14/2026 · 10:42 AM', '1 hour ago'], '03/03/2021'],
    ['de-DE', ['10:42', '14.11.2026', '14.11.2026 · 10:42', 'vor 1 Stunde'], '03.03.2021'],
  ] as const)(
    'writes an instant and a date in %s for each timeFormat (Node 24)',
    (locale, instant, date) => {
      const formats = ['time', 'date', 'datetime', 'relative'] as const;
      expect(formats.map((f) => words(I, f, locale).text)).toEqual(instant);
      expect(formats.map((f) => words(D, f, locale).text)).toEqual([date, date, date, date]);
    },
  );

  it('writes no time for a date under groupBy day, and the date under month', () => {
    expect(words(D, 'time', 'vi-VN', { groupBy: 'day' }).text).toBe('');
    expect(words(D, 'time', 'vi-VN', { groupBy: 'month' }).text).toBe('03/03/2021');
  });

  it('writes an upcoming item with its weekday and time, whatever the format', () => {
    for (const format of ['time', 'relative'] as const) {
      expect(words(U, format, 'vi-VN', { upcoming: true })).toEqual({
        text: 'Thứ Hai, 16/11 · 14:30',
        clock: '14:30',
        day: 'Thứ Hai, 16/11',
      });
    }
    expect(words(U, 'time', 'en-US', { upcoming: true }).text).toBe('Monday, 11/16 · 2:30 PM');
    expect(words(U, 'time', 'de-DE', { upcoming: true }).text).toBe('Montag, 16.11. · 14:30');
  });

  it('writes an upcoming date-only item as one line with no parts', () => {
    expect(words(readTime('2026-11-16')!, 'time', 'vi-VN', { upcoming: true })).toEqual({
      text: 'Thứ Hai, 16/11',
      clock: null,
      day: null,
    });
  });

  it('gives the parts of the text', () => {
    expect(words(I, 'datetime', 'vi-VN')).toEqual({
      text: '14/11/2026 · 10:42',
      clock: '10:42',
      day: '14/11/2026',
    });
    expect(words(I, 'time', 'vi-VN')).toMatchObject({ clock: '10:42', day: null });
    expect(words(I, 'relative', 'vi-VN')).toMatchObject({ clock: null, day: null });
    expect(words(I, 'relative', 'vi-VN', { now: undefined }).text).toBe('14/11/2026 · 10:42');
  });

  it('counts the days of a relative time on the calendar of the zone, as the groups do', () => {
    const today = '2026-11-14';
    // The review of PR #65: Thursday 13:00 is 47 hours before Saturday noon, and two days.
    const thursday = readTime('2026-11-12T13:00:00+07:00')!;
    expect(dayOf(thursday, ZONE)).toBe('2026-11-12');
    expect(words(thursday, 'relative', 'vi-VN', { today }).text).toBe('Hôm kia');
    expect(words(thursday, 'relative', 'en-US', { today }).text).toBe('2 days ago');
    const september = readTime('2026-09-20T09:00:00+07:00')!;
    expect(words(september, 'relative', 'vi-VN', { today }).text).toBe('1 tháng trước');
    const week = readTime('2026-11-07T12:00:00+07:00')!;
    expect(words(week, 'relative', 'vi-VN', { today }).text).toBe('1 tuần trước');
    // 25 hours back: the day before in Hồ Chí Minh City, two days before in New York, where now
    // is midnight of the 14th; with no zone yet, the written offsets say two days, as the groups.
    const late = readTime('2026-11-12T23:00:00-05:00')!;
    expect(words(late, 'relative', 'vi-VN', { today }).text).toBe('Hôm qua');
    const newYork = { zone: 'America/New_York', today };
    expect(words(late, 'relative', 'vi-VN', newYork).text).toBe('Hôm kia');
    expect(words(late, 'relative', 'vi-VN', { zone: undefined, today }).text).toBe('Hôm kia');
    // Without a today, whole days of elapsed time.
    expect(words(thursday, 'relative', 'vi-VN').text).toBe('Hôm qua');
  });

  it('writes Latin digits for the weekday line, around whatever words the runtime ICU writes', () => {
    const day = words(U, 'time', 'ar-EG', { upcoming: true }).day!;
    const at = Date.UTC(2026, 10, 16);
    const intl = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat('ar-EG', { ...options, calendar: 'gregory', timeZone: 'UTC' }).format(
        at,
      );
    expect(day).toBe(
      intl({ weekday: 'long', day: '2-digit', month: '2-digit', numberingSystem: 'latn' }),
    );
    expect(day).toContain('16');
    expect(day).toContain('11');
    expect(day).not.toMatch(/[٠-٩۰-۹]/);
    expect(day).toContain(intl({ weekday: 'long' }));
  });

  it('writes nothing for a year the wall clock cannot hold, and a title with its weekday', () => {
    const last = readTime('9999-12-31T23:30:00Z')!;
    expect(words(last, 'datetime', 'vi-VN', { zone: 'Pacific/Kiritimati' })).toEqual({
      text: '',
      clock: null,
      day: null,
    });
    expect(timeTitle(last, 'Pacific/Kiritimati', 'vi-VN')).toBe('');
    expect(dayOf(last, 'Pacific/Kiritimati')).toBeNull();
    expect(timeTitle(readTime('2026-11-13T22:30:00-05:00')!, undefined, 'vi-VN')).toBe(
      'Thứ Sáu, 13/11/2026 22:30',
    );
  });

  it('writes the clock of the zone, or of the written offset with no zone', () => {
    expect(words(I, 'time', 'vi-VN', { zone: undefined }).text).toBe('10:42');
    const z = readTime('2026-11-14T03:42:00Z')!;
    expect(words(z, 'time', 'vi-VN', { zone: undefined }).text).toBe('03:42');
    expect(words(z, 'time', 'vi-VN').text).toBe('10:42');
  });

  it('follows the zone, not the written offset, when it has one (review focus 4)', () => {
    const R = readTime('2026-11-13T22:30:00-05:00')!;
    expect(dayOf(R, ZONE)).toBe('2026-11-14');
    expect(words(R, 'time', 'vi-VN').text).toBe('10:30');
    expect(dayOf(R, undefined)).toBe('2026-11-13');
    expect(words(R, 'time', 'vi-VN', { zone: undefined }).text).toBe('22:30');
  });
});

describe('dayOf', () => {
  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', undefined])(
    'keeps the day of a date-only time in %s (review focus 3)',
    (zone) => {
      expect(dayOf(D, zone)).toBe('2021-03-03');
    },
  );
});

describe('timeTitle', () => {
  it('writes the weekday, the date and the time', () => {
    expect(timeTitle(I, ZONE, 'vi-VN')).toBe('Thứ Bảy, 14/11/2026 10:42');
    expect(timeTitle(I, ZONE, 'en-US')).toBe('Saturday, 11/14/2026 10:42 AM');
    expect(timeTitle(D, ZONE, 'vi-VN')).toBe('03/03/2021');
  });
});

describe('dayLabel', () => {
  it('names today, yesterday and tomorrow, and writes any other day', () => {
    const labels = ['2026-11-14', '2026-11-13', '2026-11-15', '2026-11-05'].map((d) =>
      dayLabel(d, '2026-11-14', VI, 'vi-VN'),
    );
    expect(labels).toEqual(['Hôm nay', 'Hôm qua', 'Ngày mai', '05/11/2026']);
    expect(dayLabel('2026-11-14', undefined, VI, 'vi-VN')).toBe('14/11/2026');
  });

  it('turns today into yesterday after midnight of the zone', () => {
    const labelAt = (now: string) =>
      dayLabel('2026-11-14', dayOf(readTime(now)!, ZONE) ?? undefined, VI, 'vi-VN');
    expect(labelAt('2026-11-14T23:59:00+07:00')).toBe('Hôm nay');
    expect(labelAt('2026-11-15T00:00:00+07:00')).toBe('Hôm qua');
  });
});

describe('defaultTimeFormat', () => {
  it('is time under day groups and datetime otherwise', () => {
    expect(defaultTimeFormat('day')).toBe('time');
    expect(defaultTimeFormat('month')).toBe('datetime');
    expect(defaultTimeFormat('none')).toBe('datetime');
  });
});
