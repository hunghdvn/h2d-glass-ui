'use client';

import { DateRangePicker, dateRangePresets } from 'h2d-glass-ui';

// The presets are functions, so they are made here, in a Client Component, and not handed over by the
// Server Component of the page.
export function RangeField() {
  return (
    <DateRangePicker
      aria-label="Period"
      startName="from"
      endName="to"
      locale="vi-VN"
      defaultValue={['2026-11-01', '2026-11-14']}
      presets={dateRangePresets()}
    />
  );
}
