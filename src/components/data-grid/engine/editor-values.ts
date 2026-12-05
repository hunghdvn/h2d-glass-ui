import { isNumber } from '../../../internal/number';
import { isIsoTime } from '../../../internal/time';
import { parseInstant, toIsoInstant } from '../../../internal/zone';
import type { ResolvedColumn } from './columns';
import { isBlank, toComparable } from './values';

/** The editors the grid makes by itself: one for each type, and two for a lookup. */
export type EditorKind =
  'string' | 'number' | 'date' | 'datetime' | 'time' | 'boolean' | 'select' | 'combobox';

/** The longest lookup a Select is used for: a longer one is a list to search, a Combobox. */
export const SELECT_LIMIT = 20;

/**
 * The editor a column gets by its type and its lookup (spec phase 6 §6.3): a lookup is a Select up to
 * `SELECT_LIMIT` items and a Combobox above, and `lookup.searchable` forces one or the other. A `datetime` is a
 * DateTimePicker in the zone its cells are shown in (`dayZone`).
 */
export function editorKind<TRow>(column: ResolvedColumn<TRow>): EditorKind {
  const { choices } = column;
  if (choices) {
    const searchable = column.column.lookup?.searchable;
    return (typeof searchable === 'boolean' ? searchable : choices.length > SELECT_LIMIT)
      ? 'combobox'
      : 'select';
  }
  switch (column.dataType) {
    case 'string':
      return 'string';
    case 'number':
      return 'number';
    case 'date':
      return 'date';
    case 'datetime':
      return 'datetime';
    case 'time':
      return 'time';
    case 'boolean':
      return 'boolean';
  }
}

/**
 * What an editor is given for the value the column holds in the row: the string of a string column (`''` for
 * a blank), the number (`null` for none), the ISO day of a date, the instant of a datetime written in UTC
 * (`toISOString`'s form, whatever the row holds: a `Date`, a number or a string with an offset), the time of a
 * time column, a boolean (`false` for a blank), and for a lookup the string of the item's value (`null` for
 * none: the Select's placeholder). The same reading the cell makes, so what the editor shows is what the cell
 * showed.
 */
export function toEditorValue<TRow>(column: ResolvedColumn<TRow>, row: TRow): unknown {
  const value = column.value(row);
  if (column.choices) return isBlank(value) ? null : String(value);
  switch (column.dataType) {
    case 'string':
      return isBlank(value) ? '' : String(value);
    case 'number':
      return isNumber(value) ? value : null;
    case 'date': {
      const day = column.filterKey(row);
      return typeof day === 'string' ? day : null;
    }
    case 'datetime': {
      const instant = toComparable(value, 'datetime');
      return typeof instant === 'number' ? toIsoInstant(instant) : null;
    }
    case 'time':
      return isIsoTime(value) ? value : null;
    case 'boolean':
      return value === true;
    default:
      return value ?? null;
  }
}

/** What an editor shows for a value that is blank: the cell of a new row whose field was never given reads as one. */
export function blankEditorValue<TRow>(column: ResolvedColumn<TRow>): unknown {
  if (column.choices) return null;
  switch (column.dataType) {
    case 'string':
      return '';
    case 'boolean':
      return false;
    default:
      return null;
  }
}

/**
 * What the editor's value is as the row holds it: the string and the number as they are, a lookup string as
 * the item's own value (a number stays a number; a string no item has is `null`), and a day as the type the
 * row held: a `Date` goes back as a `Date` at the UTC midnight of the day (a `date` column shows a `Date` by
 * its UTC day, so a local midnight would show the day before in a zone east of UTC), anything else as the ISO
 * day. An instant goes back as the type the row held too: a `Date`, a number of milliseconds, else the ISO
 * string in UTC the DateTimePicker writes. `row` is the row the value is written to, which tells the type that
 * was there.
 */
export function fromEditorValue<TRow>(
  column: ResolvedColumn<TRow>,
  editorValue: unknown,
  row: TRow,
): unknown {
  if (column.choices) {
    if (editorValue === null || editorValue === undefined) return null;
    return column.choices.find((choice) => String(choice.value) === editorValue)?.value ?? null;
  }
  if (column.dataType === 'date') {
    if (typeof editorValue !== 'string') return null;
    return column.value(row) instanceof Date ? new Date(`${editorValue}T00:00:00Z`) : editorValue;
  }
  if (column.dataType === 'datetime') {
    if (typeof editorValue !== 'string') return null;
    const held = column.value(row);
    if (held instanceof Date) return new Date(parseInstant(editorValue)!);
    return isNumber(held) ? parseInstant(editorValue) : editorValue;
  }
  return editorValue ?? null;
}

/** Whether a value is a time written with seconds, `HH:mm:ss`. */
export function hasSeconds(value: unknown): boolean {
  return isIsoTime(value) && value.length === 8;
}

/**
 * The ids of the time columns that hold seconds: some value of the column in `data` is a time written with
 * seconds. Only time columns are read, each up to its first such value. Their pickers (the filter cell, the two
 * ends of `between`, the editor) read and write seconds.
 */
export function secondsColumns<TRow>(
  columns: readonly ResolvedColumn<TRow>[],
  data: readonly TRow[],
): string[] {
  return columns
    .filter(
      (column) => column.dataType === 'time' && data.some((row) => hasSeconds(column.value(row))),
    )
    .map((column) => column.id);
}

/**
 * The precision a time editor shows: `'second'` when the value the row has saved is a time written with seconds,
 * or when the column holds seconds (`columnHasSeconds`, from `secondsColumns`), else `'minute'`. It follows the
 * saved values, not the draft, so the editor does not change while it is typed in.
 */
export function editorPrecision<TRow>(
  column: ResolvedColumn<TRow>,
  row: TRow,
  columnHasSeconds = false,
): 'minute' | 'second' {
  return columnHasSeconds || hasSeconds(column.value(row)) ? 'second' : 'minute';
}
