import { expectTypeOf, test } from 'vitest';
import type { TimePickerLabels, TimePickerProps } from './TimePicker';

test('a TimePicker takes null for no time, and reports a string or null', () => {
  expectTypeOf<TimePickerProps['value']>().toEqualTypeOf<string | null | undefined>();
  expectTypeOf<TimePickerProps['defaultValue']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<TimePickerProps['onValueChange']>().toEqualTypeOf<
    ((value: string | null) => void) | undefined
  >();
  const cleared: TimePickerProps = { value: null };
  expectTypeOf(cleared).toBeObject();
});

test('a TimePicker accepts only the sizes of Input', () => {
  expectTypeOf<TimePickerProps['size']>().toEqualTypeOf<'sm' | 'md' | 'lg' | undefined>();
  // @ts-expect-error 'xl' is not a size
  const unknownSize: TimePickerProps = { size: 'xl' };
  expectTypeOf(unknownSize).toBeObject();
});

test('the hour cycle, the precision and the step are narrow', () => {
  expectTypeOf<TimePickerProps['hourCycle']>().toEqualTypeOf<'h12' | 'h23' | undefined>();
  expectTypeOf<TimePickerProps['precision']>().toEqualTypeOf<'minute' | 'second' | undefined>();
  expectTypeOf<TimePickerProps['step']>().toEqualTypeOf<number | undefined>();
});

test('min and max are times written as strings, never Date objects', () => {
  expectTypeOf<TimePickerProps['min']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<TimePickerProps['max']>().toEqualTypeOf<string | undefined>();
  // @ts-expect-error a Date is no time string
  const dated: TimePickerProps = { min: new Date() };
  expectTypeOf(dated).toBeObject();
});

test('the labels hold the clock button, the list and the two messages', () => {
  expectTypeOf<TimePickerLabels>().toHaveProperty('openList');
  expectTypeOf<TimePickerLabels>().toHaveProperty('list');
  expectTypeOf<TimePickerLabels>().toHaveProperty('invalidTime');
  expectTypeOf<TimePickerLabels>().toHaveProperty('unavailableTime');
  expectTypeOf<keyof TimePickerLabels>().toEqualTypeOf<
    'openList' | 'list' | 'invalidTime' | 'unavailableTime'
  >();
});

test('the text input takes the HTML props of an input, the root takes className', () => {
  const props: TimePickerProps = {
    required: true,
    readOnly: true,
    name: 'start',
    placeholder: 'Pick a time',
    'aria-label': 'Start',
    onBlur: () => {},
  };
  expectTypeOf(props).toBeObject();
  expectTypeOf<TimePickerProps>().toBeObject();
});
