import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CalendarRange } from '../calendar/Calendar';
import { addDays } from '../../internal/date';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import {
  INSIDE_DAYS,
  checkedDays,
  rangeAllowed,
  rangeLock,
  resolvePresets,
  sameRange,
  type RangeRules,
} from './range-rules';
import type { DateRangePreset } from './presets';

const base: RangeRules = { allowsUnavailableInRange: false };
const holidays =
  (...days: string[]) =>
  (date: string) =>
    days.includes(date);

/** The rules with an `isDateUnavailable` that writes down every day it is asked about. */
function counted(rules: Partial<RangeRules>, ...days: string[]) {
  const calls: string[] = [];
  const isDateUnavailable = (date: string) => {
    calls.push(date);
    return days.includes(date);
  };
  return { calls, rules: { ...base, ...rules, isDateUnavailable } };
}

describe('sameRange', () => {
  it('is true for two empty values and for two ranges with the same ends', () => {
    expect(sameRange(null, null)).toBe(true);
    expect(sameRange(['2026-11-01', '2026-11-30'], ['2026-11-01', '2026-11-30'])).toBe(true);
    expect(sameRange(['2026-11-01', '2026-11-30'], null)).toBe(false);
    expect(sameRange(null, ['2026-11-01', '2026-11-30'])).toBe(false);
    expect(sameRange(['2026-11-01', '2026-11-30'], ['2026-11-01', '2026-11-29'])).toBe(false);
    expect(sameRange(['2026-11-02', '2026-11-30'], ['2026-11-01', '2026-11-30'])).toBe(false);
  });
});

describe('rangeAllowed', () => {
  const range: CalendarRange = ['2026-11-17', '2026-11-21'];

  it('refuses a day inside that is unavailable, unless the range may hold one', () => {
    expect(rangeAllowed(range, base)).toBe(true);
    expect(rangeAllowed(range, { ...base, isDateUnavailable: holidays('2026-11-19') })).toBe(false);
    expect(
      rangeAllowed(range, {
        isDateUnavailable: holidays('2026-11-19'),
        allowsUnavailableInRange: true,
      }),
    ).toBe(true);
  });

  it('refuses an end that is unavailable, even when the range may hold one', () => {
    for (const end of range)
      expect(
        rangeAllowed(range, { isDateUnavailable: holidays(end), allowsUnavailableInRange: true }),
        end,
      ).toBe(false);
    expect(rangeAllowed(range, { ...base, max: '2026-11-20' })).toBe(false);
    expect(rangeAllowed(range, { ...base, min: '2026-11-18' })).toBe(false);
  });

  it('looks at no day inside when no day can be unavailable, so a range to 9999-12-31 is judged at once', () => {
    let asked = 0;
    const rules: RangeRules = {
      ...base,
      min: '2026-01-01',
      get isDateUnavailable() {
        asked += 1;
        return undefined;
      },
    };
    expect(rangeAllowed(['2026-01-02', '9999-12-31'], rules)).toBe(true);
    // The two ends and whether there is a predicate at all; not each of the 2.9 million days between.
    expect(asked).toBeLessThan(10);
  });

  it('looks inside at the INSIDE_DAYS after the start and no further, so an open end is judged at once', () => {
    const start = '2027-01-01';
    const last = addDays(start, INSIDE_DAYS);
    expect(INSIDE_DAYS).toBe(36_525);
    // A holiday near the start, and the last day looked at, still refuse the range.
    expect(rangeAllowed([start, '9999-12-31'], counted({}, '2027-01-05').rules)).toBe(false);
    expect(rangeAllowed([start, '9999-12-31'], counted({}, last).rules)).toBe(false);
    // One day further is not asked about.
    const free = counted({}, addDays(last, 1));
    expect(rangeAllowed([start, '9999-12-31'], free.rules)).toBe(true);
    expect(free.calls).toHaveLength(INSIDE_DAYS + 2);
    expect(free.calls.at(-1)).toBe(last);
    // A range with INSIDE_DAYS inside is looked at to its end; one day longer, not its last day inside.
    expect(rangeAllowed([start, addDays(last, 1)], counted({}, last).rules)).toBe(false);
    expect(rangeAllowed([start, addDays(last, 2)], counted({}, addDays(last, 1)).rules)).toBe(true);
  });

  it('refuses a range shorter than minDays or longer than maxDays, both ends counted', () => {
    expect(rangeAllowed(range, { ...base, maxDays: 4 })).toBe(false);
    expect(rangeAllowed(range, { ...base, maxDays: 5 })).toBe(true);
    expect(rangeAllowed(range, { ...base, minDays: 5 })).toBe(true);
    expect(rangeAllowed(range, { ...base, minDays: 6 })).toBe(false);
  });
});

describe('rangeLock', () => {
  it('locks by length on both sides of the start, and only after it on a restart (R1 (d))', () => {
    const days = ['2026-11-03', '2026-11-04', '2026-11-30', '2026-12-01'];
    expect(days.map(rangeLock({ ...base, maxDays: 14 }, '2026-11-17', false))).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(days.map(rangeLock({ ...base, maxDays: 14 }, '2026-11-17', true))).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it('locks the days past the first unavailable day on each side of the start', () => {
    const rules = { ...base, isDateUnavailable: holidays('2026-11-10', '2026-11-20') };
    const days = [
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-11',
      '2026-11-10',
      '2026-11-09',
    ];
    expect(days.map(rangeLock(rules, '2026-11-17', false))).toEqual([
      false,
      false,
      true,
      false,
      false,
      true,
    ]);
    expect(rangeLock(rules, '2026-11-17', true)('2026-11-09')).toBe(false);
    expect(
      rangeLock({ ...rules, allowsUnavailableInRange: true }, '2026-11-17', false)('2026-11-21'),
    ).toBe(false);
  });

  it('locks the days too close to the start for minDays, the start itself too', () => {
    const lock = rangeLock({ ...base, minDays: 3 }, '2026-11-17', false);
    expect(
      ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-16', '2026-11-15'].map(lock),
    ).toEqual([true, true, false, true, false]);
  });

  it('asks isDateUnavailable about the start once and each other day once, and no further than asked', () => {
    const { calls, rules } = counted({}, '2026-11-10', '2026-11-20');
    const lock = rangeLock(rules, '2026-11-17', false);
    expect(lock('2026-11-21')).toBe(true);
    expect(calls).toEqual(['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20']);
    expect([lock('2026-11-30'), lock('2026-11-25')]).toEqual([true, true]);
    expect(calls).toHaveLength(4);
    expect(lock('2026-11-09')).toBe(true);
    expect(calls.slice(4)).toEqual([
      '2026-11-16',
      '2026-11-15',
      '2026-11-14',
      '2026-11-13',
      '2026-11-12',
      '2026-11-11',
      '2026-11-10',
    ]);
    expect([lock('2026-11-01'), lock('2026-11-12'), lock('2026-11-19')]).toEqual([
      true,
      false,
      false,
    ]);
    expect(calls).toHaveLength(11);

    const free = counted({});
    const far = rangeLock(free.rules, '2026-11-17', false);
    expect(far('2027-11-17')).toBe(false);
    expect(free.calls).toHaveLength(365);
    expect(new Set(free.calls).size).toBe(365);
    expect(far('2027-06-01')).toBe(false);
    expect(free.calls).toHaveLength(365);
  });

  it('looks at the INSIDE_DAYS on each side of the start and no further, as rangeAllowed does', () => {
    const start = '2027-01-01';
    const last = addDays(start, INSIDE_DAYS);
    const lockWith = (holiday: string) => rangeLock(counted({}, holiday).rules, start, false);
    expect(lockWith(last)(addDays(last, 1))).toBe(true);
    expect(lockWith(addDays(last, 1))(addDays(last, 2))).toBe(false);
    expect(lockWith(addDays(start, -INSIDE_DAYS))(addDays(start, -INSIDE_DAYS - 1))).toBe(true);
    expect(lockWith(addDays(start, -INSIDE_DAYS - 1))(addDays(start, -INSIDE_DAYS - 2))).toBe(
      false,
    );
    // Each side stops there, whatever is asked after.
    const { calls, rules } = counted({});
    const far = rangeLock(rules, start, false);
    expect([far('9999-12-31'), far('0001-01-01')]).toEqual([false, false]);
    expect(calls).toHaveLength(1 + 2 * INSIDE_DAYS);
  });

  it('locks every other day while a start the rules now refuse waits, and on a restart those after it', () => {
    const rules = { ...base, min: '2026-11-18' };
    const days = ['2026-11-10', '2026-11-17', '2026-11-18', '2026-11-30'];
    expect(days.map(rangeLock(rules, '2026-11-17', false))).toEqual([true, true, true, true]);
    expect(days.map(rangeLock(rules, '2026-11-17', true))).toEqual([false, true, true, true]);
    const marked = rangeLock(
      { ...base, isDateUnavailable: holidays('2026-11-17') },
      '2026-11-17',
      true,
    );
    expect([marked('2026-11-16'), marked('2026-11-18')]).toEqual([false, true]);
  });

  it('locks by length after a start from the value only, and cuts at the first holiday after it', () => {
    const lock = rangeLock(
      { ...base, maxDays: 14, isDateUnavailable: holidays('2026-11-24') },
      '2026-11-17',
      true,
    );
    expect([lock('2026-11-25'), lock('2026-11-23'), lock('2026-11-02')]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('gives up on a day that is no date rather than walk to it, and so does rangeAllowed', () => {
    const rules = { ...base, isDateUnavailable: holidays('2026-11-20') };
    expect(rangeLock(rules, '2026-11-17', false)('2026-02-30')).toBe(false);
    expect(rangeLock(rules, '2026-02-30', false)('2026-11-21')).toBe(false);
    expect(rangeAllowed(['2026-02-30', '2026-11-21'], rules)).toBe(false);
  });
});

describe('resolvePresets, checkedDays', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetDevWarnings();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('reads ranges and functions of today into ranges, and leaves out the broken ones', () => {
    const month = vi.fn((): CalendarRange => ['2026-11-01', '2026-11-30']);
    const resolved = resolvePresets(
      [
        { label: 'Q4', value: ['2026-10-01', '2026-12-31'] },
        { label: 'This month', value: month },
        {
          label: 'Throws',
          value: () => {
            throw new Error('no');
          },
        },
        { label: 'Reversed', value: ['2026-11-30', '2026-11-01'] },
        { label: 'Word', value: 'x' as unknown as CalendarRange },
      ],
      '2026-11-14',
      1,
    );
    expect(resolved).toEqual([
      { label: 'Q4', range: ['2026-10-01', '2026-12-31'] },
      { label: 'This month', range: ['2026-11-01', '2026-11-30'] },
    ]);
    expect(month.mock.calls).toEqual([['2026-11-14', { weekStartsOn: 1 }]]);
    expect(warn.mock.calls).toEqual([
      [`${WARN_PREFIX} <DateRangePicker> a preset's value function threw; it is left out.`],
      [
        `${WARN_PREFIX} <DateRangePicker> a preset's value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.`,
      ],
    ]);
  });

  it('leaves out an entry that is not a preset with one warning, in the words of the component that owns the list', () => {
    const entries = [
      undefined,
      null,
      5,
      'Q4',
      ['2026-10-01', '2026-12-31'],
      { value: ['2026-10-01', '2026-12-31'] },
      { label: 4, value: ['2026-10-01', '2026-12-31'] },
      { label: 'Q4', value: ['2026-10-01', '2026-12-31'] },
    ] as unknown as DateRangePreset[];
    expect(resolvePresets(entries, '2026-11-14', 1)).toEqual([
      { label: 'Q4', range: ['2026-10-01', '2026-12-31'] },
    ]);
    expect(warn.mock.calls).toEqual([
      [
        `${WARN_PREFIX} <DateRangePicker> presets has an entry that is not a preset ({ label, value }); it is left out.`,
      ],
    ]);

    warn.mockClear();
    const grid = {
      list: '<DataGrid> filterRow.datePresets',
      value: '<DataGrid> filterRow.datePresets has a preset whose value',
    };
    const bad = [
      null,
      { label: 'Nothing', value: () => undefined },
      {
        label: 'Throws',
        value: () => {
          throw new Error('no');
        },
      },
      { label: 'Q4', value: ['2026-12-31', '2026-10-01'] },
    ] as unknown as DateRangePreset[];
    expect(resolvePresets(bad, '2026-11-14', 1, grid)).toEqual([]);
    expect(warn.mock.calls).toEqual([
      [
        `${WARN_PREFIX} <DataGrid> filterRow.datePresets has an entry that is not a preset ({ label, value }); it is left out.`,
      ],
      [
        `${WARN_PREFIX} <DataGrid> filterRow.datePresets has a preset whose value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.`,
      ],
      [
        `${WARN_PREFIX} <DataGrid> filterRow.datePresets has a preset whose value function threw; it is left out.`,
      ],
    ]);
  });

  it('checkedDays ignores what is not a whole number from 1, and both when minDays is more than maxDays', () => {
    expect(checkedDays(0, 2.5)).toEqual({ minDays: undefined, maxDays: undefined });
    expect(warn.mock.calls).toEqual([
      [`${WARN_PREFIX} <DateRangePicker> minDays is a whole number from 1; it is ignored.`],
      [`${WARN_PREFIX} <DateRangePicker> maxDays is a whole number from 1; it is ignored.`],
    ]);
    warn.mockClear();
    expect(checkedDays(5, 3)).toEqual({ minDays: undefined, maxDays: undefined });
    expect(warn.mock.calls).toEqual([
      [`${WARN_PREFIX} <DateRangePicker> minDays is more than maxDays; both are ignored.`],
    ]);
    warn.mockClear();
    expect(checkedDays(2, 14)).toEqual({ minDays: 2, maxDays: 14 });
    expect(checkedDays(3, 3)).toEqual({ minDays: 3, maxDays: 3 });
    expect(checkedDays(undefined, undefined)).toEqual({ minDays: undefined, maxDays: undefined });
    expect(warn).not.toHaveBeenCalled();
  });
});
