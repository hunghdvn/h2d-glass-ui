import { formatDate, formatShortDate, isIsoDate } from '../../../internal/date';
import { collator, numberFormat } from '../../../internal/intl';
import { isNumber, parseNumber } from '../../../internal/number';
import { isIsoTime, timeToSeconds } from '../../../internal/time';
import { containsFolded, foldText } from '../../../internal/text-fold';
import type {
  DataGridColumnFilter,
  DataGridFilter,
  DataGridFilterOperator,
  DataGridLabels,
} from '../types';
import { isDataColumn } from './columns';
import type { ResolvedColumn } from './columns';
import { operatorsFor } from './operators';
import { compareListed, keySortKey, listedValue } from './listing';
import type { Comparable } from './values';
import { isBlank } from './values';

export { operatorsFor };

/** The filter of a grid that filters nothing. It is frozen and shared: write a new one to change it. */
export const EMPTY_FILTER: DataGridFilter = Object.freeze({});

/** How many values the header filter lists before it says there are more (spec phase 6 §6.3). */
export const DISTINCT_LIMIT = 500;

/**
 * The texts and keys of the cells, as the cache of `createTextCache` keeps them: what the search, the
 * filter row and the lists read, so a cell is written, folded and keyed once for every step that wants it.
 */
export interface TextReader<TRow> {
  text(row: TRow, column: { id: string; text(row: TRow): string }): string;
  folded(row: TRow, column: { id: string; text(row: TRow): string }): string;
  /** The key the cell is filtered by, `filterKey` of the column made once per row and column. */
  key(row: TRow, column: { id: string; filterKey(row: TRow): unknown }): unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A number typed in a filter cell, read the way the grid's locale writes it ("1,000.5" in `en-US`,
 * "1.000,5" in `vi-VN`); `null` for text that is no number and for no text. The one read of a typed
 * number: the cell, the `between` editor and the engine agree on it.
 */
export function parseFilterNumber(text: string, locale: string): number | null {
  const number = parseNumber(text, locale);
  return Number.isNaN(number) ? null : number;
}

/**
 * A number as a filter cell shows it for the user to edit: the way the grid's locale types it, with no
 * grouping and every digit, so `parseFilterNumber` reads it back to the same number.
 */
export function formatFilterNumber(value: number, locale: string): string {
  return numberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(value);
}

/**
 * The condition the filter holds for a column id. `columns` is a record keyed by ids, so it is read as
 * an own property: a column whose id is `constructor` or `toString` has no condition by inheritance.
 */
export function conditionOf(filter: DataGridFilter, id: string): DataGridColumnFilter | undefined {
  const columns: unknown = filter.columns;
  if (!isRecord(columns) || !Object.hasOwn(columns, id)) return undefined;
  const condition = columns[id];
  return isRecord(condition) ? condition : undefined;
}

// The condition of a column that has a filter at all: the column of boxes has none.
function conditionOfColumn<TRow>(
  filter: DataGridFilter,
  column: ResolvedColumn<TRow>,
): DataGridColumnFilter | undefined {
  return isDataColumn(column) ? conditionOf(filter, column.id) : undefined;
}

// Whether `value` is `[from, to]` with at least one end that `reads` accepts.
function hasEnd(value: unknown, reads: (end: unknown) => boolean): boolean {
  return Array.isArray(value) && (reads(value[0]) || reads(value[1]));
}

// The operator a row condition uses: its own, or the first one the column offers.
function operatorOf<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter,
): DataGridFilterOperator | undefined {
  return condition.operator ?? column.operators[0];
}

// Whether the value is one the column reads with this operator: a string for a string column, a
// finite number for a number, an ISO day for a date and a datetime, a boolean, and for a lookup any
// value that is not blank. `between` needs `[from, to]` with at least one end of that kind.
function isUsable<TRow>(
  column: ResolvedColumn<TRow>,
  operator: DataGridFilterOperator,
  value: unknown,
): boolean {
  if (column.choices) return !isBlank(value);
  const between = operator === 'between';
  switch (column.dataType) {
    case 'string':
      // A text that folds to nothing (only combining marks) is no text to look for.
      return typeof value === 'string' && foldText(value) !== '';
    case 'boolean':
      return typeof value === 'boolean';
    case 'number':
      return between ? hasEnd(value, isNumber) : isNumber(value);
    case 'date':
    case 'datetime':
      return between ? hasEnd(value, isIsoDate) : isIsoDate(value);
    case 'time':
      return between ? hasEnd(value, isIsoTime) : isIsoTime(value);
  }
}

/**
 * The operator a filter cell shows for a column: the one the condition holds when the column offers it, else
 * the column's first (a held operator the column does not offer filters nothing, so the cell does not show it).
 * `undefined` for a column with no operator.
 */
export function shownOperator<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter | undefined,
): DataGridFilterOperator | undefined {
  const held = condition?.operator;
  return held !== undefined && column.operators.includes(held) ? held : column.operators[0];
}

/**
 * Whether a row condition filters: the column offers its operator (the first one when it names none)
 * and its value is one the column reads. A condition that does not is held in the state and ignored.
 * Whether it filters does not depend on `allowFiltering`: that is about the cell.
 */
export function rowConditionFilters<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter | undefined,
): boolean {
  if (!condition) return false;
  const operator = operatorOf(column, condition);
  return (
    operator !== undefined &&
    column.operators.includes(operator) &&
    isUsable(column, operator, condition.value)
  );
}

/**
 * Whether a header condition filters: it holds a list of values. An empty list keeps no row, as a
 * user who cleared every box asked; `exclude` with no value keeps every row, so it filters nothing.
 */
export function headerConditionFilters(condition: DataGridColumnFilter | undefined): boolean {
  if (!condition || !Array.isArray(condition.values)) return false;
  return !(condition.exclude === true && condition.values.length === 0);
}

/** Whether the column has a condition that filters, of either part. */
export function columnFilters<TRow>(filter: DataGridFilter, column: ResolvedColumn<TRow>): boolean {
  const condition = conditionOfColumn(filter, column);
  return rowConditionFilters(column, condition) || headerConditionFilters(condition);
}

/**
 * The search as it is looked for: trimmed and folded, and `''` when there is none or nothing is left
 * of it. The one reading of a search: the search step, the marks in the cells and "is the grid
 * filtering" all ask it, so what is looked for, what is marked and what is said cannot differ.
 */
export function foldedSearch(search: string | undefined): string {
  return typeof search === 'string' ? foldText(search.trim()) : '';
}

/**
 * Whether the grid is filtering: there is a search, or the conditions are enabled and some column has
 * a condition that filters. Every part that asks "is it filtered" (the empty state, the announcement,
 * the funnel's fill) asks this and `columnFilters`.
 */
export function isFiltering<TRow>(
  filter: DataGridFilter,
  columns: readonly ResolvedColumn<TRow>[],
): boolean {
  if (foldedSearch(filter.search) !== '') return true;
  return filter.enabled !== false && hasConditions(filter, columns);
}

type RowTest<TRow> = (row: TRow) => boolean;

// The ends of a `between` value of a time column as seconds; an end that is no time stays open (`null`).
function seconds(value: unknown): [number | null, number | null] {
  const [from, to]: unknown[] = Array.isArray(value) ? value : [];
  return [isIsoTime(from) ? timeToSeconds(from) : null, isIsoTime(to) ? timeToSeconds(to) : null];
}

// `[from, to]` of a time column as the test of a time in seconds, both ends included. A From after its To is a
// range across midnight: a time from From on, or up to To. An open end is open, as in `range`.
function timeRange(value: unknown): (key: number) => boolean {
  const ends = seconds(value);
  const [from, to] = ends;
  if (from !== null && to !== null && from > to) return (key) => key >= from || key <= to;
  return range(ends, isNumber);
}

// A comparison of the key of a row with the value, by each ordered operator.
function ordered<T extends number | string>(
  operator: DataGridFilterOperator,
  value: T,
): ((key: T) => boolean) | undefined {
  switch (operator) {
    case '=':
      return (key) => key === value;
    case '<>':
      return (key) => key !== value;
    case '<':
      return (key) => key < value;
    case '>':
      return (key) => key > value;
    case '<=':
      return (key) => key <= value;
    case '>=':
      return (key) => key >= value;
    default:
      return undefined;
  }
}

// `[from, to]` as the ends that `read` accepts; an end that is not one is `undefined`, which is open.
function endsOf<T extends number | string>(
  value: unknown,
  read: (end: unknown) => end is T,
): [T | undefined, T | undefined] {
  const [from, to]: unknown[] = Array.isArray(value) ? value : [];
  return [read(from) ? from : undefined, read(to) ? to : undefined];
}

// `[from, to]` as the test of a key between its ends, both included.
function range<T extends number | string>(
  value: unknown,
  read: (end: unknown) => end is T,
): (key: T) => boolean {
  const [low, high] = endsOf(value, read);
  return (key) => (low === undefined || key >= low) && (high === undefined || key <= high);
}

/**
 * The two ends of the value of a `between` condition as the column reads them: a number for a number column,
 * an ISO day for a date or a datetime; an end that is no such value, or is missing, is `undefined` and open.
 * The filter reads its ends with this, and so do the cell and the editor that show them.
 */
export function rangeEnds<TRow>(
  column: ResolvedColumn<TRow>,
  value: unknown,
): [number | string | undefined, number | string | undefined] {
  if (column.dataType === 'number') return endsOf(value, isNumber);
  return endsOf(value, column.dataType === 'time' ? isIsoTime : isIsoDate);
}

// The test of a row condition, made once for a whole list: the query folded, the number and the days
// read. A blank cell passes `<>` and `notContains` alone (spec phase 6 §6.3).
function rowTest<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter | undefined,
  read: TextReader<TRow>,
): RowTest<TRow> | undefined {
  if (!condition || !rowConditionFilters(column, condition)) return undefined;
  const operator = operatorOf(column, condition)!;
  const value = condition.value;

  if (column.choices || column.dataType === 'boolean') {
    return (row) => read.key(row, column) === value;
  }

  if (column.dataType === 'string') {
    const query = foldText(value as string);
    switch (operator) {
      case 'contains':
        return (row) => read.folded(row, column).includes(query);
      case 'notContains':
        return (row) => !read.folded(row, column).includes(query);
      case 'startsWith':
        return (row) => read.folded(row, column).startsWith(query);
      case 'endsWith':
        return (row) => read.folded(row, column).endsWith(query);
      case '=':
        return (row) => read.folded(row, column) === query;
      default:
        return (row) => read.folded(row, column) !== query;
    }
  }

  if (column.dataType === 'number') {
    const test =
      operator === 'between' ? range(value, isNumber) : ordered(operator, value as number)!;
    return (row) => {
      const key = read.key(row, column);
      return typeof key === 'number' ? test(key) : operator === '<>';
    };
  }

  // A time is compared by its seconds, so 08:30 and 08:30:00 are one. A key that is no time meets none. A
  // `between` whose From is after its To is a range across midnight (`timeRange`).
  if (column.dataType === 'time') {
    const test =
      operator === 'between'
        ? timeRange(value)
        : ordered(operator, timeToSeconds(value as string))!;
    return (row) => {
      const key = read.key(row, column);
      return isIsoTime(key) ? test(timeToSeconds(key)) : operator === '<>';
    };
  }

  // A date and a datetime: ISO days, which compare as text. A key that is no day (the text a `format`
  // function writes for a value the type cannot read) meets no day, as a blank does not.
  const test =
    operator === 'between' ? range(value, isIsoDate) : ordered(operator, value as string)!;
  return (row) => {
    const key = read.key(row, column);
    return typeof key === 'string' && isIsoDate(key) ? test(key) : operator === '<>';
  };
}

// The test of a header condition: the key of the row is in the values (or is not, with `exclude`).
function headerTest<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter | undefined,
  read: TextReader<TRow>,
): RowTest<TRow> | undefined {
  if (!condition || !headerConditionFilters(condition)) return undefined;
  // `null` is the blank; a blank that came through a form of JSON that drops it is `undefined`.
  const values = new Set<unknown>(
    (condition.values as unknown[]).map((v) => (v === undefined ? null : v)),
  );
  return condition.exclude === true
    ? (row) => !values.has(read.key(row, column))
    : (row) => values.has(read.key(row, column));
}

/**
 * Whether the row passes the row condition of its column: strings on the column's text, folded
 * (`contains`, `notContains`, `startsWith`, `endsWith`, `=`, `<>`); numbers on the number; dates and
 * datetimes on their calendar day; `between` includes both ends, and an end that is blank is open (for
 * times, a From after its To is a range across midnight); a lookup and a boolean `=` on the value. A blank cell passes `<>` and `notContains` and nothing else.
 * A condition that does not filter (`rowConditionFilters`) passes every row.
 */
export function matchesRow<TRow>(
  column: ResolvedColumn<TRow>,
  row: TRow,
  condition: DataGridColumnFilter,
  read: TextReader<TRow>,
): boolean {
  return rowTest(column, condition, read)?.(row) ?? true;
}

/**
 * Whether the row passes the header condition of its column: its filter key is in `values`, or with
 * `exclude` is not. A condition that does not filter (`headerConditionFilters`) passes every row.
 */
export function matchesHeader<TRow>(
  column: ResolvedColumn<TRow>,
  row: TRow,
  condition: DataGridColumnFilter,
  read: TextReader<TRow>,
): boolean {
  return headerTest(column, condition, read)?.(row) ?? true;
}

/**
 * The rows with the query in the text of at least one of `columns`, case and diacritics aside
 * (`foldText`). The caller gives the columns that are shown and allow searching. The query is trimmed,
 * and with nothing to look for the very array comes back.
 */
export function searchRows<TRow>(
  rows: readonly TRow[],
  columns: readonly ResolvedColumn<TRow>[],
  query: string,
  read: TextReader<TRow>,
): readonly TRow[] {
  const folded = foldedSearch(query);
  if (folded === '') return rows;
  return rows.filter((row) =>
    columns.some((column) => containsFolded(read.folded(row, column), folded)),
  );
}

/**
 * The rows that pass every condition of every column given (all the resolved ones, the hidden too),
 * the row part and the header part of a column joined by "and". Nothing is filtered with `enabled:
 * false`; `except` leaves the conditions of one column out, which is how the header filter lists the
 * values of a column narrowed by the others. When no condition filters, or no row is left out, the very
 * array comes back. The search is not a condition: `searchRows` does it.
 */
export function filterRows<TRow>(
  rows: readonly TRow[],
  columns: readonly ResolvedColumn<TRow>[],
  filter: DataGridFilter,
  read: TextReader<TRow>,
  except?: string,
): readonly TRow[] {
  if (filter.enabled === false) return rows;
  const tests: RowTest<TRow>[] = [];
  for (const column of columns) {
    if (column.id === except) continue;
    const condition = conditionOfColumn(filter, column);
    if (!condition) continue;
    const onRow = rowTest(column, condition, read);
    if (onRow) tests.push(onRow);
    const onHeader = headerTest(column, condition, read);
    if (onHeader) tests.push(onHeader);
  }
  if (tests.length === 0) return rows;
  const kept = rows.filter((row) => tests.every((test) => test(row)));
  return kept.length === rows.length ? rows : kept;
}

/** One value of the header filter's list and what is written for it; `null` is the blank. */
export interface DistinctItem {
  value: unknown;
  text: string;
}

export interface DistinctOptions {
  /** Values to list that the rows may not hold: the ones the column's condition names. */
  named?: readonly unknown[];
  /** The most items to give; 500 when left out. */
  limit?: number;
  /** The locale the order of the text is by, as the grid's sort has it; `'en-US'` when left out. */
  locale?: string;
}

/**
 * The values the header filter lists for a column: the column's filter keys on `rows`, each once, with
 * the text of its first row, in the order the column sorts (its `sortKey` of that row, so a `sortValue`
 * orders them, and a lookup is ordered by its text), and the blank last as `null` with no text of its
 * own. A datetime is listed by its day and ordered by it, found and named days alike: a `sortValue`
 * orders the rows, not the days. `named` adds the values a condition names that no row holds.
 * `total` counts them all, and `items` are the first `limit` of them (the list narrows them by its own
 * search: `foldedSearch` and the text of each). A column with its own list (`headerFilter.values`, for a server grid) lists
 * that, in its order, and reads no row.
 */
export function distinctValues<TRow>(
  rows: readonly TRow[],
  column: ResolvedColumn<TRow>,
  options: DistinctOptions,
  read: TextReader<TRow>,
): { items: DistinctItem[]; total: number } {
  const { named = [], limit = DISTINCT_LIMIT, locale = 'en-US' } = options;
  // `null` is the blank; a blank that came through a form of JSON that drops it is `undefined`.
  const namedKeys = named.map((value) => (value === undefined ? null : value));

  let items: DistinctItem[];
  if (column.headerValues) {
    items = column.headerValues.map(({ value, text }) => ({ value, text }));
    const listed = new Set(items.map((item) => item.value));
    for (const value of namedKeys) {
      if (listed.has(value)) continue;
      listed.add(value);
      items.push({ value, text: column.keyText(value) });
    }
  } else {
    const found = new Map<unknown, { text: string; sortKey: Comparable }>();
    let blank = false;
    for (const row of rows) {
      const key = read.key(row, column);
      if (key === null) {
        blank = true;
      } else if (!found.has(key)) {
        const { text, sortKey } = listedValue(row, column, read);
        found.set(key, { text, sortKey });
      }
    }
    for (const value of namedKeys) {
      if (value === null) blank = true;
      else if (!found.has(value)) {
        const text = column.keyText(value);
        found.set(value, { text, sortKey: keySortKey(column, value, text) });
      }
    }
    const compareText = collator(locale, { numeric: true }).compare;
    const order = [...found].map(([value, { text, sortKey }], index) => ({
      item: { value, text },
      sortKey,
      index,
    }));
    order.sort((a, b) => compareListed(a.sortKey, b.sortKey, compareText) || a.index - b.index);
    items = order.map(({ item }) => item);
    // The blank is always the last, whatever the others sort by.
    if (blank) items.push({ value: null, text: '' });
  }

  return { items: items.slice(0, limit), total: items.length };
}

/**
 * The condition that the OK of the header filter stores, from the keys of every item of the list and
 * the keys that are checked. All checked is no condition (`undefined`); more than half is `exclude`
 * with the ones that are not checked, which is shorter to keep; else the ones that are checked.
 * None checked is `values: []`, a condition that keeps no row, as the user asked. A checked key the
 * list does not hold is left out; the values come in the order of the list.
 */
export function headerSelection(
  all: readonly unknown[],
  checked: readonly unknown[],
): { values: unknown[]; exclude: boolean } | undefined {
  const on = new Set(checked);
  const checkedKeys = all.filter((key) => on.has(key));
  if (checkedKeys.length === all.length) return undefined;
  if (checkedKeys.length * 2 > all.length) {
    return { values: all.filter((key) => !on.has(key)), exclude: true };
  }
  return { values: checkedKeys, exclude: false };
}

/**
 * Whether the list of the header filter of a column is narrowed: it shows less than the column holds. A
 * client grid narrows it by the search and by the conditions of the other columns that filter (not the
 * column's own, and none while `enabled` is false); a column with its own list (`headerFilter.values`)
 * is always narrowed there, whatever the search says, since its rows may hold values the list does not
 * name, which the user never saw. A server grid lists the values of the page, unless the column has its
 * own list (the app's list is then the server's values). A column the grid does not have has no list to
 * narrow.
 */
export function listIsNarrowed<TRow>(
  filter: DataGridFilter,
  columns: readonly ResolvedColumn<TRow>[],
  columnId: string,
  remote: boolean,
): boolean {
  const column = columns.find((candidate) => candidate.id === columnId);
  if (!column) return false;
  if (column.headerValues) return !remote;
  if (remote || foldedSearch(filter.search) !== '') return true;
  return (
    filter.enabled !== false &&
    columns.some((other) => other.id !== columnId && columnFilters(filter, other))
  );
}

/**
 * The condition that the OK of the header filter stores for a list that is narrowed, from the keys of
 * every item of the list, the keys that are checked and the condition the column holds. The values the
 * list does not show are left as they were: a `values` condition stays `values` with the checked keys
 * (all checked included: it is still a list, and a value hidden from the list stays out of it); an
 * `exclude` condition, or none, becomes `exclude` with the keys that are not checked, which leaves a
 * hidden value in, and none unchecked is no condition. `headerSelection` is the rule of a list that
 * shows everything.
 */
export function narrowedSelection(
  all: readonly unknown[],
  checked: readonly unknown[],
  held: DataGridColumnFilter | undefined,
): { values: unknown[]; exclude: boolean } | undefined {
  const on = new Set(checked);
  if (headerConditionFilters(held) && held?.exclude !== true) {
    return { values: all.filter((key) => on.has(key)), exclude: false };
  }
  const unchecked = all.filter((key) => !on.has(key));
  return unchecked.length === 0 ? undefined : { values: unchecked, exclude: true };
}

// Two values of a condition: primitives and dates by value, a list item by item (a `between` range).
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  }
  return false;
}

// Two lists of values as sets, both ways: `['a', 'a']` is not `['a', 'b']`. No list is not an empty
// one, and a value that is no array is no list. A list can have thousands of values, and is
// compared in every render of a grid whose app writes its filter in the JSX.
function sameSet(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return Array.isArray(a) === Array.isArray(b);
  if (a === b) return true;
  const left = new Set<unknown>(a);
  const right = new Set<unknown>(b);
  return left.size === right.size && a.every((item) => right.has(item));
}

// A condition that is no record holds nothing, as `{}` does.
function sameCondition(left: unknown, right: unknown): boolean {
  const a: DataGridColumnFilter = isRecord(left) ? left : {};
  const b: DataGridColumnFilter = isRecord(right) ? right : {};
  return (
    a.operator === b.operator &&
    sameValue(a.value, b.value) &&
    sameSet(a.values, b.values) &&
    (a.exclude ?? false) === (b.exclude ?? false)
  );
}

/**
 * Whether two filters are the same: the search and `enabled` (their defaults being `''` and `true`),
 * and for each column its operator, value, values as sets and `exclude`. The columns are compared by
 * their own keys, both ways, so a column that one holds and the other lacks is a difference.
 */
export function sameFilter(a: DataGridFilter, b: DataGridFilter): boolean {
  if (a === b) return true;
  if ((a.search ?? '') !== (b.search ?? '')) return false;
  if ((a.enabled ?? true) !== (b.enabled ?? true)) return false;
  const left: Record<string, unknown> = isRecord(a.columns) ? a.columns : {};
  const right: Record<string, unknown> = isRecord(b.columns) ? b.columns : {};
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => Object.hasOwn(right, key) && sameCondition(left[key], right[key]));
}

/**
 * Whether two filters keep the same rows: the same search as it is looked for (`foldedSearch`, so the
 * spaces around it and its case do not count) and, for the rest, `sameFilter`. A change between two
 * such filters is stored as typed, but it is no new set of rows: it neither goes back to the first page
 * nor says the rows found.
 */
export function sameRows(a: DataGridFilter, b: DataGridFilter): boolean {
  return (
    foldedSearch(a.search) === foldedSearch(b.search) &&
    sameFilter(withSearch(a, ''), withSearch(b, ''))
  );
}

// A value a row condition can hold: not blank, and for a range at least one end that is not.
function hasValue(value: unknown): boolean {
  return Array.isArray(value) ? value.some((end) => !isBlank(end)) : !isBlank(value);
}

// The filter with the condition of one column replaced; no part left in it removes the column, and
// no column left removes `columns`. The very filter comes back when nothing changed.
function withCondition(
  filter: DataGridFilter,
  id: string,
  condition: DataGridColumnFilter,
): DataGridFilter {
  const columns = filter.columns ?? {};
  let next: DataGridFilter;
  if (Object.keys(condition).length > 0) {
    next = { ...filter, columns: { ...columns, [id]: condition } };
  } else {
    const rest = Object.fromEntries(Object.entries(columns).filter(([key]) => key !== id));
    next = { ...filter };
    if (Object.keys(rest).length > 0) next.columns = rest;
    else delete next.columns;
  }
  return sameFilter(filter, next) ? filter : next;
}

/**
 * The filter with the row condition of one column written: the operator the caller names, and the
 * value when it is not blank (a range needs one end). A blank value is not stored, but an operator
 * the user chose stays, so the cell still shows it; no operator and no value takes the row part away.
 * The header part of the column stays, and a column left with no part is removed.
 */
export function withRowCondition(
  filter: DataGridFilter,
  id: string,
  operator: DataGridFilterOperator | undefined,
  value: unknown,
): DataGridFilter {
  const { values, exclude } = conditionOf(filter, id) ?? {};
  const next: DataGridColumnFilter = {};
  if (operator !== undefined) next.operator = operator;
  if (hasValue(value)) next.value = value;
  if (values !== undefined) next.values = values;
  if (exclude !== undefined) next.exclude = exclude;
  return withCondition(filter, id, next);
}

/**
 * The filter with the header condition of one column written: `values`, and `exclude` when it is true.
 * No values, or `exclude` with none, takes the header part away. The row part of the column stays,
 * and a column left with no part is removed. The values are copied.
 */
export function withHeaderCondition(
  filter: DataGridFilter,
  id: string,
  values: readonly unknown[] | undefined,
  exclude: boolean,
): DataGridFilter {
  const { operator, value } = conditionOf(filter, id) ?? {};
  const next: DataGridColumnFilter = {};
  if (operator !== undefined) next.operator = operator;
  if (value !== undefined) next.value = value;
  if (values !== undefined && !(exclude && values.length === 0)) {
    next.values = [...values];
    if (exclude) next.exclude = true;
  }
  return withCondition(filter, id, next);
}

/** The words of the labels that the texts of a condition are written with. */
export type ConditionLabels = Pick<
  DataGridLabels,
  'range' | 'panelOperators' | 'quoted' | 'isAnyOf' | 'isNoneOf' | 'blank'
>;

/**
 * A range as the cell of `between` and the filter panel say it, the ends written as the column writes them:
 * `labels.range` for both ends, and for one open end `>=` or `<=` with the end, in the words of
 * `labels.panelOperators` ("≥ 5", "≤ 10/31/2026"). `''` for a value with no end the column reads. The one
 * place a range becomes words, so the cell and the panel cannot say it differently.
 */
export function rangeText<TRow>(
  column: ResolvedColumn<TRow>,
  value: unknown,
  labels: ConditionLabels,
): string {
  const [from, to] = rangeEnds(column, value);
  if (from !== undefined && to !== undefined) {
    return labels.range(column.keyText(from), column.keyText(to));
  }
  if (from !== undefined) return `${labels.panelOperators['>=']} ${column.keyText(from)}`;
  if (to !== undefined) return `${labels.panelOperators['<=']} ${column.keyText(to)}`;
  return '';
}

/**
 * A range of days as its field in the filter row says it, in little room: each end short (`formatShortDate`),
 * with no year when both are in `todayYear`, else with the two last digits of the year on both ("01/11 – 14/11",
 * "01/12/25 – 14/01/26"); with the year while today is not known (`null`: on the server and as the page
 * hydrates). One end is written beside the dash of `range` ("01/11 –", "– 14/11"); `''` for none.
 */
export function shortRangeText(
  from: string | null,
  to: string | null,
  locale: string,
  todayYear: number | null,
  range: (from: string, to: string) => string,
): string {
  if (from === null && to === null) return '';
  const inYear = (day: string | null) => day === null || Number(day.slice(0, 4)) === todayYear;
  const withYear = todayYear === null || !inYear(from) || !inYear(to);
  const short = (day: string | null) =>
    day === null ? '' : formatShortDate(day, locale, withYear);
  return range(short(from), short(to)).trim();
}

/** The whole day of an end of a range, as its name says it: "November 14, 2026". */
const WHOLE_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

/**
 * The name of the field of a range of days: `labels.filterRangeName` with each end a whole day in the locale
 * (`null` for an open end), or `labels.filterCell` for a field with no end.
 */
export function rangeName(
  caption: string,
  from: string | null,
  to: string | null,
  locale: string,
  labels: Pick<DataGridLabels, 'filterRangeName' | 'filterCell'>,
): string {
  if (from === null && to === null) return labels.filterCell(caption);
  const whole = (day: string | null) => (day === null ? null : formatDate(day, locale, WHOLE_DAY));
  return labels.filterRangeName(caption, whole(from), whole(to));
}

/** One condition of the filter panel's sentence: the column and the words after its caption. */
export interface ConditionText {
  /** The id of the column. */
  id: string;
  /** Whether the words are the column's row condition or its header condition. */
  part: 'row' | 'header';
  caption: string;
  /** What follows the caption: the operator and the value, or "is any of (…)". */
  words: string;
}

// The value of a row condition as the panel writes it: a text quoted, anything else as the column writes it.
function valueText<TRow>(
  column: ResolvedColumn<TRow>,
  value: unknown,
  labels: ConditionLabels,
): string {
  return column.choices === undefined && column.dataType === 'string'
    ? labels.quoted(String(value))
    : column.keyText(value);
}

// The words of a row condition that filters.
function rowWords<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter,
  labels: ConditionLabels,
): string {
  const operator = operatorOf(column, condition)!;
  if (operator === 'between') return rangeText(column, condition.value, labels);
  return `${labels.panelOperators[operator]} ${valueText(column, condition.value, labels)}`;
}

/** The rows the panel may read to write a value as the cells write it, and the cache of their texts. */
export interface ConditionRows<TRow> {
  rows: readonly TRow[];
  read: TextReader<TRow>;
}

// The text of the first row that holds each of `wanted`, as the cells (and the header list) write it: one
// pass over the rows, which stops when every value has been met. A value whose row has no text is left out.
function firstTexts<TRow>(
  { rows, read }: ConditionRows<TRow>,
  column: ResolvedColumn<TRow>,
  wanted: ReadonlySet<unknown>,
): Map<unknown, string> {
  const found = new Map<unknown, string>();
  const pending = new Set(wanted);
  for (const row of rows) {
    if (pending.size === 0) break;
    const key = read.key(row, column);
    if (!pending.delete(key)) continue;
    const text = read.text(row, column);
    if (text !== '') found.set(key, text);
  }
  return found;
}

// The words of a header condition that filters: "is any of (a, b)", the blank as `labels.blank`. A value is
// written by the text the column lists it with (`headerFilter.values`), else, for a column whose text is
// its own (a `format` function), by the text of the first row that holds it, as the cells and the header
// list write it, else by `keyText`.
function headerWords<TRow>(
  column: ResolvedColumn<TRow>,
  condition: DataGridColumnFilter,
  labels: ConditionLabels,
  source: ConditionRows<TRow> | undefined,
): string {
  const listed = new Map(column.headerValues?.map((item) => [item.value, item.text]));
  const values = condition.values ?? [];
  const unlisted = new Set(
    values.filter((value) => value !== null && value !== undefined && !listed.has(value)),
  );
  // A lookup is written right by `keyText` already, so only a `format` function reads the rows.
  const rowTexts =
    source && column.ownText && !column.choices && unlisted.size > 0
      ? firstTexts(source, column, unlisted)
      : undefined;
  const texts = values.map((value) =>
    value === null || value === undefined
      ? labels.blank
      : (listed.get(value) ?? rowTexts?.get(value) ?? column.keyText(value)),
  );
  const word = condition.exclude === true ? labels.isNoneOf : labels.isAnyOf;
  return `${word} (${texts.join(', ')})`;
}

/**
 * The conditions that filter, in words, for the filter panel (spec phase 6 §4.3 F1, §6.3 "Lọc"): the row
 * conditions first, then the header conditions, each in the order of `columns`, so the caller's order of
 * the shown columns and then the hidden ones is the order of the sentence. A condition that is held and
 * filters nothing (no value, an operator the column does not offer) has no words, and neither has the
 * column of boxes. Whether the filter is enabled does not matter: the panel says what the conditions are.
 * `source` is the rows the grid has: a header value of a column whose text is its own is written as the
 * cells write it.
 */
export function conditionTexts<TRow>(
  filter: DataGridFilter,
  columns: readonly ResolvedColumn<TRow>[],
  labels: ConditionLabels,
  source?: ConditionRows<TRow>,
): ConditionText[] {
  const rows: ConditionText[] = [];
  const headers: ConditionText[] = [];
  for (const column of columns) {
    const condition = conditionOfColumn(filter, column);
    if (!condition) continue;
    const { id, caption } = column;
    if (rowConditionFilters(column, condition)) {
      rows.push({ id, part: 'row', caption, words: rowWords(column, condition, labels) });
    }
    if (headerConditionFilters(condition)) {
      headers.push({
        id,
        part: 'header',
        caption,
        words: headerWords(column, condition, labels, source),
      });
    }
  }
  return [...rows, ...headers];
}

/**
 * Whether some column has a condition that filters, whether or not the filter is enabled: what makes the
 * filter panel appear (a search alone does not). `isFiltering` is this and `enabled`.
 */
export function hasConditions<TRow>(
  filter: DataGridFilter,
  columns: readonly ResolvedColumn<TRow>[],
): boolean {
  return columns.some((column) => columnFilters(filter, column));
}

/** The filter with this search, and no `search` at all for an empty one. */
export function withSearch(filter: DataGridFilter, search: string): DataGridFilter {
  const next = { ...filter };
  if (search === '') delete next.search;
  else next.search = search;
  return next;
}

/**
 * The filter with its conditions turned on or off (`enabled`). On is the default, so it is the key taken
 * away rather than `enabled: true`; the very filter comes back when it says that already.
 */
export function withEnabled(filter: DataGridFilter, enabled: boolean): DataGridFilter {
  if ((filter.enabled ?? true) === enabled) return filter;
  const next = { ...filter };
  if (enabled) delete next.enabled;
  else next.enabled = false;
  return next;
}
