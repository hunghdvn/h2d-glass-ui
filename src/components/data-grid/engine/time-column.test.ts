import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../../internal/warn';
import { parseTime } from '../../../internal/time';
import { DEFAULT_LABELS, mergeLabels } from '../labels';
import type { DataGridColumn, DataGridColumnFilter, DataGridFilter } from '../types';
import { resolveColumns } from './columns';
import type { ResolvedColumn } from './columns';
import { csvColumns } from './csv';
import { rowDiff } from './edit';
import {
  blankEditorValue,
  editorKind,
  editorPrecision,
  fromEditorValue,
  secondsColumns,
  toEditorValue,
} from './editor-values';
import { distinctValues, filterRows, rangeText, searchRows } from './filter';
import { groupRows } from './group';
import { sortRows } from './sort';
import { computeSummary, remoteSummaryText, resolveSummaryItems, summaryText } from './summary';
import { validateValue } from './validate';
import { createTextCache, toComparable, toFilterKey } from './values';

interface Shift {
  id: number;
  in: string | null;
}

const ROWS: Shift[] = [
  { id: 1, in: '17:35' },
  { id: 2, in: '08:30:00' },
  { id: 3, in: '08:15' },
  { id: 4, in: null },
  { id: 5, in: '08:30' },
];

const spaced = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

function options(locale: string) {
  return {
    locale,
    timeZone: 'UTC',
    yes: 'Yes',
    no: 'No',
    allowSorting: true,
    allowResizing: true,
    allowReordering: true,
    allowPinning: true,
    allowHiding: true,
    allowFiltering: true,
    allowHeaderFiltering: true,
    allowGrouping: true,
  };
}

function columnsOf(locale: string, extra: Partial<DataGridColumn<Shift>> = {}) {
  return resolveColumns<Shift>(
    [{ field: 'in', caption: 'In', dataType: 'time', ...extra } as DataGridColumn<Shift>],
    options(locale),
  );
}

const WARNING =
  '<DataGrid> a time column has a value that is not a time written HH:mm or HH:mm:ss; it is shown blank.';
const ids = (rows: readonly Shift[]) => rows.map((row) => row.id);

describe('a time column', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetDevWarnings();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const read = createTextCache<Shift>();
  const cols = columnsOf('vi-VN');
  const [time] = cols;

  it('reads HH:mm and HH:mm:ss as seconds, and warns once for anything else', () => {
    expect(toComparable('08:30', 'time')).toBe(30600);
    expect(toComparable('08:30:00', 'time')).toBe(30600);
    expect(warn).not.toHaveBeenCalled();
    for (const bad of ['8:30', '24:00', new Date(), 510])
      expect(toComparable(bad, 'time')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain(WARN_PREFIX);
    expect(warn.mock.calls[0]![0]).toContain(WARNING);
  });

  it('treats 08:30 and 08:30:00 as one time everywhere', () => {
    const on = (operator: '=', value: string) =>
      ids(filterRows(ROWS, cols, { columns: { in: { operator, value } } }, read));
    expect(on('=', '08:30')).toEqual([2, 5]);
    expect(on('=', '08:30:00')).toEqual([2, 5]);
    expect(toFilterKey('08:30:00', 'time', 'UTC')).toBe('08:30');

    const { items } = distinctValues(ROWS, time!, {}, read);
    expect(items.filter((item) => item.value === '08:30')).toHaveLength(1);
    expect(items.map((item) => item.value)).toEqual(['08:15', '08:30', '17:35', null]);

    const tree = groupRows(ROWS, [{ field: 'in', direction: 'asc' }], cols, read, 'vi-VN');
    expect(tree.map((group) => group.value)).toEqual(['08:15', '08:30', '17:35', null]);
    const group = tree.find((node) => node.value === '08:30')!;
    expect(ids(group.rows)).toEqual([2, 5]);
    expect(group.text).toBe('08:30:00');

    expect(ids(sortRows(ROWS, [{ field: 'in', direction: 'asc' }], cols, 'vi-VN'))).toEqual([
      3, 2, 5, 1, 4,
    ]);
    expect(rowDiff({ id: 1, in: '08:30:00' }, { in: '08:30' }, cols)).toEqual({});

    const bad = { id: 9, in: '8:30' };
    expect(time!.text(bad)).toBe('');
    expect(time!.filterKey(bad)).toBeNull();
  });

  it('writes a time by the locale and hour cycle, with seconds when written with them', () => {
    expect(time!.text({ id: 1, in: '14:30' })).toBe('14:30');
    expect(time!.text({ id: 1, in: '08:30:15' })).toBe('08:30:15');
    expect(time!.text({ id: 1, in: '08:30:00' })).toBe('08:30:00');
    const [us] = columnsOf('en-US');
    expect(spaced(us!.text({ id: 1, in: '14:30' }))).toBe('2:30 PM');
    expect(us!.align).toBe('end');
    const [fixed] = columnsOf('en-US', {
      format: {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'America/New_York',
      },
    });
    expect(spaced(fixed!.text({ id: 1, in: '08:30' }))).toBe('08:30');
    expect(ids(searchRows(ROWS, [us!], '5:35', read))).toEqual([1]);
    const found = searchRows([{ id: 1, in: '14:30' }, ...ROWS], [us!], '2:30', read);
    expect(ids(found)).toContain(1);
  });

  it('reads back in every locale what a time cell writes', () => {
    const BROAD = Intl.DateTimeFormat.supportedLocalesOf([
      'vi-VN',
      'en-US',
      'en-GB',
      'de-DE',
      'fr-FR',
      'fr-CA',
      'sv-SE',
      'ja-JP',
      'ko-KR',
      'zh-CN',
      'zh-TW',
      'hu-HU',
      'bg-BG',
      'hr-HR',
      'lv-LV',
      'pl-PL',
      'ru-RU',
      'uk-UA',
      'cs-CZ',
      'fi-FI',
      'nl-NL',
      'pt-BR',
      'es-MX',
      'it-IT',
      'tr-TR',
      'id-ID',
      'th-TH',
      'ar-EG',
      'fa-IR',
      'hi-IN',
      'he-IL',
      'ka-GE',
      'kk-KZ',
      'mn-MN',
      'sk-SK',
      'sl-SI',
      'sr-RS',
      'lt-LT',
      'et-EE',
      'ee',
    ]);
    expect(BROAD.length).toBeGreaterThan(30);
    for (const locale of BROAD) {
      const [column] = columnsOf(locale);
      for (const t of ['00:00', '08:30', '12:00', '12:30', '23:59', '08:30:15']) {
        expect(
          parseTime(column!.keyText(t), locale, {
            precision: t.length === 8 ? 'second' : 'minute',
          }),
          `${locale} ${t}`,
        ).toBe(t);
      }
    }
  });

  const filtered = (condition: DataGridColumnFilter) =>
    ids(filterRows(ROWS, cols, { columns: { in: condition } } as DataGridFilter, read));
  it('filters by every ordered operator and between, ends included, and lets a blank pass only <>', () => {
    expect(filtered({ operator: '>', value: '08:15' } as never)).toEqual([1, 2, 5]);
    expect(filtered({ operator: '<=', value: '08:30' } as never)).toEqual([2, 3, 5]);
    expect(filtered({ operator: 'between', value: ['08:15', '08:30'] } as never)).toEqual([
      2, 3, 5,
    ]);
    expect(filtered({ operator: 'between', value: ['08:30', null] } as never)).toEqual([1, 2, 5]);
    expect(filtered({ operator: '<>', value: '08:30' } as never)).toEqual([1, 3, 4]);
    expect(rangeText(time!, ['08:15', '08:30'], DEFAULT_LABELS)).toBe('08:15 – 08:30');
    expect(rangeText(time!, ['08:30', null], DEFAULT_LABELS)).toBe('≥ 08:30');
  });

  it('reads a between whose From is after its To as a range across midnight, ends included', () => {
    const night: Shift[] = [
      { id: 1, in: '23:00' },
      { id: 2, in: '02:00' },
      { id: 3, in: '22:00' },
      { id: 4, in: '06:00:00' },
      { id: 5, in: '12:00' },
      { id: 6, in: '21:59:59' },
      { id: 7, in: '06:00:01' },
      { id: 8, in: null },
    ];
    const kept = (value: unknown) =>
      ids(
        filterRows(night, cols, { columns: { in: { operator: 'between', value } } } as never, read),
      );
    expect(kept(['22:00', '06:00'])).toEqual([1, 2, 3, 4]);
    expect(kept(['22:00:00', '06:00:00'])).toEqual([1, 2, 3, 4]);
    // A From before its To, and an open end, are as they were.
    expect(kept(['08:00', '17:00'])).toEqual([5]);
    expect(kept(['22:00', null])).toEqual([1, 3]);
    expect(kept([null, '06:00'])).toEqual([2, 4]);
    expect(kept(['06:00', '06:00'])).toEqual([4]);
    expect(rangeText(time!, ['22:00', '06:00'], DEFAULT_LABELS)).toBe('22:00 – 06:00');
  });

  it("totals min and max as the cells write them, and a server's as a cell would", () => {
    const { items } = resolveSummaryItems(
      [
        { column: 'in', type: 'min' },
        { column: 'in', type: 'max' },
        { column: 'in', type: 'sum' },
      ],
      cols,
    );
    const values = computeSummary(ROWS, items);
    const say = (at: number) =>
      summaryText(items[at]!, values.get(items[at]!.id), { locale: 'vi-VN', read });
    expect(say(0)).toBe('08:15');
    expect(say(1)).toBe('17:35');
    expect(values.get(items[2]!.id)?.value).toBe(0);
    expect(remoteSummaryText(items[0]!, '07:45', 'vi-VN')).toBe('07:45');
  });

  it('checks a range rule by the second and says its ends as the cells write them', () => {
    const [us] = columnsOf('en-US');
    const labels = mergeLabels(undefined);
    const check = (value: unknown, min: unknown = '08:00', max: unknown = '17:00') =>
      validateValue(value, [{ type: 'range', min, max } as never], us!, {}, labels);
    expect(spaced(check('07:45')!)).toBe('In must be between 8:00 AM and 5:00 PM');
    expect(check('08:00:00')).toBeNull();
    expect(check('07:45', 8, undefined)).toBeNull();
  });

  it('exports a time as its text, or raw as it was written', () => {
    const [us] = columnsOf('en-US');
    const row = { id: 1, in: '14:30:00' };
    const formatted = csvColumns([us!], 'formatted', (r, c) => read.text(r, c));
    expect(spaced(formatted[0]!.text({ id: 1, in: '14:30' }))).toBe('2:30 PM');
    const raw = csvColumns([us!], 'raw', (r, c) => read.text(r, c));
    expect(raw[0]!.text(row)).toBe('14:30:00');
  });

  it('edits a time with a TimePicker kind, as written, at the precision the saved value has', () => {
    const column = time as ResolvedColumn<Shift>;
    const at = (value: string | null) => ({ id: 1, in: value });
    expect(editorKind(column)).toBe('time');
    expect(toEditorValue(column, at('08:30:00'))).toBe('08:30:00');
    expect(toEditorValue(column, at(null))).toBeNull();
    expect(fromEditorValue(column, '09:00', at('08:30'))).toBe('09:00');
    expect(fromEditorValue(column, null, at('08:30'))).toBeNull();
    expect(blankEditorValue(column)).toBeNull();
    expect(editorPrecision(column, at('08:30:15'))).toBe('second');
    expect(editorPrecision(column, at('08:30'))).toBe('minute');
    expect(editorPrecision(column, at(null))).toBe('minute');
  });

  it('finds the time columns that hold seconds, reading each up to its first, and gives their editors seconds', () => {
    const read = vi.fn((row: Shift) => row.in);
    // A string column whose text looks like a time is not a time column: it is not read.
    const note = vi.fn((row: Shift) => `${row.in ?? '08:30'}:00`);
    const columns = resolveColumns<Shift>(
      [
        { id: 'in', caption: 'In', dataType: 'time', value: read },
        { field: 'id', caption: 'Id', dataType: 'number' },
        { id: 'note', caption: 'Note', value: note },
      ] as DataGridColumn<Shift>[],
      options('vi-VN'),
    );
    const rows: Shift[] = [
      { id: 1, in: '08:30' },
      { id: 2, in: '08:30:15' },
      { id: 3, in: '09:00:30' },
    ];
    expect(secondsColumns(columns, rows)).toEqual(['in']);
    // The first value with seconds ends the reading of its column.
    expect(read).toHaveBeenCalledTimes(2);
    expect(note).not.toHaveBeenCalled();
    expect(
      secondsColumns(columns, [
        { id: 1, in: '08:30' },
        { id: 2, in: null },
      ]),
    ).toEqual([]);
    expect(secondsColumns(columns, [])).toEqual([]);
    expect(secondsColumns(cols, ROWS)).toEqual(['in']);

    const column = columns[0]!;
    const at = (value: string | null) => ({ id: 1, in: value });
    expect(editorPrecision(column, at(null), true)).toBe('second');
    expect(editorPrecision(column, at('08:30'), true)).toBe('second');
    expect(editorPrecision(column, at('08:30'), false)).toBe('minute');
    expect(editorPrecision(column, at('08:30:15'), false)).toBe('second');
  });

  it('lists a time a header condition names but no row holds among the others by its time', () => {
    const { items } = distinctValues(ROWS, time!, { named: ['07:00'] }, read);
    const values = items.map((item) => item.value);
    expect(values.indexOf('07:00')).toBeLessThan(values.indexOf('08:15'));
    expect(items.find((item) => item.value === '07:00')!.text).toBe('07:00');
  });

  it('formats each cell once, and reads the hour cycle once a column', () => {
    const many: Shift[] = Array.from({ length: 1000 }, (_, i) => ({
      id: i,
      in: `${String(i % 24).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`,
    }));
    const resolvedOptions = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    const format = vi.spyOn(Intl.DateTimeFormat.prototype as { format: unknown }, 'format', 'get');
    try {
      const [column] = columnsOf('en-US');
      const cache = createTextCache<Shift>();
      for (const row of many) cache.text(row, column!);
      expect(resolvedOptions.mock.calls.length).toBeLessThanOrEqual(1);
      const before = format.mock.calls.length;
      sortRows(many, [{ field: 'in', direction: 'asc' }], [column!], 'en-US');
      sortRows(many, [{ field: 'in', direction: 'desc' }], [column!], 'en-US');
      for (const row of many) cache.text(row, column!);
      expect(format.mock.calls.length).toBe(before);
    } finally {
      resolvedOptions.mockRestore();
      format.mockRestore();
    }
  });
});
