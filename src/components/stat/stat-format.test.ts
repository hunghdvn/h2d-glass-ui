import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { formatDelta, formatStatValue, trendPoints } from './stat-format';

const VND = {
  style: 'currency',
  currency: 'VND',
  notation: 'compact',
  maximumFractionDigits: 2,
} as const;

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  resetDevWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

describe('formatStatValue', () => {
  it('writes a finite number with Intl in the locale and the options', () => {
    expect(formatStatValue(1_280_000_000, 'vi-VN', VND, '—')).toBe('1,28\u00a0T\u00a0₫');
    expect(formatStatValue(1_280_000_000, 'en-US', VND, '—')).toBe('₫1.28B');
    expect(
      formatStatValue(
        1_280_000_000,
        'vi-VN',
        { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 },
        '—',
      ),
    ).toBe('1,28 tỷ');
    expect(
      formatStatValue(0.032, 'vi-VN', { style: 'percent', maximumFractionDigits: 1 }, '—'),
    ).toBe('3,2%');
  });
  // RF2
  it('writes 0 as a number, a negative number with the minus of Intl, and leaves a string beside format as it is', () => {
    expect(formatStatValue(0, 'en-US', undefined, '—')).toBe('0');
    expect(formatStatValue(-1200, 'en-US', { style: 'currency', currency: 'USD' }, '—')).toBe(
      '-$1,200.00',
    );
    expect(formatStatValue('1,28 tỷ ₫', 'vi-VN', { style: 'percent' }, '—')).toBe('1,28 tỷ ₫');
  });
  it('shows noValue for null, undefined and a number that is not finite, warning for the last', () => {
    expect(
      [null, undefined, Number.NaN, Infinity].map((v) =>
        formatStatValue(v, 'en-US', undefined, '—'),
      ),
    ).toEqual(['—', '—', '—', '—']);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <Stat> value is not a finite number; labels.noValue is shown.`,
    );
  });
  it('passes a node through', () => {
    const node = createElement('b', null, 'x');
    expect(formatStatValue(node, 'en-US', undefined, '—')).toBe(node);
  });
  // RF3
  it('writes the number with no options when Intl refuses the format, and warns once', () => {
    expect(formatStatValue(1200, 'en-US', { style: 'currency' }, '—')).toBe('1,200');
    expect(formatStatValue(1300, 'en-US', { style: 'currency' }, '—')).toBe('1,300');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <Stat> format is not a set of options Intl.NumberFormat takes; the number is written with none.`,
    );
  });
});

describe('formatDelta', () => {
  it('writes a ratio as a percent, with the plus of the library', () => {
    expect(formatDelta(0.125, 'vi-VN', undefined, 'up')).toEqual({
      sign: '+',
      amount: '12,5%',
      trend: 'good',
      arrow: 'up',
    });
    expect(formatDelta(0.125, 'en-US', undefined, 'up')).toEqual({
      sign: '+',
      amount: '12.5%',
      trend: 'good',
      arrow: 'up',
    });
  });
  it('writes the minus as U+2212 and the magnitude with the options', () => {
    expect(formatDelta(-3, 'vi-VN', {}, 'up')).toEqual({
      sign: '\u2212',
      amount: '3',
      trend: 'bad',
      arrow: 'down',
    });
  });
  it('hands a function the magnitude and the locale', () => {
    const write = vi.fn((d: number, l: string) => `${new Intl.NumberFormat(l).format(d)} điểm`);
    expect(formatDelta(0.4, 'vi-VN', write, 'down')).toEqual({
      sign: '+',
      amount: '0,4 điểm',
      trend: 'bad',
      arrow: 'up',
    });
    formatDelta(-0.4, 'vi-VN', write, 'down');
    expect(write.mock.calls).toEqual([
      [0.4, 'vi-VN'],
      [0.4, 'vi-VN'],
    ]);
  });
  // RF2
  it('is neutral with no sign and no arrow for 0 and for -0', () => {
    for (const delta of [0, -0]) {
      expect(formatDelta(delta, 'en-US', undefined, 'up')).toEqual({
        sign: '',
        amount: '0%',
        trend: 'neutral',
        arrow: null,
      });
    }
  });
  // R5
  it('ignores signDisplay of the options: the library writes the sign', () => {
    expect(
      formatDelta(
        0.125,
        'en-US',
        { style: 'percent', maximumFractionDigits: 1, signDisplay: 'always' },
        'up',
      ),
    ).toEqual({ sign: '+', amount: '12.5%', trend: 'good', arrow: 'up' });
    expect(formatDelta(-3, 'en-US', { signDisplay: 'always' }, 'up')).toEqual({
      sign: '−',
      amount: '3',
      trend: 'bad',
      arrow: 'down',
    });
  });
  // R4
  it.each([
    ['en-US', '0%', '+0.1%'],
    ['vi-VN', '0%', '+0,1%'],
  ] as const)('is neutral when the change rounds to zero (%s)', (locale, zero, tenth) => {
    for (const delta of [0.0004, -0.0001]) {
      expect(formatDelta(delta, locale, undefined, 'up')).toEqual({
        sign: '',
        amount: zero,
        trend: 'neutral',
        arrow: null,
      });
    }
    expect(formatDelta(0.0005, locale, undefined, 'up')).toEqual({
      sign: '+',
      amount: tenth.slice(1),
      trend: 'good',
      arrow: 'up',
    });
  });
  it('keeps the raw sign for a function deltaFormat, which cannot be checked', () => {
    expect(formatDelta(0.0004, 'en-US', () => '0', 'up')).toMatchObject({ sign: '+', arrow: 'up' });
  });
  it.each([
    [0.1, 'up', 'good'],
    [-0.1, 'up', 'bad'],
    [0.1, 'down', 'bad'],
    [-0.1, 'down', 'good'],
    [0.1, 'none', 'neutral'],
    [-0.1, 'none', 'neutral'],
  ] as const)('reads %s with goodDirection %s as %s', (delta, direction, trend) => {
    expect(formatDelta(delta, 'en-US', undefined, direction).trend).toBe(trend);
  });
  it('keeps the arrow of the sign when goodDirection is none', () => {
    expect(formatDelta(-0.1, 'en-US', undefined, 'none').arrow).toBe('down');
  });
  // RF3
  it('writes the magnitude with no options when Intl refuses deltaFormat or the function throws', () => {
    expect(formatDelta(1200, 'en-US', { style: 'currency' }, 'up').amount).toBe('1,200');
    expect(
      formatDelta(
        2,
        'en-US',
        () => {
          throw new Error('x');
        },
        'up',
      ).amount,
    ).toBe('2');
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      `${WARN_PREFIX} <Stat> deltaFormat is not a set of options Intl.NumberFormat takes; the change is written with none.`,
      `${WARN_PREFIX} <Stat> deltaFormat threw; the change is written with no options.`,
    ]);
  });
});

describe('trendPoints', () => {
  it('draws the points of K1 for the first card and the third', () => {
    expect(trendPoints([920, 980, 950, 1040, 1100, 1070, 1180, 1280])).toBe(
      '0,29 14.29,24.67 28.57,26.83 42.86,20.33 57.14,16 71.43,18.17 85.71,10.22 100,3',
    );
    expect(trendPoints([2.6, 2.7, 2.6, 2.8, 2.9, 2.8, 3, 3.2])).toBe(
      '0,29 14.29,24.67 28.57,29 42.86,20.33 57.14,16 71.43,20.33 85.71,11.67 100,3',
    );
  });
  it('draws a flat line at 16 when every number is the same', () => {
    expect(trendPoints([5, 5, 5])).toBe('0,16 50,16 100,16');
  });
  it('leaves out what is not a finite number, with a warning', () => {
    expect(trendPoints([1, Number.NaN, 3, Infinity])).toBe('0,29 100,3');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <Stat> trend holds a value that is not a finite number; it is left out.`,
    );
  });
  it('draws nothing for fewer than two numbers, with a warning', () => {
    expect(trendPoints([7])).toBeNull();
    expect(trendPoints([])).toBeNull();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <Stat> trend needs at least two numbers; no line is drawn.`,
    );
  });
});
