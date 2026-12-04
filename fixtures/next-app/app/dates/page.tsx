// A Server Component: its date and time pickers are rendered here, on the server, in Vietnamese, and
// the form that echoes what it would send is a Client Component.
import { DateTimePicker, MonthPicker, TimePicker } from 'h2d-glass-ui';
import { FormEcho } from './form-echo';
import { RangeField } from './range-field';

export default function DatesPage() {
  return (
    <main style={{ margin: '32px auto', maxWidth: 640, padding: '0 16px' }}>
      <FormEcho>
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
        <RangeField />
      </FormEcho>
    </main>
  );
}
