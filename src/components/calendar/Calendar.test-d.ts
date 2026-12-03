import { expectTypeOf, test } from 'vitest';
import { Calendar } from './Calendar';
import type { CalendarProps } from './Calendar';

/** The props of a calendar that chooses one date. */
type SingleProps = Extract<CalendarProps, { mode?: 'single' }>;

test('Calendar value takes null, so a controlled calendar can have no date', () => {
  expectTypeOf<SingleProps['value']>().toEqualTypeOf<string | null | undefined>();
  Calendar({ value: null });
  Calendar({ value: '2026-11-14', onValueChange: (value) => expectTypeOf(value).toBeString() });
  Calendar({ defaultValue: '2026-11-14' });
});

test('Calendar defaultValue does not take null, and onValueChange always gets a date', () => {
  // @ts-expect-error null is "no value" only for a controlled calendar.
  Calendar({ defaultValue: null });
  expectTypeOf<NonNullable<SingleProps['onValueChange']>>().parameter(0).toBeString();
});

test('Calendar weekStartsOn rejects a day that is not 0 to 6', () => {
  Calendar({ weekStartsOn: 0 });
  Calendar({ weekStartsOn: 6 });
  // @ts-expect-error the week has days 0 (Sunday) to 6 (Saturday).
  Calendar({ weekStartsOn: 7 });
});

test('Calendar months and dates are strings, never a Date', () => {
  // @ts-expect-error an ISO string, not a Date.
  Calendar({ value: new Date() });
  // @ts-expect-error an ISO month, not a Date.
  Calendar({ month: new Date() });
  Calendar({ min: '2026-01-01', max: '2026-12-31', today: '2026-11-04', month: '2026-11' });
});

test('Calendar mode "range" takes only a [string, string] and reports a tuple', () => {
  Calendar({
    mode: 'range',
    value: ['2026-11-12', '2026-11-16'],
    onValueChange: (value) => expectTypeOf(value).toEqualTypeOf<[string, string]>(),
  });
  Calendar({ mode: 'range', value: null });
  Calendar({ mode: 'range', defaultValue: ['2026-11-12', '2026-11-16'] });
  // @ts-expect-error a range is two dates, not one.
  Calendar({ mode: 'range', value: '2026-11-12' });
  // @ts-expect-error a range is a pair, not a list of any length.
  Calendar({ mode: 'range', value: ['2026-11-12', '2026-11-13', '2026-11-14'] });
  // @ts-expect-error a range is a pair of strings, never of Dates.
  Calendar({ mode: 'range', value: [new Date(), new Date()] });
  // @ts-expect-error null is "no value" only for a controlled calendar.
  Calendar({ mode: 'range', defaultValue: null });
});

test('Calendar in single mode takes a string, with or without mode', () => {
  Calendar({
    mode: 'single',
    value: '2026-11-12',
    onValueChange: (value) => expectTypeOf(value).toBeString(),
  });
  // @ts-expect-error a string is one date; a pair needs mode "range".
  Calendar({ value: ['2026-11-12', '2026-11-16'] });
  // @ts-expect-error the handler of a single calendar gets a string, not a tuple.
  Calendar({ mode: 'single', onValueChange: (value: [string, string]) => value });
});

test('Calendar numberOfMonths is 1 or 2, and the props of the view a range picker drives are not public', () => {
  Calendar({ numberOfMonths: 2 });
  Calendar({ mode: 'range', numberOfMonths: 1 });
  // @ts-expect-error one month or two, no more.
  Calendar({ numberOfMonths: 3 });
  // @ts-expect-error the start that waits belongs to CalendarView, which the package does not export.
  Calendar({ mode: 'range', pending: { date: '2026-11-17', restart: false } });
});
