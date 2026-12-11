import { describe, expect, it } from 'vitest';
import { relativeTime, relativeUnit } from './relative-time';

const S = 1000,
  M = 60 * S,
  H = 60 * M,
  D = 24 * H;

describe('relative-time', () => {
  it.each([
    [-59 * S, 0, 'second'],
    [59 * S, 0, 'second'],
    [-60 * S, -1, 'minute'],
    [60 * S, 1, 'minute'],
    [-(5 * M + 59 * S), -5, 'minute'],
    [-(59 * M + 59 * S), -59, 'minute'],
    [-H, -1, 'hour'],
    [-23 * H, -23, 'hour'],
    [2 * H, 2, 'hour'],
    [-D, -1, 'day'],
    [-6 * D, -6, 'day'],
    [-(6 * D + 23 * H), -6, 'day'],
    [-7 * D, -1, 'week'],
    [-29 * D, -4, 'week'],
    [-30 * D, -1, 'month'],
    [-90 * D, -3, 'month'],
    [-364 * D, -11, 'month'],
    [-365 * D, -1, 'year'],
    [730 * D, 2, 'year'],
  ] as const)('relativeUnit(%d) is %d %s (spec phase 8 §3.4)', (ms, value, unit) => {
    expect(relativeUnit(ms)).toEqual({ value, unit });
  });

  it('never gives a negative zero', () => {
    expect(Object.is(relativeUnit(-30 * S).value, 0)).toBe(true);
    expect(Object.is(relativeUnit(0).value, 0)).toBe(true);
  });

  it.each([
    // The review's case: Thursday 13:00 seen on Saturday at noon is 47 hours and two days back.
    [-47 * H, -2, -2, 'day'],
    // 25 to 47 hours across one midnight, and across two.
    [-25 * H, -1, -1, 'day'],
    [-47 * H, -1, -1, 'day'],
    [-25 * H, -2, -2, 'day'],
    [25 * H, 2, 2, 'day'],
    // A day of 25 hours (the clocks go back): a day of elapsed time and still today.
    [-25 * H, 0, -25, 'hour'],
    // Days that point the other way than the time (offsets far apart, no zone yet): hours.
    [-25 * H, 1, -25, 'hour'],
    [-23 * H, -1, -23, 'hour'],
    [-(6 * D + 20 * H), -7, -1, 'week'],
    [-(29 * D + 20 * H), -30, -1, 'month'],
    [-55 * D, -55, -1, 'month'],
    [-(364 * D + 20 * H), -365, -1, 'year'],
    [400 * D, 400, 1, 'year'],
  ] as const)(
    'relativeUnit(%d) with the calendar %d days is %d %s (spec phase 8 §3.4)',
    (ms, days, value, unit) => {
      expect(relativeUnit(ms, days)).toEqual({ value, unit });
    },
  );

  it('writes the words of the locale, from Node 24 (ICU 78.2)', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    expect(
      [-5 * M, -D, 2 * H, -90 * D, -30 * S].map((d) => relativeTime(now + d, now, 'vi-VN')),
    ).toEqual(['5 phút trước', 'Hôm qua', 'sau 2 giờ nữa', '3 tháng trước', 'bây giờ']);
    expect(
      [-5 * M, -D, 2 * H, -7 * D, 30 * S].map((d) => relativeTime(now + d, now, 'en-US')),
    ).toEqual(['5 minutes ago', 'yesterday', 'in 2 hours', '1 week ago', 'now']);
  });

  it('writes days in words and weeks, months and years as counts', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    const vi = (ms: number, days: number) => relativeTime(now + ms, now, 'vi-VN', days);
    const en = (ms: number, days: number) => relativeTime(now + ms, now, 'en-US', days);
    expect([
      vi(-47 * H, -2),
      vi(-25 * H, -1),
      vi(25 * H, 1),
      vi(-3 * D, -3),
      vi(-7 * D, -7),
      vi(-21 * D, -21),
      vi(14 * D, 14),
      vi(-55 * D, -55),
      vi(-400 * D, -400),
      vi(-25 * H, 0),
    ]).toEqual([
      'Hôm kia',
      'Hôm qua',
      'Ngày mai',
      '3 ngày trước',
      '1 tuần trước',
      '3 tuần trước',
      'sau 2 tuần nữa',
      '1 tháng trước',
      '1 năm trước',
      '25 giờ trước',
    ]);
    expect([en(-47 * H, -2), en(-7 * D, -7), en(-31 * D, -31), en(-365 * D, -365)]).toEqual([
      '2 days ago',
      '1 week ago',
      '1 month ago',
      '1 year ago',
    ]);
  });

  it('writes Latin digits whatever the locale', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    expect(relativeTime(now - 5 * M, now, 'ar-EG')).toContain('5');
    expect(relativeTime(now - 5 * M, now, 'ar-EG')).not.toMatch(/[٠-٩۰-۹]/);
  });
});
