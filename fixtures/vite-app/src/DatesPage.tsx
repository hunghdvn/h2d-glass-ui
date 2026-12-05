// The date and time pickers on the client with React 18.3: the same controls as the Next.js
// fixture's /dates page, in a form that prints what it would send.
import {
  Button,
  DateRangePicker,
  DateTimePicker,
  MonthPicker,
  TimePicker,
  dateRangePresets,
} from 'h2d-glass-ui';
import { useEffect, useState } from 'react';

// `data-hydrated` tells the check that React has attached its event handlers.
export function DatesPage() {
  const [hydrated, setHydrated] = useState(false);
  const [sent, setSent] = useState('');
  useEffect(() => setHydrated(true), []);
  return (
    <main style={{ margin: '32px auto', maxWidth: 640, padding: '0 16px' }}>
      <form
        data-hydrated={hydrated ? '' : undefined}
        style={{ display: 'grid', gap: 16, justifyItems: 'start' }}
        onSubmit={(event) => {
          event.preventDefault();
          const entries = [...new FormData(event.currentTarget)];
          setSent(entries.map(([name, value]) => `${name}=${String(value)}`).join('\n'));
        }}
      >
        <TimePicker aria-label="Start" name="start" locale="vi-VN" defaultValue="08:30" />
        <DateTimePicker
          aria-label="Meeting"
          name="meeting"
          locale="vi-VN"
          timeZone="Asia/Ho_Chi_Minh"
          defaultValue="2026-11-14T07:30:00.000Z"
        />
        <DateTimePicker
          aria-label="Local"
          name="local"
          locale="vi-VN"
          defaultValue="2026-11-14T07:30:00.000Z"
        />
        <MonthPicker aria-label="Period" name="period" locale="vi-VN" defaultValue="2026-10" />
        <DateRangePicker
          aria-label="Range"
          startName="from"
          endName="to"
          locale="vi-VN"
          defaultValue={['2026-11-01', '2026-11-14']}
          presets={dateRangePresets()}
        />
        <Button type="submit">Send</Button>
        <output data-form style={{ whiteSpace: 'pre' }}>
          {sent}
        </output>
      </form>
    </main>
  );
}
