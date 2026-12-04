import { expectTypeOf, test } from 'vitest';
import type { MonthPickerLabels, MonthPickerProps } from './MonthPicker';

test('a MonthPicker takes null for no month, and reports a string or null', () => {
  expectTypeOf<MonthPickerProps['value']>().toEqualTypeOf<string | null | undefined>();
  expectTypeOf<MonthPickerProps['onValueChange']>().toEqualTypeOf<
    ((value: string | null) => void) | undefined
  >();
  const cleared: MonthPickerProps = { value: null };
  expectTypeOf(cleared).toBeObject();
  // @ts-expect-error a Date is no month string
  const dated: MonthPickerProps = { value: new Date() };
  expectTypeOf(dated).toBeObject();
});

test('the unavailable rule takes a month string', () => {
  expectTypeOf<MonthPickerProps['isMonthUnavailable']>().toEqualTypeOf<
    ((month: string) => boolean) | undefined
  >();
});

test('a MonthPicker accepts only the sizes of Input', () => {
  expectTypeOf<MonthPickerProps['size']>().toEqualTypeOf<'sm' | 'md' | 'lg' | undefined>();
  // @ts-expect-error 'xl' is not a size
  const unknownSize: MonthPickerProps = { size: 'xl' };
  expectTypeOf(unknownSize).toBeObject();
});

test('the labels hold the button, the popup, the two years and the two messages', () => {
  expectTypeOf<keyof MonthPickerLabels>().toEqualTypeOf<
    'openPicker' | 'dialog' | 'previousYear' | 'nextYear' | 'invalidMonth' | 'unavailableMonth'
  >();
});

test('the text input takes the HTML props of an input', () => {
  const props: MonthPickerProps = {
    required: true,
    name: 'period',
    placeholder: 'Pick a month',
    'aria-label': 'Period',
  };
  expectTypeOf(props).toBeObject();
  expectTypeOf<MonthPickerProps>().toBeObject();
});
