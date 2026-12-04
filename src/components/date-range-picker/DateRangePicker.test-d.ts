import { expectTypeOf, test } from 'vitest';
import type { CalendarRange } from '../calendar/Calendar';
import type { DateRangePickerLabels, DateRangePickerProps } from './DateRangePicker';
import { dateRangePresets } from './presets';
import type { DateRangePreset, DateRangePresetLabels } from './presets';

test('a DateRangePicker takes null for no range, and reports a range or null', () => {
  expectTypeOf<DateRangePickerProps['value']>().toEqualTypeOf<CalendarRange | null | undefined>();
  expectTypeOf<DateRangePickerProps['onValueChange']>().toEqualTypeOf<
    ((value: CalendarRange | null) => void) | undefined
  >();
  const cleared: DateRangePickerProps = { value: null };
  expectTypeOf(cleared).toBeObject();
  const set: DateRangePickerProps = { value: ['2026-11-01', '2026-11-30'] };
  expectTypeOf(set).toBeObject();
  // @ts-expect-error a string is no range
  const text: DateRangePickerProps = { value: '2026-11-01' };
  expectTypeOf(text).toBeObject();
  // @ts-expect-error dates are no range strings
  const dates: DateRangePickerProps = { value: [new Date(), new Date()] };
  expectTypeOf(dates).toBeObject();
  // @ts-expect-error a range has two ends
  const three: DateRangePickerProps = { value: ['2026-11-01', '2026-11-02', '2026-11-03'] };
  expectTypeOf(three).toBeObject();
});

test('the default value is a range or nothing, not null', () => {
  expectTypeOf<DateRangePickerProps['defaultValue']>().toEqualTypeOf<CalendarRange | undefined>();
  // @ts-expect-error an uncontrolled default is a range or nothing
  const none: DateRangePickerProps = { defaultValue: null };
  expectTypeOf(none).toBeObject();
});

test('the presets take fixed ranges, the ready-made list and a function of today', () => {
  const fixed: DateRangePickerProps = {
    presets: [{ label: 'Q4', value: ['2026-10-01', '2026-12-31'] }],
  };
  expectTypeOf(fixed).toBeObject();
  const ready: DateRangePickerProps = { presets: dateRangePresets() };
  expectTypeOf(ready).toBeObject();
  const worked: DateRangePickerProps = {
    presets: [
      {
        label: 'Today',
        value: (today, { weekStartsOn }) => {
          expectTypeOf(today).toBeString();
          expectTypeOf(weekStartsOn).toBeNumber();
          return [today, today];
        },
      },
    ],
  };
  expectTypeOf(worked).toBeObject();
  // @ts-expect-error a preset list is not a range
  const wrong: DateRangePickerProps = { presets: '2026-10-01' };
  expectTypeOf(wrong).toBeObject();
});

test('the length limits, the unavailable rule and the two names are narrow', () => {
  expectTypeOf<DateRangePickerProps['minDays']>().toEqualTypeOf<number | undefined>();
  expectTypeOf<DateRangePickerProps['maxDays']>().toEqualTypeOf<number | undefined>();
  expectTypeOf<DateRangePickerProps['allowsUnavailableInRange']>().toEqualTypeOf<
    boolean | undefined
  >();
  expectTypeOf<DateRangePickerProps['startName']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<DateRangePickerProps['endName']>().toEqualTypeOf<string | undefined>();
  // @ts-expect-error there are two names, startName and endName, and no single name
  const named: DateRangePickerProps = { name: 'leave' };
  expectTypeOf(named).toBeObject();
});

test('the labels hold eight words of the picker and the two of the calendar', () => {
  expectTypeOf<keyof DateRangePickerLabels>().toEqualTypeOf<
    | 'openCalendar'
    | 'dialog'
    | 'start'
    | 'end'
    | 'presets'
    | 'invalidDate'
    | 'unavailableDate'
    | 'incompleteRange'
    | 'previousMonth'
    | 'nextMonth'
  >();
});

test('the preset labels hold nine words, and the list is made of presets', () => {
  expectTypeOf<keyof DateRangePresetLabels>().toEqualTypeOf<
    | 'today'
    | 'yesterday'
    | 'last7Days'
    | 'last30Days'
    | 'thisWeek'
    | 'thisMonth'
    | 'lastMonth'
    | 'thisQuarter'
    | 'thisYear'
  >();
  expectTypeOf(dateRangePresets).returns.toEqualTypeOf<DateRangePreset[]>();
  expectTypeOf(dateRangePresets).parameter(0).toEqualTypeOf<DateRangePresetLabels | undefined>();
});

test('the props are a plain object', () => {
  expectTypeOf<DateRangePickerProps>().toBeObject();
});
