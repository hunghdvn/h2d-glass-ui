import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { DataGrid } from './DataGrid';
import type { DataGridChange, DataGridColumn, DataGridProps } from './index';

// A `datetime` column edited with a DateTimePicker in the zone the column shows (spec phase 7 Plan D), the value
// written back as the type the row held, and `weekStartsOn` in every calendar of the grid. What a layout engine
// decides (the popup under its field, Esc in each engine, the look) is proven in the stories. jsdom's popover is a
// stand-in that does not close on Esc, so a test closes it the way the browser does.

let showing: Set<Element>;
beforeEach(() => {
  resetDevWarnings();
  // jsdom's document has no focus once an input is blurred, which a picker would read as a window switch.
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  showing = new Set();
  HTMLElement.prototype.checkVisibility = () => true;
  HTMLElement.prototype.showPopover = function showPopover(this: HTMLElement) {
    showing.add(this);
  };
  HTMLElement.prototype.hidePopover = function hidePopover(this: HTMLElement) {
    showing.delete(this);
  };
  Element.prototype.scrollIntoView = () => {};
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':popover-open' ? showing.has(this) : matches.call(this, selector);
  });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
});

interface Entry {
  id: string;
  at: string | number | Date | null;
  until?: string | null;
  day?: string | Date | null;
}

const ENTRIES: Entry[] = [{ id: 'L-1', at: '2026-11-14T07:30:00Z' }];

const AT: DataGridColumn<Entry> = {
  field: 'at',
  caption: 'At',
  dataType: 'datetime',
  // With the zone alone Intl writes the day and no time.
  format: { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' },
};

const COLUMNS: DataGridColumn<Entry>[] = [
  { field: 'id', caption: 'Log', rowHeader: true, allowEditing: false },
  AT,
];

/** A grid of one entry in a zone of UTC, whose `at` column shows Ho Chi Minh City time; a save is written over the data. */
function Log({ data: first = ENTRIES, onSaving, ...props }: Partial<DataGridProps<Entry>>) {
  const [data, setData] = useState(first);
  return (
    <DataGrid
      data={data}
      rowKey="id"
      columns={COLUMNS}
      caption="Logs"
      paging={false}
      locale="vi-VN"
      timeZone="UTC"
      editing={{ mode: 'row' }}
      onSaving={(changes) => {
        void onSaving?.(changes);
        setData((rows) =>
          rows.map((row) => {
            const change = changes.find((one) => one.key === row.id);
            return change?.type === 'update' ? { ...row, ...change.data } : row;
          }),
        );
      }}
      {...props}
    />
  );
}

const table = () => document.querySelector<HTMLTableElement>('table[role]')!;
const dataRows = () =>
  Array.from(table().querySelectorAll<HTMLTableRowElement>('tbody > tr.flg-data-grid-row'));
const rowOf = (id: string) => dataRows().find((row) => row.children[0]!.textContent?.includes(id))!;
const atCell = () => rowOf('L-1').children[1] as HTMLElement;
const editedRow = () => table().querySelector<HTMLTableRowElement>('tr[data-editing]')!;
const editor = () => within(table()).getByRole('textbox', { name: 'At' }) as HTMLInputElement;
const type = (element: HTMLElement, text: string) =>
  fireEvent.change(element, { target: { value: text } });
const press = (element: HTMLElement, key: string): boolean => {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
function click(element: HTMLElement) {
  fireEvent.pointerDown(element, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 });
  fireEvent.mouseDown(element);
  fireEvent.pointerUp(element, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0 });
  fireEvent.click(element, { detail: 1 });
}
const leave = (element: HTMLElement) =>
  act(() => {
    element.focus();
    element.blur();
  });
const startEdit = (id: string) =>
  act(() => screen.getByRole('button', { name: `Edit ${id}` }).click());
const saveRow = (id: string) =>
  act(() => screen.getByRole('button', { name: `Save ${id}` }).click());
const sent = (spy: ReturnType<typeof vi.fn>): DataGridChange<Entry>[] =>
  spy.mock.calls[0]![0] as DataGridChange<Entry>[];
/** The popup a picker's button opens. */
const popupOf = (button: HTMLElement) =>
  document.getElementById(button.getAttribute('aria-controls')!)!;
/** What the browser does on the Esc that closes an open popover: `beforetoggle`, the hide, `toggle`. */
const closeAsTheBrowserDoes = (popup: HTMLElement) =>
  act(() => {
    popup.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' }));
    showing.delete(popup);
    popup.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
  });
/** The text with its no-break spaces written as spaces, which is how ICU writes "3:30 AM". */
const n = (text: string | null | undefined) =>
  (text ?? '').replace(new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'gu'), ' ');

describe('editing a datetime', () => {
  it('edits a datetime with a DateTimePicker in the zone the column shows', () => {
    const onSaving = vi.fn();
    render(<Log onSaving={onSaving} />);
    startEdit('L-1');
    expect(editor().closest('.flg-date-time-picker')).not.toBeNull();
    // 07:30 UTC is 14:30 in Ho Chi Minh City, the zone of the column, not the grid's UTC.
    expect(editor()).toHaveValue('14/11/2026 14:30');
    type(editor(), '14/11/2026 15:00');
    leave(editor());
    saveRow('L-1');
    expect(sent(onSaving)).toEqual([
      {
        type: 'update',
        key: 'L-1',
        data: { at: '2026-11-14T08:00:00.000Z' },
        row: ENTRIES[0],
      },
    ]);
  });

  it("edits across a change of daylight saving time in the column's zone", () => {
    const onSaving = vi.fn();
    const newYork: DataGridColumn<Entry> = {
      ...AT,
      format: { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/New_York' },
    };
    render(
      <Log
        locale="en-US"
        columns={[COLUMNS[0]!, newYork]}
        data={[{ id: 'L-1', at: '2026-03-08T06:30:00Z' }]}
        onSaving={onSaving}
      />,
    );
    startEdit('L-1');
    expect(n(editor().value)).toBe('03/08/2026 1:30 AM');
    // 02:30 is not on the clocks of New York that day: the clocks go from 01:59 EST to 03:00 EDT.
    type(editor(), '03/08/2026 02:30');
    leave(editor());
    saveRow('L-1');
    expect(sent(onSaving)).toMatchObject([{ data: { at: '2026-03-08T07:30:00.000Z' } }]);
    expect(n(atCell().textContent)).toBe('3/8/26, 3:30 AM');
  });

  it('keeps a value with seconds and an offset when it is left unchanged, and writes it with zero seconds once changed', () => {
    const onSaving = vi.fn();
    render(
      <Log
        editing={{ mode: 'batch' }}
        data={[{ id: 'L-1', at: '2026-11-14T08:30:15.250+07:00' }]}
        onSaving={onSaving}
      />,
    );
    click(atCell());
    expect(editor()).toHaveValue('14/11/2026 08:30');
    leave(editor());
    expect(atCell()).not.toHaveAttribute('data-changed');
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(onSaving).not.toHaveBeenCalled();
    click(atCell());
    type(editor(), '14/11/2026 09:00');
    leave(editor());
    expect(atCell()).toHaveAttribute('data-changed');
    click(screen.getByRole('button', { name: 'Save changes' }));
    expect(sent(onSaving)).toMatchObject([{ data: { at: '2026-11-14T02:00:00.000Z' } }]);
  });

  it("keeps the app's editor, and a datetime with allowEditing false as text", () => {
    const columns: DataGridColumn<Entry>[] = [
      COLUMNS[0]!,
      { ...AT, editor: () => <input aria-label="Mine" /> },
      { field: 'until', caption: 'Until', dataType: 'datetime', allowEditing: false },
    ];
    render(
      <Log
        columns={columns}
        data={[{ id: 'L-1', at: '2026-11-14T07:30:00Z', until: '2026-11-15T07:30:00Z' }]}
      />,
    );
    startEdit('L-1');
    expect(within(editedRow()).getByRole('textbox', { name: 'Mine' })).toBeInTheDocument();
    expect(table().querySelector('.flg-date-time-picker')).toBeNull();
    const until = editedRow().children[2]!;
    expect(until).not.toHaveAttribute('data-editor');
    // The grid's own format: short, in the grid's zone (UTC).
    expect(n(until.textContent)).toBe('07:30 15/11/26');
  });

  it('starts a cell edit with the key typed, and closes the popup on Esc before the edit is cancelled', () => {
    render(<Log editing={{ mode: 'cell' }} />);
    act(() => atCell().focus());
    press(atCell(), '1');
    expect(editor()).toHaveValue('1');
    const button = within(atCell()).getByRole('button', { name: 'Choose date and time' });
    click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const popup = popupOf(button);
    const inside = document.activeElement as HTMLElement;
    expect(popup.contains(inside)).toBe(true);
    // The first Esc is the popup's: the grid leaves it to the browser, which closes the popup.
    expect(press(inside, 'Escape')).toBe(false);
    closeAsTheBrowserDoes(popup);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(editor()).toHaveFocus();
    expect(table().querySelector('td[data-editing]')).not.toBeNull();
    press(editor(), 'Escape');
    expect(table().querySelector('td[data-editing]')).toBeNull();
  });
});

describe('the type the row held, through a clear (spec §6.3: the data does not change type)', () => {
  const columns: DataGridColumn<Entry>[] = [
    ...COLUMNS,
    { field: 'day', caption: 'Day', dataType: 'date' },
  ];
  const dayEditor = () => within(table()).getByRole('textbox', { name: 'Day' }) as HTMLInputElement;
  type Update = Extract<DataGridChange<Entry>, { type: 'update' }>;
  const update = (spy: ReturnType<typeof vi.fn>) => sent(spy)[0] as Update;
  /** The editor emptied and left, then given `text` and left: the draft holds a blank in between. */
  const clearAndSet = (input: () => HTMLInputElement, text: string) => {
    type(input(), '');
    leave(input());
    type(input(), text);
    leave(input());
  };

  it('writes a datetime that held a Date back as a Date', () => {
    const onSaving = vi.fn();
    render(
      <Log data={[{ id: 'L-1', at: new Date('2026-11-14T07:30:00Z') }]} onSaving={onSaving} />,
    );
    startEdit('L-1');
    clearAndSet(editor, '14/11/2026 15:00');
    saveRow('L-1');
    const { at } = update(onSaving).data;
    expect(at).toBeInstanceOf(Date);
    expect((at as Date).getTime()).toBe(Date.parse('2026-11-14T08:00:00Z'));
  });

  it('writes a datetime that held a number back as a number', () => {
    const onSaving = vi.fn();
    render(
      <Log data={[{ id: 'L-1', at: Date.parse('2026-11-14T07:30:00Z') }]} onSaving={onSaving} />,
    );
    startEdit('L-1');
    clearAndSet(editor, '14/11/2026 15:00');
    saveRow('L-1');
    expect(update(onSaving).data.at).toBe(Date.parse('2026-11-14T08:00:00Z'));
  });

  it('writes a date that held a Date back as a Date', () => {
    const onSaving = vi.fn();
    render(
      <Log
        columns={columns}
        data={[{ id: 'L-1', at: '2026-11-14T07:30:00Z', day: new Date(Date.UTC(2026, 10, 14)) }]}
        onSaving={onSaving}
      />,
    );
    startEdit('L-1');
    clearAndSet(dayEditor, '15/11/2026');
    saveRow('L-1');
    const { day } = update(onSaving).data;
    expect(day).toBeInstanceOf(Date);
    expect((day as Date).getTime()).toBe(Date.UTC(2026, 10, 15));
  });

  it('writes a datetime that held a Date back as a Date in batch mode, the cell cleared in one edit and set in the next', () => {
    const onSaving = vi.fn();
    render(
      <Log
        editing={{ mode: 'batch' }}
        data={[{ id: 'L-1', at: new Date('2026-11-14T07:30:00Z') }]}
        onSaving={onSaving}
      />,
    );
    click(atCell());
    type(editor(), '');
    leave(editor());
    expect(atCell()).toHaveAttribute('data-changed');
    click(atCell());
    type(editor(), '14/11/2026 15:00');
    leave(editor());
    click(screen.getByRole('button', { name: 'Save changes' }));
    const { at } = update(onSaving).data;
    expect(at).toBeInstanceOf(Date);
    expect((at as Date).getTime()).toBe(Date.parse('2026-11-14T08:00:00Z'));
  });

  const newRowAt = (given: Date | null) => {
    const onSaving = vi.fn();
    render(
      <Log
        editing={{ mode: 'batch', allowAdding: true }}
        initNewRow={() => ({ id: 'L-2', at: given })}
        onSaving={onSaving}
      />,
    );
    click(screen.getByRole('button', { name: 'Add row' }));
    type(editor(), '');
    leave(editor());
    click(table().querySelector<HTMLElement>('tr[data-new]')!.children[1] as HTMLElement);
    type(editor(), '14/11/2026 15:00');
    leave(editor());
    click(screen.getByRole('button', { name: 'Save changes' }));
    return sent(onSaving).find((change) => change.type === 'insert')!;
  };

  it('writes a datetime that initNewRow gave as a Date back as a Date, on a new row of batch mode cleared in one edit and set in the next', () => {
    const inserted = newRowAt(new Date('2026-11-14T07:30:00Z'));
    expect(inserted.data.at).toBeInstanceOf(Date);
    expect((inserted.data.at as Date).getTime()).toBe(Date.parse('2026-11-14T08:00:00Z'));
  });

  it('writes an ISO string for a new row whose initNewRow gave the cell nothing, as before', () => {
    const inserted = newRowAt(null);
    expect(inserted.data.at).toBe('2026-11-14T08:00:00.000Z');
  });
});

describe('weekStartsOn', () => {
  const columns: DataGridColumn<Entry>[] = [
    ...COLUMNS,
    { field: 'day', caption: 'Day', dataType: 'date' },
  ];
  const data: Entry[] = [{ id: 'L-1', at: '2026-11-14T07:30:00Z', day: '2026-11-14' }];
  const firstWeekday = (button: HTMLElement) => {
    click(button);
    return popupOf(button).querySelector('.flg-calendar-weekday .flg-visually-hidden')?.textContent;
  };
  /** The first weekday of the DateTimePicker's calendar, of the date editor's and of the date filter cell's. */
  const firstWeekdays = () => {
    startEdit('L-1');
    const row = within(editedRow());
    const filter = screen.getByLabelText('Filter Day').closest<HTMLElement>('.flg-date-picker')!;
    return [
      firstWeekday(row.getByRole('button', { name: 'Choose date and time' })),
      firstWeekday(row.getByRole('button', { name: 'Choose date' })),
      firstWeekday(within(filter).getByRole('button', { name: 'Choose date' })),
    ];
  };

  it('starts every calendar of the grid on weekStartsOn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { unmount } = render(<Log columns={columns} data={data} filterRow weekStartsOn={1} />);
    expect(firstWeekdays()).toEqual(['Thứ Hai', 'Thứ Hai', 'Thứ Hai']);
    expect(warn).not.toHaveBeenCalled();
    unmount();

    render(<Log columns={columns} data={data} filterRow weekStartsOn={7 as never} />);
    expect(warn.mock.calls.map(([message]) => String(message))).toEqual([
      `${WARN_PREFIX} <DataGrid> weekStartsOn is a whole number from 0 to 6; 0 is used.`,
    ]);
    expect(firstWeekdays()).toEqual(['Chủ Nhật', 'Chủ Nhật', 'Chủ Nhật']);
  });
});
