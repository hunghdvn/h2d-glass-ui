import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDevWarnings } from '../../internal/warn';
import { DataGrid } from './DataGrid';
import type { DataGridChange, DataGridColumn, DataGridFilter, DataGridProps } from './index';

// The `time` column in the filter row, in the From/To popover of `between` and in the editors (spec phase 7
// Plan D): a TimePicker in each. What a layout engine decides (the popover under its field, Esc in each engine,
// the look) is proven in the stories. jsdom's popover is a stand-in that does not close on Esc, so a test that
// needs the list closed closes it by key, as the TimePicker's own tests do.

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

interface Shift {
  id: string;
  in: string | null;
}

// A column of HH:mm: its pickers read and write minutes. One value with seconds would make it a column that holds
// seconds, whose pickers all take them (see "a time column that holds seconds").
const SHIFTS: Shift[] = [
  { id: 'S-1', in: '08:30' },
  { id: 'S-2', in: '08:47' },
  { id: 'S-3', in: '08:15' },
  { id: 'S-4', in: '09:05' },
];

const COLUMNS: DataGridColumn<Shift>[] = [
  { field: 'id', caption: 'Shift', rowHeader: true, width: 100, allowFiltering: false },
  { field: 'in', caption: 'In', dataType: 'time', width: 110 },
];

function Shifts(props: Partial<DataGridProps<Shift>>) {
  return (
    <DataGrid
      data={SHIFTS}
      rowKey="id"
      columns={COLUMNS}
      caption="Shifts"
      paging={false}
      locale="vi-VN"
      filterRow
      onSaving={() => {}}
      {...props}
    />
  );
}

const table = () => document.querySelector<HTMLTableElement>('table[role]')!;
const dataRows = () =>
  Array.from(table().querySelectorAll<HTMLTableRowElement>('tbody > tr.flg-data-grid-row'));
const ids = () => dataRows().map((row) => row.children[0]!.textContent);
const rowOf = (id: string) => dataRows().find((row) => row.children[0]!.textContent?.includes(id))!;
const filterCell = () => screen.getByRole('combobox', { name: 'Filter In' }) as HTMLInputElement;
const lastFilter = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0];
const type = (element: HTMLElement, text: string) =>
  fireEvent.change(element, { target: { value: text } });
const press = (element: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean => {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true, ...init });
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
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
const operatorButton = (name: string) =>
  within(document.body).getByRole('button', { name: `Operator: ${name}` }) as HTMLButtonElement;
const radio = (name: string) =>
  Array.from(
    document
      .querySelector<HTMLElement>('.flg-data-grid-operator-menu')
      ?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [],
  ).find((item) => item.textContent === name)!;
const chooseOperator = (from: string, to: string) => {
  click(operatorButton(from));
  act(() => radio(to).click());
};
const popover = () => document.querySelector<HTMLElement>('.flg-data-grid-filter-popover')!;
const inPopover = (role: string, name: string) =>
  within(popover()).getByRole(role, { name, hidden: true }) as HTMLInputElement;
const button = (name: string) => inPopover('button', name);
const openList = (element: HTMLElement) => press(element, 'ArrowDown', { altKey: true });
const closeList = (element: HTMLElement) => press(element, 'ArrowUp', { altKey: true });
const option = (time: string) => document.querySelector<HTMLElement>(`[data-time="${time}"]`)!;
/**
 * The focus moved to `target` as a browser moves it on Tab or a press, which jsdom inside `act` does not: React
 * renders what the focusout asked for in the microtask after its listener, before the focus lands, with the body
 * focused meanwhile; and a focus given during that render ends the move there (Chrome, WebKit). A listener on the
 * document, after React's, makes the render; a focus it gave is given back once jsdom has moved on (the
 * `userMovesFocus` of DataGrid.range-filter.test.tsx).
 */
function userMovesFocus(target: HTMLElement) {
  const taken: HTMLElement[] = [];
  const renderNow = () => {
    flushSync(() => {});
    if (document.activeElement !== document.body) taken.push(document.activeElement as HTMLElement);
  };
  document.addEventListener('focusout', renderNow);
  try {
    act(() => target.focus());
  } finally {
    document.removeEventListener('focusout', renderNow);
  }
  if (taken[0]) act(() => taken[0]!.focus());
}

describe('a time cell', () => {
  it('is a TimePicker named after its column, the operator button first, the clock button out of the Tab order, written from the end', () => {
    render(<Shifts />);
    const root = filterCell().closest('.flg-time-picker')!;
    expect(root).toHaveClass('flg-data-grid-time');
    const frame = filterCell().closest('.flg-input')!;
    expect(frame.firstElementChild!.querySelector('.flg-data-grid-operator')).not.toBeNull();
    expect(
      within(frame as HTMLElement).getByRole('button', { name: 'Choose time' }),
    ).toHaveAttribute('tabindex', '-1');
    expect(frame.closest('[data-size]')).toHaveAttribute('data-size', 'sm');
  });

  it('applies a time typed on Enter or when left, and one chosen in the list at once, with the operator chosen', async () => {
    const onFilterChange = vi.fn();
    render(<Shifts onFilterChange={onFilterChange} />);
    chooseOperator('Equals', 'Greater than');
    type(filterCell(), '8');
    press(filterCell(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual({
      columns: { in: { operator: '>', value: '08:00' } },
    });
    expect(ids()).toEqual(['S-1', 'S-2', 'S-3', 'S-4']);
    type(filterCell(), '0845');
    leave(filterCell());
    expect(lastFilter(onFilterChange)).toEqual({
      columns: { in: { operator: '>', value: '08:45' } },
    });
    openList(filterCell());
    await aTaskLater();
    fireEvent.click(option('09:00'));
    expect(lastFilter(onFilterChange)).toEqual({
      columns: { in: { operator: '>', value: '09:00' } },
    });
    expect(ids()).toEqual(['S-4']);
  });

  it('takes the condition away once for text that is no time, and keeps the text and its fault', async () => {
    const onFilterChange = vi.fn();
    render(
      <Shifts
        defaultFilter={{ columns: { in: { value: '08:30' } } }}
        onFilterChange={onFilterChange}
      />,
    );
    expect(filterCell()).toHaveValue('08:30');
    type(filterCell(), '25:70');
    leave(filterCell());
    await aTaskLater();
    expect(filterCell()).toHaveAttribute('aria-invalid', 'true');
    expect(filterCell()).toHaveValue('25:70');
    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(lastFilter(onFilterChange)).toEqual({});
    type(filterCell(), '08:30');
    leave(filterCell());
    await aTaskLater();
    expect(filterCell()).not.toHaveAttribute('aria-invalid', 'true');
    expect(lastFilter(onFilterChange)).toEqual({ columns: { in: { value: '08:30' } } });
    expect(onFilterChange).toHaveBeenCalledTimes(2);
  });

  it("closes the list on Esc and keeps the text; the next Esc clears and applies; the one after is the grid's", () => {
    const onFilterChange = vi.fn();
    render(
      <Shifts
        defaultFilter={{ columns: { in: { value: '08:30' } } }}
        onFilterChange={onFilterChange}
      />,
    );
    act(() => filterCell().focus());
    openList(filterCell());
    expect(filterCell()).toHaveAttribute('aria-expanded', 'true');
    // The browser closes the list on this Esc; the cell leaves the key and the text alone.
    expect(press(filterCell(), 'Escape')).toBe(false);
    expect(filterCell()).toHaveValue('08:30');
    expect(onFilterChange).not.toHaveBeenCalled();
    closeList(filterCell());
    expect(filterCell()).toHaveAttribute('aria-expanded', 'false');
    expect(press(filterCell(), 'Escape')).toBe(true);
    expect(filterCell()).toHaveValue('');
    expect(lastFilter(onFilterChange)).toEqual({});
    expect(ids()).toHaveLength(4);
    // The grid takes it: the focus goes from the input to its cell.
    const cell = filterCell().closest('td')!;
    press(filterCell(), 'Escape');
    expect(cell).toHaveFocus();
    expect(onFilterChange).toHaveBeenCalledTimes(1);
  });

  it('leaves the focus on the cell it went to when leaving a typed time applies it', () => {
    const onFilterChange = vi.fn();
    render(
      <Shifts
        onFilterChange={onFilterChange}
        defaultFilter={{ columns: { in: { operator: '>' } } }}
      />,
    );
    act(() => filterCell().focus());
    type(filterCell(), '0845');
    const cell = rowOf('S-4').children[1] as HTMLElement;
    userMovesFocus(cell);
    expect(lastFilter(onFilterChange)).toEqual({
      columns: { in: { operator: '>', value: '08:45' } },
    });
    expect(ids()).toEqual(['S-2', 'S-4']);
    expect(cell).toHaveFocus();
  });

  it('gives the focus to the cell when the row it went to goes with the time typed', () => {
    render(<Shifts defaultFilter={{ columns: { in: { operator: '>' } } }} />);
    act(() => filterCell().focus());
    type(filterCell(), '0845');
    userMovesFocus(rowOf('S-1').children[1] as HTMLElement);
    expect(ids()).toEqual(['S-2', 'S-4']);
    expect(filterCell().closest('td')).toHaveFocus();
  });

  it('gives the focus to the cell a task later when the move that applied a typed time lands nowhere', async () => {
    render(<Shifts defaultFilter={{ columns: { in: { operator: '>' } } }} />);
    act(() => filterCell().focus());
    type(filterCell(), '0845');
    // The focus leaves for a cell and lands nowhere (the cell turned unfocusable meanwhile): the focusout says
    // where it went, the body keeps the focus, and nothing more comes.
    const active = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(document.body);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const cell = rowOf('S-4').children[1] as HTMLElement;
    act(() => {
      filterCell().dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: cell }),
      );
    });
    expect(ids()).toEqual(['S-2', 'S-4']);
    expect(focus).not.toHaveBeenCalled();
    await aTaskLater();
    active.mockRestore();
    expect(filterCell().closest('td')).toHaveFocus();
  });

  it("writes a held time in the grid's locale and hour cycle", () => {
    const filter = { columns: { in: { value: '08:00' } } };
    const { rerender } = render(<Shifts locale="en-US" defaultFilter={filter} />);
    expect(filterCell()).toHaveValue('8:00 AM');
    rerender(<Shifts locale="vi-VN" defaultFilter={filter} />);
    expect(filterCell()).toHaveValue('08:00');
  });
});

describe('the range of a time', () => {
  const between = (value?: [string | null, string | null]): DataGridFilter => ({
    columns: { in: { operator: 'between', ...(value ? { value } : {}) } },
  });

  it('says the range in its cell', () => {
    const { rerender } = render(<Shifts defaultFilter={between(['08:00', '17:00'])} />);
    expect(filterCell()).toHaveValue('08:00 – 17:00');
    expect(filterCell().closest('.flg-input')).toHaveClass('flg-data-grid-filter-number');
    rerender(<Shifts filter={between(['08:00', null])} />);
    expect(filterCell()).toHaveValue('≥ 08:00');
  });

  it('edits the ends with two TimePickers named From and To, and applies them as typed on OK', () => {
    const onFilterChange = vi.fn();
    render(<Shifts defaultFilter={between()} onFilterChange={onFilterChange} />);
    click(filterCell());
    expect(popover().querySelectorAll('.flg-time-picker.flg-data-grid-time')).toHaveLength(2);
    type(inPopover('combobox', 'From'), '17:00');
    leave(inPopover('combobox', 'From'));
    type(inPopover('combobox', 'To'), '08:00');
    leave(inPopover('combobox', 'To'));
    fireEvent.click(button('OK'));
    // A From after its To is a range across midnight, not a slip: it is not swapped.
    expect(lastFilter(onFilterChange)).toEqual({
      columns: { in: { operator: 'between', value: ['17:00', '08:00'] } },
    });
    expect(filterCell()).toHaveValue('17:00 – 08:00');
  });

  it('keeps a range across midnight as typed, on OK and on Enter in an end, and shows the night rows', async () => {
    const night: Shift[] = [
      { id: 'N-1', in: '23:00' },
      { id: 'N-2', in: '02:00' },
      { id: 'N-3', in: '12:00' },
      { id: 'N-4', in: '22:00' },
      { id: 'N-5', in: '06:00' },
    ];
    const onFilterChange = vi.fn();
    render(<Shifts data={night} defaultFilter={between()} onFilterChange={onFilterChange} />);
    click(filterCell());
    type(inPopover('combobox', 'From'), '22:00');
    leave(inPopover('combobox', 'From'));
    type(inPopover('combobox', 'To'), '06:00');
    leave(inPopover('combobox', 'To'));
    fireEvent.click(button('OK'));
    expect(lastFilter(onFilterChange)).toEqual(between(['22:00', '06:00']));
    expect(filterCell()).toHaveValue('22:00 – 06:00');
    expect(ids()).toEqual(['N-1', 'N-2', 'N-4', 'N-5']);

    click(filterCell());
    expect(inPopover('combobox', 'From')).toHaveValue('22:00');
    expect(inPopover('combobox', 'To')).toHaveValue('06:00');
    type(inPopover('combobox', 'To'), '05:00');
    press(inPopover('combobox', 'To'), 'Enter');
    await aTaskLater();
    expect(showing.has(popover())).toBe(false);
    expect(lastFilter(onFilterChange)).toEqual(between(['22:00', '05:00']));
    expect(filterCell()).toHaveValue('22:00 – 05:00');
    expect(ids()).toEqual(['N-1', 'N-2', 'N-4']);
  });

  it('refuses an end that is no time on OK, with the focus on it', () => {
    const onFilterChange = vi.fn();
    render(<Shifts defaultFilter={between()} onFilterChange={onFilterChange} />);
    click(filterCell());
    type(inPopover('combobox', 'From'), '08:00');
    leave(inPopover('combobox', 'From'));
    type(inPopover('combobox', 'To'), 'abc');
    leave(inPopover('combobox', 'To'));
    fireEvent.click(button('OK'));
    expect(showing.has(popover())).toBe(true);
    expect(inPopover('combobox', 'To')).toHaveFocus();
    expect(onFilterChange).not.toHaveBeenCalled();
  });
});

describe('the precision of the pickers of a time column', () => {
  // HH:mm:ss among HH:mm: the column holds seconds, so each of its pickers reads and writes them.
  const SECONDS: Shift[] = [
    { id: 'S-1', in: '08:30:15' },
    { id: 'S-2', in: '08:30' },
    { id: 'S-3', in: '09:00:30' },
    { id: 'S-4', in: '09:05' },
  ];
  const between = (value?: [string | null, string | null]): DataGridFilter => ({
    columns: { in: { operator: 'between', ...(value ? { value } : {}) } },
  });
  const editor = () => within(table()).getByRole('combobox', { name: 'In' }) as HTMLInputElement;
  const pressButton = (name: string) => act(() => screen.getByRole('button', { name }).click());
  const setEnds = (from: string, to: string) => {
    type(inPopover('combobox', 'From'), from);
    leave(inPopover('combobox', 'From'));
    type(inPopover('combobox', 'To'), to);
    leave(inPopover('combobox', 'To'));
  };

  it('filters a column that holds seconds to the second in its cell', () => {
    const onFilterChange = vi.fn();
    render(<Shifts data={SECONDS} onFilterChange={onFilterChange} />);
    type(filterCell(), '08:30:15');
    press(filterCell(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual({ columns: { in: { value: '08:30:15' } } });
    expect(filterCell()).toHaveValue('08:30:15');
    expect(ids()).toEqual(['S-1']);
  });

  it('takes seconds in both ends of between in a column that holds them', () => {
    const onFilterChange = vi.fn();
    render(<Shifts data={SECONDS} defaultFilter={between()} onFilterChange={onFilterChange} />);
    click(filterCell());
    setEnds('08:00:00', '09:00:59');
    fireEvent.click(button('OK'));
    expect(lastFilter(onFilterChange)).toEqual(between(['08:00:00', '09:00:59']));
    expect(ids()).toEqual(['S-1', 'S-2', 'S-3']);
  });

  it('shows a condition with seconds set from outside with its seconds, in a column of HH:mm too', () => {
    render(<Shifts defaultFilter={{ columns: { in: { value: '08:30:15' } } }} />);
    expect(filterCell()).toHaveValue('08:30:15');
  });

  it('shows the ends of a between with seconds set from outside with their seconds, in a column of HH:mm too', () => {
    render(<Shifts defaultFilter={between(['08:00:15', '09:00'])} />);
    click(filterCell());
    expect(inPopover('combobox', 'From')).toHaveValue('08:00:15');
    expect(inPopover('combobox', 'To')).toHaveValue('09:00:00');
  });

  it('edits a new row, and a row saved as HH:mm, to the second in a column that holds seconds', () => {
    const onSaving = vi.fn();
    render(
      <Shifts data={SECONDS} editing={{ mode: 'row', allowAdding: true }} onSaving={onSaving} />,
    );
    click(screen.getByRole('button', { name: 'Add row' }));
    type(editor(), '08:30:15');
    leave(editor());
    expect(editor()).toHaveValue('08:30:15');
    pressButton('Save (new)');
    expect(onSaving.mock.calls[0]![0]).toMatchObject([
      { type: 'insert', data: { in: '08:30:15' } },
    ]);
    onSaving.mockClear();
    pressButton('Edit S-2');
    expect(editor()).toHaveValue('08:30:00');
    type(editor(), '08:31:05');
    leave(editor());
    pressButton('Save S-2');
    expect(onSaving.mock.calls[0]![0]).toMatchObject([
      { type: 'update', data: { in: '08:31:05' } },
    ]);
  });

  it('keeps minutes everywhere in a column of HH:mm: its cell, both ends of between and the editor', () => {
    const onFilterChange = vi.fn();
    const onSaving = vi.fn();
    render(
      <Shifts
        onFilterChange={onFilterChange}
        editing={{ mode: 'row', allowAdding: true }}
        onSaving={onSaving}
      />,
    );
    click(screen.getByRole('button', { name: 'Add row' }));
    type(editor(), '08:30:15');
    leave(editor());
    expect(editor()).toHaveValue('08:30');
    pressButton('Save (new)');
    expect(onSaving.mock.calls[0]![0]).toMatchObject([{ type: 'insert', data: { in: '08:30' } }]);

    type(filterCell(), '08:30:15');
    press(filterCell(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual({ columns: { in: { value: '08:30' } } });
    expect(filterCell()).toHaveValue('08:30');

    chooseOperator('Equals', 'Between');
    click(filterCell());
    setEnds('08:00:15', '09:00:59');
    expect(inPopover('combobox', 'From')).toHaveValue('08:00');
    fireEvent.click(button('OK'));
    expect(lastFilter(onFilterChange)).toEqual(between(['08:00', '09:00']));
  });
});

describe.each(['row', 'cell', 'batch'] as const)('editing a time in %s mode', (mode) => {
  const edited = () => table().querySelector<HTMLTableRowElement>('tr[data-editing]');
  const editor = () => within(table()).getByRole('combobox', { name: 'In' }) as HTMLInputElement;
  const start = (id: string) => {
    if (mode === 'row') act(() => screen.getByRole('button', { name: `Edit ${id}` }).click());
    else click(rowOf(id).children[1] as HTMLElement);
  };
  const save = () => {
    if (mode !== 'cell') leave(editor());
    if (mode === 'row') act(() => screen.getByRole('button', { name: /^Save S-/ }).click());
    else if (mode === 'cell') press(editor(), 'Enter');
    else click(screen.getByRole('button', { name: 'Save changes' }));
  };
  const sent = (spy: ReturnType<typeof vi.fn>): DataGridChange<Shift>[] =>
    spy.mock.calls[0]![0] as DataGridChange<Shift>[];

  it('edits a time with a TimePicker written from the end', () => {
    const onSaving = vi.fn();
    render(<Shifts editing={{ mode }} onSaving={onSaving} />);
    start('S-1');
    expect(editor().closest('.flg-time-picker')).toHaveClass('flg-data-grid-time');
    expect(mode === 'row' ? edited() : editor().closest('td')).not.toBeNull();
    type(editor(), '0905');
    save();
    expect(sent(onSaving)).toMatchObject([{ type: 'update', data: { in: '09:05' } }]);
  });

  it('keeps the seconds of a value written with them, and takes seconds in a blank cell of that column', () => {
    const onSaving = vi.fn();
    const data: Shift[] = [
      { id: 'S-1', in: '08:30:15' },
      { id: 'S-2', in: null },
    ];
    render(<Shifts data={data} editing={{ mode }} onSaving={onSaving} />);
    start('S-1');
    expect(editor()).toHaveValue('08:30:15');
    type(editor(), '09:00:30');
    save();
    expect(sent(onSaving)).toMatchObject([{ data: { in: '09:00:30' } }]);
    onSaving.mockClear();
    if (mode === 'batch') return;
    start('S-2');
    type(editor(), '9');
    save();
    // The column holds seconds (S-1 has them), so its blank cell is edited to the second too.
    expect(sent(onSaving)).toMatchObject([{ data: { in: '09:00:00' } }]);
  });
});

describe('editing a time, in the modes that differ', () => {
  const editor = () => within(table()).getByRole('combobox', { name: 'In' }) as HTMLInputElement;

  it('records no change for 08:15 typed over 08:15:00 (batch)', () => {
    const onSaving = vi.fn();
    const data = SHIFTS.map((shift) => (shift.id === 'S-3' ? { ...shift, in: '08:15:00' } : shift));
    render(<Shifts data={data} editing={{ mode: 'batch' }} onSaving={onSaving} />);
    click(rowOf('S-3').children[1] as HTMLElement);
    type(editor(), '08:15');
    leave(editor());
    expect(rowOf('S-3').children[1]).not.toHaveAttribute('data-changed');
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(onSaving).not.toHaveBeenCalled();
  });

  it('starts a cell edit with the key typed', () => {
    render(<Shifts editing={{ mode: 'cell' }} />);
    const cell = rowOf('S-1').children[1] as HTMLElement;
    act(() => cell.focus());
    press(cell, '9');
    expect(editor()).toHaveValue('9');
  });

  it('closes the list on Esc before the edit is cancelled', () => {
    render(<Shifts editing={{ mode: 'cell' }} />);
    click(rowOf('S-1').children[1] as HTMLElement);
    openList(editor());
    expect(editor()).toHaveAttribute('aria-expanded', 'true');
    // The first Esc is the list's (the browser closes it); the grid leaves the edit open.
    press(editor(), 'Escape');
    expect(table().querySelector('td[data-editing]')).not.toBeNull();
    closeList(editor());
    expect(editor()).toHaveAttribute('aria-expanded', 'false');
    press(editor(), 'Escape');
    expect(table().querySelector('td[data-editing]')).toBeNull();
  });
});
