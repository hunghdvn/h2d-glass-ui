---
'h2d-glass-ui': minor
---

Phase 7 of the roadmap: dates and times.

- TimePicker: a time of day written and typed in the locale ('HH:mm', or 'HH:mm:ss' with `precision="second"`), with a list of times by `step`, `min`, `max` and `isTimeUnavailable`.
- DateTimePicker: an instant (an ISO 8601 string in UTC) typed and shown in a `timeZone`, with a calendar and a column of times; daylight saving time is handled as Temporal's `'compatible'` does.
- DateRangePicker: two dates typed in one frame, a calendar of two months, presets, `minDays`, `maxDays` and `allowsUnavailableInRange`; `dateRangePresets()` gives nine common ranges.
- MonthPicker: a month ('YYYY-MM') typed in the locale or picked from a year of twelve.
- Calendar takes `numberOfMonths` (1 or 2).
- DataGrid: a `time` column type (compared by the second, filtered, grouped, totalled with `min` and `max`, edited with a TimePicker); a `between` filter of dates and datetimes in the filter row, with a short field, a range popup and presets (`filterRow={{ datePresets }}`); a time `between` with two TimePickers; `weekStartsOn`; new labels (`filterRangeName` and seven `controls` words).
- DataGrid: typing in a date or time filter cell and then moving to another cell, or between the ends of a range, now leaves the focus where it was moved; before, the grid took it back to the filter cell.

One change of behaviour: with `editing` on, a `datetime` column now has an editor of its own, a DateTimePicker in the zone the column shows, and writes back the type the row held (a `Date`, a number of milliseconds or an ISO string). Give the column `allowEditing: false` to keep it read-only as before; a column's own `editor` still wins.
