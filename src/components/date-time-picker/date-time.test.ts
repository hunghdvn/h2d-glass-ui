import { describe, expect, it, vi as vitest } from 'vitest';
import { instantOf, toIsoInstant, wallClockOf } from '../../internal/zone';
import { secondsToTime, timeSlots } from '../../internal/time';
import type { HourCycle, TimePrecision } from '../../internal/time';
import {
  clampInstant,
  dateTimePattern,
  dateTimeText,
  daySlots,
  instantText,
  readDateTimeText,
} from './date-time';

const n = (s: string) => s.replace(/\s/gu, ' ');
const R = (text: string, locale = 'vi-VN', precision: TimePrecision = 'minute') =>
  readDateTimeText(text, locale, { precision });
const vi = { hourCycle: 'h23', precision: 'minute' } as const;
const W = (date: string, time: string) => ({ date, time });

describe('dateTimeText, instantText, dateTimePattern', () => {
  it('writes a date joined with a time', () => {
    expect([
      dateTimeText('2026-11-14', '14:30', 'vi-VN', vi),
      n(dateTimeText('2026-11-14', '14:30', 'en-US', { hourCycle: 'h12', precision: 'minute' })),
      dateTimeText('2026-11-14', '14:30:15', 'vi-VN', { hourCycle: 'h23', precision: 'second' }),
      dateTimePattern('vi-VN', vi),
      n(dateTimePattern('en-US', { hourCycle: 'h12', precision: 'minute' })),
      instantText(Date.parse('2026-11-14T07:30:00Z'), 'Asia/Ho_Chi_Minh', 'vi-VN', vi),
    ]).toEqual([
      '14/11/2026 14:30',
      '11/14/2026 2:30 PM',
      '14/11/2026 14:30:15',
      'dd/mm/yyyy hh:mm',
      'mm/dd/yyyy hh:mm AM',
      '14/11/2026 14:30',
    ]);
  });
});

describe('readDateTimeText', () => {
  it('reads what people type and what locales write', () => {
    expect([
      R('14/11/2026 14:30'),
      R('14/11/2026'),
      R('14/11/26 1430'),
      R('14.11.2026 2:30 pm'),
      R('11/14/2026, 2:30 PM', 'en-US'),
      R('2026. 11. 14. 오후 2:30', 'ko-KR'),
      R('2026. 11. 14 오후 2:30', 'ko-KR'),
      R('14.11.2026 г. 14:30', 'bg-BG'),
      R('2026. 11. 14. du. 2:30', 'hu-HU'),
      R('14/11/2026 14:30:15', 'vi-VN', 'second'),
      R('14/11/2026', 'vi-VN', 'second'),
      R('14/11/2026 14:30:15'),
    ]).toEqual([
      W('2026-11-14', '14:30'),
      W('2026-11-14', '00:00'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30'),
      W('2026-11-14', '14:30:15'),
      W('2026-11-14', '00:00:00'),
      W('2026-11-14', '14:30'),
    ]);
  });

  it('refuses text that is not a date and a time', () => {
    for (const text of [
      '31/11/2026 14:30',
      '14/11/2026 25:00',
      '14/11 14:30',
      '14/11/2026 abc',
      '14:30',
      '',
    ])
      expect(R(text)).toBeNull();
  });

  it('reads back what it writes, in many locales, both hour cycles, both precisions', () => {
    const LOCALES = [
      'vi-VN',
      'en-US',
      'en-GB',
      'de-DE',
      'fr-CA',
      'ja-JP',
      'ko-KR',
      'zh-CN',
      'sv-SE',
      'bg-BG',
      'hu-HU',
      'hr-HR',
      'es-MX',
      'hi-IN',
      'ee',
    ];
    for (const locale of LOCALES)
      for (const hourCycle of ['h12', 'h23'] as const)
        for (const precision of ['minute', 'second'] as const)
          for (const date of ['2026-11-14', '2026-01-05', '0099-12-31'])
            for (let m = 0; m < 1440; m += 7) {
              const time = secondsToTime(m * 60 + (precision === 'second' ? 17 : 0), precision);
              expect(
                readDateTimeText(
                  dateTimeText(date, time, locale, { hourCycle, precision }),
                  locale,
                  {
                    precision,
                  },
                ),
                `${locale} ${hourCycle} ${precision} ${date} ${time}`,
              ).toEqual(W(date, time));
            }
  });

  it('brings an instant around a change of the clocks back, a repeated hour as its first', () => {
    const back = (iso: string, zone: string, locale: string, hourCycle: HourCycle) => {
      const wall = readDateTimeText(
        instantText(Date.parse(iso), zone, locale, { hourCycle, precision: 'minute' }),
        locale,
        { precision: 'minute' },
      )!;
      return toIsoInstant(instantOf(wall.date, wall.time, zone));
    };
    for (const locale of ['vi-VN', 'en-US'])
      for (const hc of ['h12', 'h23'] as const) {
        expect([
          back('2026-03-08T07:30:00.000Z', 'America/New_York', locale, hc),
          back('2026-11-01T05:30:00.000Z', 'America/New_York', locale, hc),
          back('2026-11-01T06:30:00.000Z', 'America/New_York', locale, hc),
          back('2026-10-03T15:45:00.000Z', 'Australia/Lord_Howe', locale, hc),
          back('2026-09-06T04:00:00.000Z', 'America/Santiago', locale, hc),
        ]).toEqual([
          '2026-03-08T07:30:00.000Z',
          '2026-11-01T05:30:00.000Z',
          '2026-11-01T05:30:00.000Z',
          '2026-10-03T15:45:00.000Z',
          '2026-09-06T04:00:00.000Z',
        ]);
      }
  });
});

describe('daySlots', () => {
  it('lists the times a day has in a zone', () => {
    const ny8 = daySlots('2026-03-08', 'America/New_York', { step: 30 });
    const ny1 = daySlots('2026-11-01', 'America/New_York', { step: 30 });
    expect([
      ny8.length,
      ny8.includes('02:00'),
      ny8.includes('02:30'),
      ny8.includes('01:30'),
      ny8.includes('03:00'),
    ]).toEqual([46, false, false, true, true]);
    expect([ny1.length, ny1.filter((s) => s === '01:30').length]).toEqual([48, 1]);
    expect([
      daySlots('2026-09-06', 'America/Santiago', { step: 30 }).slice(0, 2),
      daySlots('2026-10-04', 'Australia/Lord_Howe', { step: 30 }).length,
    ]).toEqual([['01:00', '01:30'], 47]);
    const work = daySlots('2026-11-14', 'Asia/Ho_Chi_Minh', {
      step: 30,
      min: Date.parse('2026-11-14T02:00:00Z'),
      max: Date.parse('2026-11-14T10:00:00Z'),
    });
    expect([work.length, work[0], work.at(-1)]).toEqual([17, '09:00', '17:00']);
  });
});

describe('daySlots on a day the clocks do not change', () => {
  // What the list was before it took the offset of the day once: each time on its own, through Intl.
  const oneByOne = (day: string, zone: string, step: number, min?: number, max?: number) =>
    timeSlots({ step }).filter((slot) => {
      const instant = instantOf(day, slot, zone);
      const wall = wallClockOf(instant, zone);
      if (!wall || wall.date !== day || wall.time !== `${slot}:00`) return false;
      return (min === undefined || instant >= min) && (max === undefined || instant <= max);
    });

  it('lists the same times as one by one, on the days around a change of the clocks too', () => {
    const days: Array<[string, string]> = [
      ['America/New_York', '2026-03-07'],
      ['America/New_York', '2026-03-08'],
      ['America/New_York', '2026-03-09'],
      ['America/New_York', '2026-10-31'],
      ['America/New_York', '2026-11-01'],
      ['America/New_York', '2026-11-02'],
      ['America/Santiago', '2026-09-05'],
      ['America/Santiago', '2026-09-06'],
      ['America/Santiago', '2026-04-05'],
      ['Australia/Lord_Howe', '2026-10-04'],
      ['Australia/Lord_Howe', '2026-04-05'],
      ['Europe/London', '2026-03-29'],
      ['Asia/Kathmandu', '2026-11-14'],
      ['Pacific/Apia', '2011-12-30'],
      ['Pacific/Apia', '2011-12-31'],
      ['Asia/Ho_Chi_Minh', '2026-11-14'],
      ['UTC', '2026-11-14'],
    ];
    for (const [zone, day] of days) {
      for (const step of [1, 7, 30, 60]) {
        expect(daySlots(day, zone, { step }), `${zone} ${day} every ${step}`).toEqual(
          oneByOne(day, zone, step),
        );
      }
    }
    const min = Date.parse('2026-11-01T06:15:00Z');
    const max = Date.parse('2026-11-01T20:00:00Z');
    expect(daySlots('2026-11-01', 'America/New_York', { step: 15, min, max })).toEqual(
      oneByOne('2026-11-01', 'America/New_York', 15, min, max),
    );
    expect(daySlots('2026-11-02', 'America/New_York', { step: 15, min, max: undefined })).toEqual(
      oneByOne('2026-11-02', 'America/New_York', 15, min),
    );
  });

  it('reads the offset of the day a few dozen times, not five times a row', () => {
    const spy = vitest.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    try {
      expect(daySlots('2026-11-14', 'Asia/Ho_Chi_Minh', { step: 1 })).toHaveLength(1440);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(40);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('clampInstant', () => {
  it('rounds the limits inward and clamps', () => {
    const C = (ms: string, min?: string, max?: string, precision: TimePrecision = 'minute') => {
      const at = (s?: string) => (s === undefined ? undefined : Date.parse(s));
      const r = clampInstant(Date.parse(ms), { min: at(min), max: at(max), precision });
      return r === null ? null : new Date(r).toISOString();
    };
    expect([
      C('2026-11-20T01:00:00Z', '2026-11-20T02:00:30Z'),
      C('2026-11-20T01:00:00Z', '2026-11-20T02:00:30Z', undefined, 'second'),
      C('2026-11-20T12:00:00Z', undefined, '2026-11-20T10:00:59Z'),
      C('2026-11-20T05:00:00Z', '2026-11-20T02:00:00Z', '2026-11-20T10:00:00Z'),
      C('2026-11-20T01:00:00Z', '2026-11-20T02:00:10Z', '2026-11-20T02:00:50Z'),
    ]).toEqual([
      '2026-11-20T02:01:00.000Z',
      '2026-11-20T02:00:30.000Z',
      '2026-11-20T10:00:00.000Z',
      '2026-11-20T05:00:00.000Z',
      null,
    ]);
  });
});
