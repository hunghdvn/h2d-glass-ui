import { describe, expect, it } from 'vitest';
import {
  canonicalTime,
  compareTime,
  formatTime,
  hourCycleOf,
  isIsoTime,
  isTimeUnavailableIn,
  nearestSlot,
  parseTime,
  secondsToTime,
  timeParts,
  timePattern,
  timeSlots,
  timeToSeconds,
  type HourCycle,
  type TimePrecision,
} from './time';

const n = (s: string) => s.replace(/\s/gu, ' ');
const P = (text: string, locale = 'en-US', precision: TimePrecision = 'minute') =>
  parseTime(text, locale, { precision });
const F = (
  time: string,
  locale: string,
  hc: HourCycle = hourCycleOf(locale),
  precision: TimePrecision = 'minute',
) => formatTime(time, locale, { hourCycle: hc, precision });

// The Korean day-period word is engine data ('PM' or '오후'), so it is read from Intl, not written here.
const koPeriod =
  new Intl.DateTimeFormat('ko-KR', {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
    timeZone: 'UTC',
  })
    .formatToParts(Date.UTC(2026, 0, 1, 14, 30))
    .find((p) => p.type === 'dayPeriod')?.value ?? '';

describe('time', () => {
  it('knows an ISO time, counts its seconds and writes them back', () => {
    expect(['00:00', '23:59', '23:59:59', '08:30'].every(isIsoTime)).toBe(true);
    expect(['24:00', '8:30', '08:60', '08:30:60', '08:30:5', 830, null].some(isIsoTime)).toBe(
      false,
    );
    expect([
      timeToSeconds('08:30:15'),
      secondsToTime(30615, 'minute'),
      secondsToTime(30615, 'second'),
    ]).toEqual([30615, '08:30', '08:30:15']);
    expect([compareTime('08:30', '08:30:00'), compareTime('08:30', '08:31')]).toEqual([0, -1]);
    expect(['08:30:00', '08:30:15', '08:30'].map(canonicalTime)).toEqual([
      '08:30',
      '08:30:15',
      '08:30',
    ]);
  });

  it('takes the hour cycle from the locale unless one is given', () => {
    for (const l of ['vi-VN', 'en-GB', 'de-DE', 'ja-JP', 'sv-SE', 'fr-CA'])
      expect(hourCycleOf(l)).toBe('h23');
    for (const l of ['en-US', 'ko-KR']) expect(hourCycleOf(l)).toBe('h12');
    expect(hourCycleOf('en-US', 'h23')).toBe('h23');
  });

  it('writes a time the way the locale does', () => {
    expect([
      F('14:30', 'vi-VN'),
      F('08:30', 'vi-VN'),
      F('14:30', 'en-GB'),
      F('14:30', 'de-DE'),
      F('14:30', 'sv-SE'),
    ]).toEqual(['14:30', '08:30', '14:30', '14:30', '14:30']);
    expect([
      n(F('14:30', 'en-US')),
      n(F('08:30', 'en-US')),
      F('14:30', 'ja-JP', 'h12'),
      n(F('14:30', 'fr-CA')),
    ]).toEqual(['2:30 PM', '8:30 AM', '午後2:30', '14 h 30']);
    expect(n(F('14:30', 'ko-KR'))).toBe(`${koPeriod} 2:30`);
    expect([
      F('14:30:15', 'vi-VN', 'h23', 'second'),
      n(F('14:30:15', 'en-US', 'h12', 'second')),
      F('14:30:15', 'vi-VN'),
    ]).toEqual(['14:30:15', '2:30:15 PM', '14:30']);
  });

  it('reads the Korean day-period word people type, whichever word the engine writes in a full time', () => {
    expect([
      P('오후 2:30', 'ko-KR'),
      P('오전 9:05', 'ko-KR'),
      P(`${koPeriod} 2:30`, 'ko-KR'),
    ]).toEqual(['14:30', '09:05', '14:30']);
  });

  it('reads a flexible day-period word as the hour it was written for', () => {
    const word = (locale: string, hour: number, minute = 30) =>
      new Intl.DateTimeFormat(locale, { dayPeriod: 'short', timeZone: 'UTC' })
        .formatToParts(Date.UTC(2026, 0, 1, hour, minute))
        .find((p) => p.type === 'dayPeriod')?.value ?? '';
    const clockOf = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12}:30`;
    const hh = (hour: number) => `${String(hour).padStart(2, '0')}:30`;
    for (const [locale, before] of [
      ['en-US', false],
      ['ko-KR', true],
    ] as const)
      for (let hour = 0; hour < 24; hour += 1) {
        const text = before
          ? `${word(locale, hour)} ${clockOf(hour)}`
          : `${clockOf(hour)} ${word(locale, hour)}`;
        expect(P(text, locale), `${locale} ${text}`).toBe(hh(hour));
      }
    // The word of 12:30 reads as 12:30, not as half past midnight.
    expect(P(`12:30 ${word('en-US', 12)}`)).toBe('12:30');
    // A word that is written on both sides of midnight reads as the hour it names. Read the word
    // from Intl for the first and the last hours of the night, whatever the engine calls them.
    for (const locale of ['ko-KR', 'en-US']) {
      const night = word(locale, 23);
      const same = [0, 1, 2, 3, 4, 5].filter((h) => word(locale, h) === night);
      for (const hour of [23, ...same])
        expect(P(`${night} ${clockOf(hour)}`, locale)).toBe(
          word(locale, hour) === night && hour !== 23 ? hh(hour) : hh(23),
        );
    }
  });

  it('never reads a flexible word as an hour of the other half-day it was not written for', () => {
    const word = (locale: string, hour: number) =>
      new Intl.DateTimeFormat(locale, { dayPeriod: 'short', timeZone: 'UTC' })
        .formatToParts(Date.UTC(2026, 0, 1, hour, 30))
        .find((p) => p.type === 'dayPeriod')?.value ?? '';
    const clockOf = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12}:30`;
    // The text of a word ahead of or behind the clock reads the same, so try both.
    const read = (locale: string, w: string, hour: number) =>
      P(`${w} ${clockOf(hour)}`, locale) ?? P(`${clockOf(hour)} ${w}`, locale);
    for (const locale of ['en-US', 'ko-KR']) {
      const seen = new Map<string, number[]>();
      for (let hour = 0; hour < 24; hour += 1)
        seen.set(word(locale, hour), [...(seen.get(word(locale, hour)) ?? []), hour]);
      for (const [w, hours] of seen) {
        // Only an AM word that reaches 11 and a PM word that reaches 13 read for their whole half-day;
        // every other word, a word written only at noon too, reads at the hours it was written for.
        const widened =
          (hours.every((h) => h < 12) && hours.includes(11)) ||
          (hours.every((h) => h >= 12) && hours.includes(13));
        for (let hour = 0; hour < 24; hour += 1) {
          const got = read(locale, w, hour);
          if (hours.includes(hour))
            expect(got, `${locale} ${w} ${hour}`).toBe(`${String(hour).padStart(2, '0')}:30`);
          else if (!widened && got !== null)
            expect(hours, `${locale} ${w} ${hour}`).toContain(Number(got.slice(0, 2)));
        }
      }
    }
    expect(['01:30', null]).toContain(P('1:30 at night'));
    expect(['00:30', null]).toContain(P('12:30 at night'));
    const evening = word('ko-KR', 19);
    expect(P(`${evening} 7:30`, 'ko-KR')).toBe('19:30');
    expect(P(`${evening} 1:30`, 'ko-KR')).not.toBe('13:30');
  });

  it('reads the Korean half-days for every hour', () => {
    expect([
      P('오후 7:30', 'ko-KR'),
      P('오후 12:30', 'ko-KR'),
      P('오전 12:10', 'ko-KR'),
      P('오전 1:30', 'ko-KR'),
    ]).toEqual(['19:30', '12:30', '00:10', '01:30']);
  });

  it('reads a word written only at noon as noon, never as the hour before it in the other half-day', () => {
    // The word of a flexible day period at 12:30 ('noon', '中午', '正午', '정오', 'midi'): engine
    // data, so it is read from Intl.
    const word = (locale: string, hour: number) =>
      new Intl.DateTimeFormat(locale, { dayPeriod: 'short', timeZone: 'UTC' })
        .formatToParts(Date.UTC(2026, 0, 1, hour, 30))
        .find((p) => p.type === 'dayPeriod')?.value;
    expect(P('11:30 noon')).toBeNull();
    for (const locale of ['en-US', 'zh-CN', 'ja-JP', 'ko-KR', 'fr-FR']) {
      const noon = word(locale, 12);
      // An engine without a word of its own for noon has nothing to check here.
      if (noon === undefined || noon === word(locale, 11) || noon === word(locale, 13)) continue;
      for (const text of [`${noon}11:30`, `${noon} 11:30`, `11:30 ${noon}`])
        expect(P(text, locale), `${locale} ${text}`).toBeNull();
      expect(P(`${noon} 12:30`, locale) ?? P(`12:30 ${noon}`, locale), `${locale} ${noon}`).toBe(
        '12:30',
      );
    }
  });

  it('splits a time into clock and day period', () => {
    expect(timeParts('08:30', 'en-US', 'h12')).toEqual({
      clock: '8:30',
      period: 'AM',
      periodFirst: false,
    });
    expect(timeParts('14:30', 'ko-KR', 'h12')).toEqual({
      clock: '2:30',
      period: koPeriod,
      periodFirst: true,
    });
    expect(timeParts('08:30', 'vi-VN', 'h23')).toEqual({
      clock: '08:30',
      period: null,
      periodFirst: false,
    });
  });

  it('gives the pattern to type', () => {
    const T = (l: string, hc = hourCycleOf(l), p: TimePrecision = 'minute') =>
      n(timePattern(l, { hourCycle: hc, precision: p }));
    expect([
      T('vi-VN'),
      T('en-US'),
      T('fr-CA'),
      T('vi-VN', 'h23', 'second'),
      T('ja-JP', 'h12'),
    ]).toEqual(['hh:mm', 'hh:mm AM', 'hh h mm', 'hh:mm:ss', '午前hh:mm']);
  });

  it('reads what people type', () => {
    const reads: Array<[string, string, string?, TimePrecision?]> = [
      ['14:30', '14:30'],
      ['1430', '14:30'],
      ['14h30', '14:30'],
      ['14h', '14:00'],
      ['2:30 pm', '14:30'],
      ['2:30p', '14:30'],
      ['2p', '14:00'],
      ['9', '09:00'],
      ['930', '09:30'],
      ['14.30', '14:30'],
      ['2:30', '02:30'],
      ['12 am', '00:00'],
      ['12pm', '12:00'],
      ['2:30 PM', '14:30'],
      ['  14 : 30 ', '14:30'],
      ['14 h 30', '14:30', 'fr-CA'],
      ['2:30 CH', '14:30', 'vi-VN'],
      ['午後2:30', '14:30', 'ja-JP'],
      ['PM 2:30', '14:30', 'ko-KR'],
      ['14:30:15', '14:30'],
      ['14:30:15', '14:30:15', 'en-US', 'second'],
      ['143015', '14:30'],
      ['143015', '14:30:15', 'en-US', 'second'],
      ['14:30', '14:30:00', 'en-US', 'second'],
    ];
    for (const [text, time, l, p] of reads) expect(P(text, l, p)).toBe(time);
    for (const text of [
      '25:00',
      '24:00',
      '14:60',
      '13 pm',
      '0 am',
      '14:5',
      '12345',
      'abc',
      '',
      'pm',
    ])
      expect(P(text)).toBeNull();
  });

  it('reads back every minute it writes, at every locale and hour cycle', () => {
    for (const l of ['vi-VN', 'en-US', 'en-GB', 'de-DE', 'ja-JP', 'ko-KR', 'fr-CA', 'sv-SE'])
      for (const hc of ['h12', 'h23'] as const)
        for (let m = 0; m < 1440; m += 1) {
          const t = secondsToTime(m * 60, 'minute');
          expect(P(F(t, l, hc), l)).toBe(t);
        }
  });

  // These locales write words between the numbers or around them ('14 h 30 min 15 s', 'ŋdi ga
  // 2:30', '2:30 ч. pm', 'Kl. 2.30 PM'); the text is engine data, so it is written here by Intl.
  it('reads back the words a locale writes around the numbers, with seconds too', () => {
    const locales = [
      'fr-CA',
      'dz',
      'ee',
      'bg',
      'brx',
      'hsb',
      'nds',
      'tok',
      'zh-TW',
      'ar-EG',
      'hi-IN',
    ];
    for (const l of locales)
      for (const hc of ['h12', 'h23'] as const)
        for (const precision of ['minute', 'second'] as const)
          for (let s = 0; s < 86400; s += precision === 'second' ? 97 : 60) {
            const t = secondsToTime(s, precision);
            expect(P(F(t, l, hc, precision), l, precision)).toBe(t);
          }
  });

  it('reads a time edited inside the words of the locale', () => {
    const edited = F('14:30:15', 'fr-CA', 'h23', 'second').replace('15', '20');
    expect(P(edited, 'fr-CA', 'second')).toBe('14:30:20');
    // Words that are not the locale's own say no day period.
    expect(P('2:30 xyz')).toBeNull();
    expect(P('2:30:15 xyz', 'en-US', 'second')).toBeNull();
  });

  it('lists the slots of a day and finds the nearest', () => {
    const day = timeSlots({ step: 30, min: '06:00', max: '22:00' });
    expect([
      timeSlots({ step: 30 }).length,
      timeSlots({ step: 30 }).at(-1),
      day.length,
      day[0],
      day.at(-1),
    ]).toEqual([48, '23:30', 33, '06:00', '22:00']);
    expect(timeSlots({ step: 30, max: '01:00' })).toEqual(['00:00', '00:30', '01:00']);
    const odd = timeSlots({ step: 45, min: '08:15' });
    expect([odd.slice(0, 3), odd.length, odd.at(-1)]).toEqual([
      ['08:15', '09:00', '09:45'],
      21,
      '23:15',
    ]);
    expect([timeSlots({ step: 1 }).length, timeSlots({ step: 30, min: '06:00:30' })[0]]).toEqual([
      1440,
      '06:01',
    ]);
    expect([
      nearestSlot(day, '08:31'),
      nearestSlot(day, '08:45'),
      nearestSlot(day, '05:00'),
      nearestSlot(day, '23:00'),
      nearestSlot([], '08:00'),
    ]).toEqual([5, 5, 0, 32, -1]);
  });

  it('puts a time out of reach by limits and by the mark', () => {
    expect([
      isTimeUnavailableIn('05:30', { min: '06:00' }),
      isTimeUnavailableIn('22:30', { max: '22:00' }),
      isTimeUnavailableIn('12:00', { isTimeUnavailable: (t) => t === '12:00' }),
      isTimeUnavailableIn('22:00', { min: '06:00', max: '22:00' }),
    ]).toEqual([true, true, true, false]);
  });
});
