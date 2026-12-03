import { expectTypeOf, test } from 'vitest';
import type { DateTimePickerLabels, DateTimePickerProps } from './DateTimePicker';

test('a DateTimePicker takes null for no instant, and reports a string or null', () => {
  expectTypeOf<DateTimePickerProps['value']>().toEqualTypeOf<string | null | undefined>();
  expectTypeOf<DateTimePickerProps['onValueChange']>().toEqualTypeOf<
    ((value: string | null) => void) | undefined
  >();
  const cleared: DateTimePickerProps = { value: null };
  expectTypeOf(cleared).toBeObject();
  // @ts-expect-error a Date is no instant string
  const dated: DateTimePickerProps = { value: new Date() };
  expectTypeOf(dated).toBeObject();
});

test('the default value, the limits, the zone and today are strings', () => {
  expectTypeOf<DateTimePickerProps['defaultValue']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<DateTimePickerProps['min']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<DateTimePickerProps['max']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<DateTimePickerProps['timeZone']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<DateTimePickerProps['today']>().toEqualTypeOf<string | undefined>();
});

test('the step, the hour cycle, the precision and the first day of the week are narrow', () => {
  expectTypeOf<DateTimePickerProps['step']>().toEqualTypeOf<number | undefined>();
  expectTypeOf<DateTimePickerProps['hourCycle']>().toEqualTypeOf<'h12' | 'h23' | undefined>();
  expectTypeOf<DateTimePickerProps['precision']>().toEqualTypeOf<'minute' | 'second' | undefined>();
  expectTypeOf<DateTimePickerProps['weekStartsOn']>().toEqualTypeOf<
    0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined
  >();
});

test('a DateTimePicker accepts only the sizes of Input', () => {
  expectTypeOf<DateTimePickerProps['size']>().toEqualTypeOf<'sm' | 'md' | 'lg' | undefined>();
  // @ts-expect-error 'xl' is not a size
  const unknownSize: DateTimePickerProps = { size: 'xl' };
  expectTypeOf(unknownSize).toBeObject();
});

test('the labels hold the button, the popup, the column, the two messages and the months', () => {
  expectTypeOf<keyof DateTimePickerLabels>().toEqualTypeOf<
    | 'openPicker'
    | 'dialog'
    | 'time'
    | 'invalidDate'
    | 'unavailableDate'
    | 'previousMonth'
    | 'nextMonth'
  >();
});

test('the text input takes the HTML props of an input, the root takes className', () => {
  const props: DateTimePickerProps = {
    required: true,
    name: 'at',
    placeholder: 'Pick a date and a time',
    'aria-label': 'Meeting',
    onBlur: () => {},
    className: 'mine',
  };
  expectTypeOf(props).toBeObject();
  expectTypeOf<DateTimePickerProps>().toBeObject();
});
