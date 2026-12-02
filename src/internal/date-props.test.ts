import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkedLimits, checkedTime, checkedTimeOptions } from './date-props';
import { WARN_PREFIX, resetDevWarnings } from './warn';

describe('date-props', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetDevWarnings();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('checkedTime ignores a time that is not HH:mm or HH:mm:ss, with one warning', () => {
    expect(checkedTime('TimePicker', 'value', '8:30')).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      `${WARN_PREFIX} <TimePicker> value is not a time written HH:mm or HH:mm:ss; it is ignored.`,
    );
  });

  it('checkedTime keeps a good time and says nothing about no value', () => {
    expect(checkedTime('TimePicker', 'value', '08:30')).toBe('08:30');
    expect(checkedTime('TimePicker', 'value', '08:30:00')).toBe('08:30:00');
    expect(checkedTime('TimePicker', 'value', null)).toBeUndefined();
    expect(checkedTime('TimePicker', 'value', undefined)).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it('checkedLimits drops both time limits when min is after max', () => {
    expect(checkedLimits('TimePicker', '22:00', '06:00', 'time')).toEqual({
      min: undefined,
      max: undefined,
    });
    expect(warn).toHaveBeenCalledWith(
      `${WARN_PREFIX} <TimePicker> min is after max; both are ignored. A range that passes midnight is not supported.`,
    );
  });

  it('checkedLimits drops only the time limit that cannot be read', () => {
    expect(checkedLimits('TimePicker', '07:00', 'soon', 'time')).toEqual({
      min: '07:00',
      max: undefined,
    });
    expect(warn).toHaveBeenCalledWith(
      `${WARN_PREFIX} <TimePicker> max is not a time written HH:mm or HH:mm:ss; it is ignored.`,
    );
  });

  it('checkedLimits keeps the old words for dates', () => {
    expect(checkedLimits('DatePicker', '2026-12-01', '2026-11-01')).toEqual({
      min: undefined,
      max: undefined,
    });
    expect(warn).toHaveBeenCalledWith(
      `${WARN_PREFIX} DatePicker: min (2026-12-01) is after max (2026-11-01); both are ignored.`,
    );
  });

  it('checkedTimeOptions replaces step, precision and hourCycle that make no sense, warning in that order', () => {
    expect(
      checkedTimeOptions('DateTimePicker', { step: 0, hourCycle: 'h24', precision: 'hour' }),
    ).toEqual({ step: 30, hourCycle: undefined, precision: 'minute' });
    expect(warn.mock.calls).toEqual([
      [
        `${WARN_PREFIX} <DateTimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.`,
      ],
      [`${WARN_PREFIX} <DateTimePicker> precision is 'minute' or 'second'; 'minute' is used.`],
      [
        `${WARN_PREFIX} <DateTimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.`,
      ],
    ]);
  });

  it('checkedTimeOptions keeps options that make sense, and says nothing', () => {
    expect(
      checkedTimeOptions('DateTimePicker', { step: 15, hourCycle: 'h12', precision: 'second' }),
    ).toEqual({ step: 15, hourCycle: 'h12', precision: 'second' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('checkedTimeOptions takes 30 for a step that is not a whole number of minutes from 1 to 1440', () => {
    const stepOf = (step: number) =>
      checkedTimeOptions('DateTimePicker', { step, hourCycle: undefined, precision: 'minute' })
        .step;
    expect(stepOf(1.5)).toBe(30);
    expect(stepOf(1441)).toBe(30);
    expect(stepOf(Number.NaN)).toBe(30);
    expect(stepOf(1)).toBe(1);
    expect(stepOf(1440)).toBe(1440);
  });
});
