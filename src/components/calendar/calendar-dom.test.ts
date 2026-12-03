import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Calendar } from './Calendar';
import type { CalendarProps } from './Calendar';

// The HTML of a calendar of one month, pinned before two months were added to the same component: a
// single month must keep its DOM (and so every image of it) byte for byte. A `.ts` file, so only the
// `unit` project runs it and the ids are React 19's.
describe('Calendar of one month', () => {
  it('keeps the HTML of one month', async () => {
    const html = [
      { today: '2026-11-14', defaultValue: '2026-11-17', locale: 'vi-VN', weekStartsOn: 1 },
      { mode: 'range', today: '2026-11-14', defaultValue: ['2026-11-12', '2026-11-16'] },
      {
        today: '2026-11-14',
        min: '2026-11-05',
        max: '2026-11-25',
        isDateUnavailable: (d: string) => d.endsWith('-20'),
      },
      {
        defaultMonth: '2026-02',
        today: '2026-11-14',
        labels: { previousMonth: 'Tháng trước', nextMonth: 'Tháng sau' },
      },
    ].map((props) => renderToString(createElement(Calendar, props as CalendarProps)));
    await expect(html.join('\n\n')).toMatchFileSnapshot('./__snapshots__/calendar-one-month.html');
  });
});
