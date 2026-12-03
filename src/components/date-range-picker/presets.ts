/** The ranges a DateRangePicker offers ready-made. Pure and server-safe: no 'use client'. */

import type { CalendarRange } from '../calendar/Calendar';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from '../../internal/date';

/** A ready-made range: a fixed one, or one worked out from today when the popup opens. */
export interface DateRangePreset {
  label: string;
  value: CalendarRange | ((today: string, options: { weekStartsOn: number }) => CalendarRange);
}

/** The words of `dateRangePresets`, each in English by default. */
export interface DateRangePresetLabels {
  /** "Today" */
  today?: string;
  /** "Yesterday" */
  yesterday?: string;
  /** "Last 7 days" */
  last7Days?: string;
  /** "Last 30 days" */
  last30Days?: string;
  /** "This week" */
  thisWeek?: string;
  /** "This month" */
  thisMonth?: string;
  /** "Last month" */
  lastMonth?: string;
  /** "This quarter" */
  thisQuarter?: string;
  /** "This year" */
  thisYear?: string;
}

/**
 * Nine ranges, each a whole period worked out from today: today, yesterday, the last 7 and 30 days, and
 * this week, this month, last month, this quarter, this year. A new list each call. Its values are
 * functions, so it reaches a DateRangePicker from a client component only.
 */
export function dateRangePresets(labels?: DateRangePresetLabels): DateRangePreset[] {
  return [
    { label: labels?.today ?? 'Today', value: (today) => [today, today] },
    {
      label: labels?.yesterday ?? 'Yesterday',
      value: (today) => [addDays(today, -1), addDays(today, -1)],
    },
    { label: labels?.last7Days ?? 'Last 7 days', value: (today) => [addDays(today, -6), today] },
    { label: labels?.last30Days ?? 'Last 30 days', value: (today) => [addDays(today, -29), today] },
    {
      label: labels?.thisWeek ?? 'This week',
      value: (today, { weekStartsOn }) => [
        startOfWeek(today, weekStartsOn),
        endOfWeek(today, weekStartsOn),
      ],
    },
    {
      label: labels?.thisMonth ?? 'This month',
      value: (today) => [startOfMonth(today), endOfMonth(today)],
    },
    {
      label: labels?.lastMonth ?? 'Last month',
      value: (today) => {
        const day = addMonths(startOfMonth(today), -1);
        return [day, endOfMonth(day)];
      },
    },
    {
      label: labels?.thisQuarter ?? 'This quarter',
      value: (today) => [startOfQuarter(today), endOfQuarter(today)],
    },
    {
      label: labels?.thisYear ?? 'This year',
      value: (today) => [startOfYear(today), endOfYear(today)],
    },
  ];
}
