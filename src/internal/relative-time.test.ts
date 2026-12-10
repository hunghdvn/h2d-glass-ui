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

  it('writes the words of the locale, from Node 24 (ICU 78.2)', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    expect(
      [-5 * M, -D, 2 * H, -90 * D, -30 * S].map((d) => relativeTime(now + d, now, 'vi-VN')),
    ).toEqual(['5 phút trước', 'Hôm qua', 'sau 2 giờ nữa', '3 tháng trước', 'bây giờ']);
    expect(
      [-5 * M, -D, 2 * H, -7 * D, 30 * S].map((d) => relativeTime(now + d, now, 'en-US')),
    ).toEqual(['5 minutes ago', 'yesterday', 'in 2 hours', 'last week', 'now']);
  });

  it('writes Latin digits whatever the locale', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    expect(relativeTime(now - 5 * M, now, 'ar-EG')).toContain('5');
  });
});
