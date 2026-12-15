import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  dayInZone,
  instantOf,
  isTimeZone,
  machineTimeZone,
  offsetAt,
  parseInstant,
  todayIn,
  toIsoInstant,
  wallClockAtOffset,
  wallClockOf,
  writtenOffset,
} from './zone';

const at = Date.parse;
const I = (date: string, time: string, zone: string) =>
  new Date(instantOf(date, time, zone)).toISOString();

describe('zone', () => {
  afterEach(() => vi.useRealTimers());

  it('instantOf reads the wall clock around every kind of change of hour', () => {
    expect([
      I('2026-03-08', '02:30', 'America/New_York'),
      I('2026-11-01', '01:30', 'America/New_York'),
      I('2026-03-29', '02:30', 'Europe/Berlin'),
      I('2026-10-25', '02:30', 'Europe/Berlin'),
      I('2026-11-14', '14:30', 'Asia/Ho_Chi_Minh'),
      I('2026-09-06', '00:00', 'America/Santiago'),
      I('2026-10-04', '02:15', 'Australia/Lord_Howe'),
      I('2026-04-05', '01:45', 'Australia/Lord_Howe'),
      I('2026-11-14', '14:30:15', 'UTC'),
    ]).toEqual([
      '2026-03-08T07:30:00.000Z',
      '2026-11-01T05:30:00.000Z',
      '2026-03-29T01:30:00.000Z',
      '2026-10-25T00:30:00.000Z',
      '2026-11-14T07:30:00.000Z',
      '2026-09-06T04:00:00.000Z',
      '2026-10-03T15:45:00.000Z',
      '2026-04-04T14:45:00.000Z',
      '2026-11-14T14:30:15.000Z',
    ]);
  });

  it('wallClockOf and offsetAt read a zone', () => {
    expect([
      wallClockOf(at('2026-03-08T07:30:00Z'), 'America/New_York'),
      wallClockOf(at('2026-10-03T15:45:00Z'), 'Australia/Lord_Howe'),
      wallClockOf(at('2026-09-06T04:00:00Z'), 'America/Santiago'),
    ]).toEqual([
      { date: '2026-03-08', time: '03:30:00' },
      { date: '2026-10-04', time: '02:45:00' },
      { date: '2026-09-06', time: '01:00:00' },
    ]);
    expect([
      offsetAt(at('2026-07-01T00:00:00Z'), 'America/New_York'),
      offsetAt(at('2026-11-14T00:00:00Z'), 'Asia/Ho_Chi_Minh'),
      offsetAt(at('2026-12-01T00:00:00Z'), 'Australia/Lord_Howe'),
    ]).toEqual([-4 * 3_600_000, 7 * 3_600_000, 11 * 3_600_000]);
  });

  it('reads back every hour of 2026; the second of a repeated hour reads back as the first', () => {
    const seconds: Record<string, number> = {};
    for (const zone of ['America/New_York', 'Europe/Berlin', 'Asia/Ho_Chi_Minh']) {
      seconds[zone] = 0;
      for (let i = at('2026-01-01T00:00:00Z'); i < at('2027-01-01T00:00:00Z'); i += 3_600_000) {
        const wall = wallClockOf(i, zone)!;
        const back = instantOf(wall.date, wall.time, zone);
        expect(wallClockOf(back, zone)).toEqual(wall);
        expect([0, 3_600_000]).toContain(i - back);
        if (back !== i) seconds[zone] += 1;
      }
    }
    expect(seconds).toEqual({ 'America/New_York': 1, 'Europe/Berlin': 1, 'Asia/Ho_Chi_Minh': 0 });
  });

  it('parseInstant reads an ISO 8601 date-time with an offset, and nothing else', () => {
    const base = at('2026-11-05T20:30:00Z');
    expect(
      [
        '2026-11-05T20:30:00Z',
        '2026-11-05T20:30Z',
        '2026-11-06T03:30:00+07:00',
        '2026-11-05T15:00:00-05:30',
        '2026-11-05T20:30:00.1Z',
        '2026-11-05T20:30:00.250Z',
        '2026-11-05T20:30:00.123456789Z',
      ].map(parseInstant),
    ).toEqual([base, base, base, base, base + 100, base + 250, base + 123]);
    for (const text of [
      '2026-11-05T20:30:00',
      '2026-11-05',
      '2026-13-05T20:30:00Z',
      '2026-02-30T20:30:00Z',
      '2026-11-05T24:00:00Z',
      '2026-11-05T20:60:00Z',
      '2026-11-05T20:30:60Z',
      '2026-11-05T20:30:00+24:00',
      '2026-11-05T20:30:00.1234567890Z',
      'not a date',
    ]) {
      expect(parseInstant(text)).toBeNull();
    }
  });

  it('toIsoInstant writes years 1 to 9999 only', () => {
    expect([
      toIsoInstant(at('2026-11-14T07:30:00Z')),
      toIsoInstant(at('0001-01-01T00:00:00Z') - 1),
      toIsoInstant(at('9999-12-31T23:59:59.999Z') + 1),
      toIsoInstant(Number.NaN),
    ]).toEqual(['2026-11-14T07:30:00.000Z', null, null, null]);
  });

  it('isTimeZone and machineTimeZone', () => {
    expect([
      isTimeZone('Asia/Ho_Chi_Minh'),
      isTimeZone('UTC'),
      isTimeZone('Asia/Hanoi'),
      isTimeZone('Mars/Olympus'),
      isTimeZone(''),
      isTimeZone(7),
    ]).toEqual([true, true, false, false, false, false]);
    expect(machineTimeZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('machineTimeZone is UTC when the machine reports a zone Intl does not know', () => {
    // ICU reports 'Etc/Unknown' when it cannot tell the zone of the machine (TZ=XYZ, for one).
    const resolved = Intl.DateTimeFormat.prototype.resolvedOptions;
    const stub = vi
      .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockImplementation(function (this: Intl.DateTimeFormat) {
        return { ...resolved.call(this), timeZone: 'Etc/Unknown' };
      });
    try {
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Etc/Unknown');
      expect(machineTimeZone()).toBe('UTC');
    } finally {
      stub.mockRestore();
    }
  });

  it('dayInZone is the calendar day of an instant, null outside years 1 to 9999', () => {
    expect([
      dayInZone(at('2026-11-14T17:30:00Z'), 'Asia/Ho_Chi_Minh'),
      dayInZone(at('2026-11-14T17:30:00Z'), 'UTC'),
      dayInZone(8.64e15 + 1, 'UTC'),
      dayInZone(at('0000-06-01T00:00:00Z'), 'UTC'),
    ]).toEqual(['2026-11-15', '2026-11-14', null, null]);
  });

  it('wallClockOf is null when the wall clock falls outside years 1 to 9999', () => {
    expect([
      wallClockOf(at('0001-01-01T00:00:00Z'), 'UTC'),
      wallClockOf(at('0001-01-01T00:00:00Z'), 'America/New_York'),
    ]).toEqual([{ date: '0001-01-01', time: '00:00:00' }, null]);
  });

  it('todayIn is the day it is now in the zone', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(at('2026-11-14T20:00:00Z'));
    expect([todayIn('Asia/Ho_Chi_Minh'), todayIn('UTC'), todayIn('America/New_York')]).toEqual([
      '2026-11-15',
      '2026-11-14',
      '2026-11-14',
    ]);
  });

  it('writtenOffset reads the offset written in an instant, in minutes east of UTC', () => {
    expect(
      ['+07:00', 'Z', '-03:30', '+00:00', '-00:00', '+05:45'].map((o) =>
        writtenOffset(`2026-11-14T10:42:00${o}`),
      ),
    ).toEqual([420, 0, -210, 0, 0, 345]);
    expect(Object.is(writtenOffset('2026-11-14T10:42:00-00:00'), 0)).toBe(true);
    for (const text of ['2026-11-14', '2026-11-14T10:42', '2026-02-30T10:00:00+07:00', '', 'x']) {
      expect(writtenOffset(text)).toBeNull();
    }
  });

  it('wallClockAtOffset is the clock that many minutes ahead of UTC', () => {
    expect(wallClockAtOffset(at('2026-11-13T16:59:59Z'), 420)).toEqual({
      date: '2026-11-13',
      time: '23:59:59',
    });
    expect(wallClockAtOffset(at('2026-11-13T17:00:00Z'), 420)).toEqual({
      date: '2026-11-14',
      time: '00:00:00',
    });
    expect(wallClockAtOffset(at('2026-11-14T03:42:00Z'), 0)).toEqual({
      date: '2026-11-14',
      time: '03:42:00',
    });
    expect(wallClockAtOffset(at('2026-11-14T03:42:00Z'), -210)).toEqual({
      date: '2026-11-14',
      time: '00:12:00',
    });
    expect(wallClockAtOffset(Number.NaN, 0)).toBeNull();
    expect(wallClockAtOffset(8.64e15 + 1, 0)).toBeNull();
    expect(wallClockAtOffset(at('0001-01-01T00:00:00Z'), -60)).toBeNull();
    expect(wallClockAtOffset(at('2026-11-14T03:42:00Z'), Number.NaN)).toBeNull();
    expect(wallClockAtOffset(at('9999-12-31T23:30:00Z'), 60)).toBeNull();
    expect(wallClockAtOffset(at('9999-12-31T23:30:00Z'), 29)).toEqual({
      date: '9999-12-31',
      time: '23:59:00',
    });
  });
});
