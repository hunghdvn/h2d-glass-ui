import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkedLimits, checkedTime } from './date-props';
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
});
