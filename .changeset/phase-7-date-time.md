---
'h2d-glass-ui': minor
---

Phase 7 of the roadmap: dates and times.

- TimePicker: a time of day written and typed in the locale ('HH:mm', or 'HH:mm:ss' with `precision="second"`), with a list of times by `step`, `min`, `max` and `isTimeUnavailable`.
- DateTimePicker: an instant (an ISO 8601 string in UTC) typed and shown in a `timeZone`, with a calendar and a column of times; daylight saving time is handled as Temporal's `'compatible'` does.
- DateRangePicker: two dates typed in one frame, a calendar of two months, presets, `minDays`, `maxDays` and `allowsUnavailableInRange`; `dateRangePresets()` gives nine common ranges.
- MonthPicker: a month ('YYYY-MM') typed in the locale or picked from a year of twelve.
- Calendar takes `numberOfMonths` (1 or 2).
- DataGrid: a `time` column type (compared by the second, filtered, grouped, totalled with `min` and `max`, edited with a TimePicker); a `between` filter of dates and datetimes in the filter row, with a short field, a range popup and presets (`filterRow={{ datePresets }}`); a time `between` with two TimePickers, across midnight when From is after To; `weekStartsOn`; new labels (`filterRangeName` and seven `controls` words).
- DataGrid: typing a day in the date filter cell (the DatePicker of a `date` or `datetime` column) and then moving to another cell now leaves the focus where it was moved, in a standard grid and in a virtual one; before, the grid took it back to the filter cell. The new time cells and the ends of the range popup keep the focus the same way.
- DataGrid: a `Date` held in a `date` column stays a `Date` when its editor is emptied and given a day again before the row is saved, or when the cell is cleared and set again in one batch; before, the day went back as an ISO string.
- DataGrid: the editor cell of a `date` or `datetime` column keeps its focus frame while the focus is in its calendar or its column of times; Chromium and Safari dropped it as soon as the focus went into the popup.

Two changes of behaviour for an existing grid:

With `editing` on, a `datetime` column now has an editor of its own, a DateTimePicker in the zone the column shows, and writes back the type the row held (a `Date`, a number of milliseconds or an ISO string). Give the column `allowEditing: false` to keep it read-only as before; a column's own `editor` still wins.

In the filter row, the `between` filter of a `date` or `datetime` column is now a short field with a range popup, in place of the grid's popover of two DatePickers with OK and Cancel: an end applies as soon as its input is left, with no OK, and two days typed in the wrong order swap (they used to be applied as typed, and no row matched). The popup shows the nine English presets of `dateRangePresets()` by default, also in a grid whose labels are translated (give `filterRow={{ datePresets: dateRangePresets({ … }) }}` with your words, or `datePresets: false` to turn them off), and the field's name now carries the range once one is set ("Filter Placed, November 5, 2026 to November 6, 2026"), so `getByRole('combobox', { name: 'Filter Placed' })` finds it only while it holds no range.
