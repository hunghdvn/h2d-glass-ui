import { describe, expect, it } from 'vitest';
import { dateRangePresets } from './presets';

describe('dateRangePresets', () => {
  const P = dateRangePresets();
  const at = (today: string, weekStartsOn: 0 | 1) =>
    P.map((p) => (typeof p.value === 'function' ? p.value(today, { weekStartsOn }) : p.value));
  const R = (a: string, b: string) => [a, b];

  it('has nine presets, each a function of today, with English words', () => {
    expect(P.map((p) => p.label)).toEqual([
      'Today',
      'Yesterday',
      'Last 7 days',
      'Last 30 days',
      'This week',
      'This month',
      'Last month',
      'This quarter',
      'This year',
    ]);
    expect(P.every((p) => typeof p.value === 'function')).toBe(true);
  });

  it('takes whole periods, across months, quarters, years and a leap day', () => {
    expect(at('2026-11-14', 1)).toEqual([
      R('2026-11-14', '2026-11-14'),
      R('2026-11-13', '2026-11-13'),
      R('2026-11-08', '2026-11-14'),
      R('2026-10-16', '2026-11-14'),
      R('2026-11-09', '2026-11-15'),
      R('2026-11-01', '2026-11-30'),
      R('2026-10-01', '2026-10-31'),
      R('2026-10-01', '2026-12-31'),
      R('2026-01-01', '2026-12-31'),
    ]);
    expect(at('2026-01-01', 1)).toEqual([
      R('2026-01-01', '2026-01-01'),
      R('2025-12-31', '2025-12-31'),
      R('2025-12-26', '2026-01-01'),
      R('2025-12-03', '2026-01-01'),
      R('2025-12-29', '2026-01-04'),
      R('2026-01-01', '2026-01-31'),
      R('2025-12-01', '2025-12-31'),
      R('2026-01-01', '2026-03-31'),
      R('2026-01-01', '2026-12-31'),
    ]);
    expect(at('2026-03-31', 1)).toEqual([
      R('2026-03-31', '2026-03-31'),
      R('2026-03-30', '2026-03-30'),
      R('2026-03-25', '2026-03-31'),
      R('2026-03-02', '2026-03-31'),
      R('2026-03-30', '2026-04-05'),
      R('2026-03-01', '2026-03-31'),
      R('2026-02-01', '2026-02-28'),
      R('2026-01-01', '2026-03-31'),
      R('2026-01-01', '2026-12-31'),
    ]);
    expect(at('2024-02-29', 1)).toEqual([
      R('2024-02-29', '2024-02-29'),
      R('2024-02-28', '2024-02-28'),
      R('2024-02-23', '2024-02-29'),
      R('2024-01-31', '2024-02-29'),
      R('2024-02-26', '2024-03-03'),
      R('2024-02-01', '2024-02-29'),
      R('2024-01-01', '2024-01-31'),
      R('2024-01-01', '2024-03-31'),
      R('2024-01-01', '2024-12-31'),
    ]);
    expect(at('2026-12-31', 1)).toEqual([
      R('2026-12-31', '2026-12-31'),
      R('2026-12-30', '2026-12-30'),
      R('2026-12-25', '2026-12-31'),
      R('2026-12-02', '2026-12-31'),
      R('2026-12-28', '2027-01-03'),
      R('2026-12-01', '2026-12-31'),
      R('2026-11-01', '2026-11-30'),
      R('2026-10-01', '2026-12-31'),
      R('2026-01-01', '2026-12-31'),
    ]);
  });

  it('changes only "This week" when the week starts on Sunday', () => {
    const days = ['2026-11-14', '2026-01-01', '2026-03-31', '2024-02-29', '2026-12-31'];
    expect(days.map((t) => at(t, 0)[4])).toEqual([
      R('2026-11-08', '2026-11-14'),
      R('2025-12-28', '2026-01-03'),
      R('2026-03-29', '2026-04-04'),
      R('2024-02-25', '2024-03-02'),
      R('2026-12-27', '2027-01-02'),
    ]);
    for (const t of days)
      expect(at(t, 0).filter((_, i) => i !== 4)).toEqual(at(t, 1).filter((_, i) => i !== 4));
  });

  it('takes the words it is given, and gives a new list each call', () => {
    expect(dateRangePresets({ thisMonth: 'Tháng này' })[5]!.label).toBe('Tháng này');
    expect(dateRangePresets({ thisMonth: 'Tháng này' })[0]!.label).toBe('Today');
    expect(dateRangePresets()).not.toBe(dateRangePresets());
  });
});
