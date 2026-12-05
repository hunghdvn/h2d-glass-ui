import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createRef } from 'react';
import type { Ref } from 'react';
import { flushSync } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import type { CalendarRange } from '../calendar/Calendar';
import { dateRangePresets } from '../date-range-picker/presets';
import type { DateRangePreset } from '../date-range-picker/presets';
import { DataGrid } from './DataGrid';
import type { DataGridColumn, DataGridFilter, DataGridHandle, DataGridProps } from './index';

// The range filter of a date or datetime column (phase 7 Plan D, G1): a read-only field in the filter row that
// says the range short, and a popup of its own with two typed ends, two months and the presets, as a
// DateRangePicker has. What needs a layout engine or the top layer (the popup under its field, Esc and a light
// dismiss closing it, the focus after them in each engine) is proven in the stories; here the browser's close
// is imitated with its `beforetoggle` and `toggle` events, and the width of the window with `matchMedia`.

// Which popovers are showing: jsdom has no Popover API.
let showing: Set<Element>;

/**
 * A window `px` wide: `matchMedia` answers each `(min-width: Npx)` query by it, as a browser does (the
 * `stubWidth` of DateRangePicker.test.tsx). Returns a resize, which tells the lists that listen.
 */
function stubWidth(px: number) {
  let width = px;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const min = /\(min-width:\s*(\d+)px\)/.exec(query);
      return {
        get matches() {
          return min !== null && width >= Number(min[1]);
        },
        media: query,
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      };
    }),
  );
  return (next: number) =>
    act(() => {
      width = next;
      for (const listener of [...listeners]) listener();
    });
}

beforeEach(() => {
  resetDevWarnings();
  // jsdom's document has no focus once an input is blurred, which would read as a window switch.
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
  // Today is Saturday 14 November 2026; the timers stay real.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-14T12:00:00Z'));
  stubWidth(1280);
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

interface Row {
  id: string;
  day: string;
}

const ROWS: Row[] = [
  { id: 'N-14', day: '2026-11-14' },
  { id: 'N-13', day: '2026-11-13' },
  { id: 'N-12', day: '2026-11-12' },
  { id: 'O-30', day: '2026-10-30' },
];

const COLUMNS: DataGridColumn<Row>[] = [
  { field: 'id', caption: 'Id', rowHeader: true, width: 80, allowFiltering: false },
  { field: 'day', caption: 'Ngày', dataType: 'date', width: 150 },
];

const BETWEEN: DataGridFilter = { columns: { day: { operator: 'between' } } };
/** The filter of a range of the day column. */
const range = (value: readonly (string | null)[]): DataGridFilter => ({
  columns: { day: { operator: 'between', value } },
});

/** A grid in Vietnamese, with weeks from Monday, whose day column filters between two days. */
function Sheet({
  gridRef,
  ...props
}: Partial<DataGridProps<Row>> & { gridRef?: Ref<DataGridHandle> }) {
  return (
    <DataGrid
      ref={gridRef}
      data={ROWS}
      rowKey="id"
      columns={COLUMNS}
      caption="Days"
      paging={false}
      locale="vi-VN"
      weekStartsOn={1}
      filterRow
      defaultFilter={BETWEEN}
      {...props}
    />
  );
}

const grid = () => screen.getByRole('grid') as HTMLTableElement;
const ids = () =>
  Array.from(grid().querySelectorAll<HTMLElement>('tbody > tr')).map(
    (row) => row.children[0]!.textContent,
  );
const root = () => document.querySelector<HTMLElement>('.flg-data-grid-range-filter')!;
/** The read-only field: named "Filter Ngày", and after the range when there is one. */
const field = (name: string | RegExp = /^Filter Ngày/) =>
  screen.getByRole('combobox', { name }) as HTMLInputElement;
const calendarButton = () => root().querySelector<HTMLButtonElement>('.flg-date-picker-button')!;
const operator = () => root().querySelector<HTMLElement>('.flg-data-grid-operator')!;
const popup = () => document.querySelector<HTMLElement>('.flg-data-grid-range-popup')!;
const from = () => popup().querySelector<HTMLInputElement>('input[data-end="start"]')!;
const to = () => popup().querySelector<HTMLInputElement>('input[data-end="end"]')!;
const day = (iso: string) => popup().querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const tabStop = () => popup().querySelector<HTMLElement>('button[data-date][tabindex="0"]')!;
const titles = () =>
  Array.from(popup().querySelectorAll('.flg-calendar-title')).map((title) => title.textContent);
const message = () => popup().querySelector('.flg-field-error')?.textContent ?? null;
const isOpen = () => field().getAttribute('aria-expanded') === 'true';
// jsdom takes the popup for hidden: what is in it is found anyway.
const options = () => within(popup()).queryAllByRole('option', { hidden: true });
const option = (name: string) => within(popup()).getByRole('option', { name, hidden: true });
const list = () => within(popup()).getByRole('listbox', { hidden: true });
const monthButton = (name: 'Previous month' | 'Next month') =>
  within(popup()).getByRole('button', { name, hidden: true });
const nov = (first: number, last: number) =>
  Array.from(
    { length: last - first + 1 },
    (_, i) => `2026-11-${String(first + i).padStart(2, '0')}`,
  );
const lastFilter = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0];
const type = (input: HTMLElement, text: string) =>
  fireEvent.change(input, { target: { value: text } });
/** A key pressed on `element`; true when it was cancelled. */
const press = (element: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean => {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true, ...init });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
/** A press and a click on an element, as a mouse makes them. */
function click(element: HTMLElement) {
  fireEvent.pointerDown(element, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 });
  fireEvent.mouseDown(element);
  fireEvent.pointerUp(element, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0 });
  fireEvent.click(element, { detail: 1 });
}
const focusOn = (element: HTMLElement) => act(() => element.focus());
/** The browser closes the popup itself (Esc, a light dismiss): `beforetoggle`, then `toggle`. */
const browserCloses = () =>
  act(() => {
    const element = popup();
    element.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' }));
    showing.delete(element);
    element.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
  });
/**
 * The focus moved to `target` as a browser moves it on Tab or a press, which jsdom inside `act` does not: React
 * renders what the focusout asked for in the microtask after its listener, before the focus lands, with the body
 * focused meanwhile; and a focus given during that render ends the move there (Chrome, WebKit). A listener on the
 * document, after React's, makes the render; a focus it gave is given back once jsdom has moved on.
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
/**
 * A press outside the popup on what takes no focus (the page), in the order of Chrome and Firefox: the
 * mousedown sends the focus in `input` nowhere while the popup still shows, and the popup is light-dismissed
 * on pointerup.
 */
const pressOutside = (input: HTMLElement) => {
  fireEvent.pointerDown(document.body);
  fireEvent.mouseDown(document.body);
  act(() => input.blur());
  expect(showing.has(popup())).toBe(true);
  fireEvent.pointerUp(document.body);
  browserCloses();
};
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('the field', () => {
  it('is a field with the operator button, a read-only combobox and a calendar button out of the Tab order', () => {
    render(<Sheet />);
    expect(root()).toHaveClass('flg-date-picker', 'flg-data-grid-range-filter');
    expect(root()).toHaveAttribute('data-size', 'sm');
    const frame = root().querySelector('.flg-input')!;
    expect(frame).toHaveAttribute('data-size', 'sm');
    expect(Array.from(frame.children).map((child) => child.tagName)).toEqual([
      'SPAN',
      'INPUT',
      'BUTTON',
    ]);
    expect(frame.firstElementChild).toHaveClass('flg-input-adornment');
    expect(within(frame.firstElementChild as HTMLElement).getByRole('button')).toBe(operator());
    expect(operator()).toHaveAccessibleName('Operator: Between');
    expect(frame.children[1]).toBe(field('Filter Ngày'));
    expect(field()).toHaveClass('flg-data-grid-range-text');
    expect(field()).toHaveAttribute('readonly');
    expect(field()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).toHaveAttribute('placeholder', 'From – to');
    expect(calendarButton()).toBe(frame.children[2]);
    expect(calendarButton()).toHaveAttribute('tabindex', '-1');
    expect(calendarButton()).toHaveAttribute('aria-hidden', 'true');
    expect(calendarButton()).toHaveAttribute('aria-label', 'Choose dates');
    // A press on it leaves the focus where it is.
    expect(fireEvent.mouseDown(calendarButton())).toBe(false);
  });

  it('writes the short range and names the whole one', () => {
    const { rerender } = render(<Sheet filter={range(['2026-11-01', '2026-11-14'])} />);
    expect(field()).toHaveValue('01/11 – 14/11');
    expect(field()).toHaveAccessibleName('Filter Ngày, 1 tháng 11, 2026 to 14 tháng 11, 2026');
    rerender(<Sheet filter={range(['2025-12-01', '2026-01-14'])} />);
    expect(field()).toHaveValue('01/12/25 – 14/01/26');
    rerender(<Sheet filter={range(['2026-11-01', null])} />);
    expect(field()).toHaveValue('01/11 –');
    expect(field()).toHaveAccessibleName('Filter Ngày, from 1 tháng 11, 2026');
    cleanup();
    render(
      <Sheet
        filter={range([null, '2026-11-14'])}
        labels={{
          filterRangeName: (caption, start, end) => `${caption}: ${start ?? '…'} → ${end ?? '…'}`,
        }}
      />,
    );
    expect(field('Ngày: … → 14 tháng 11, 2026')).toHaveValue('– 14/11');
  });

  it('writes the year on the server and drops it once mounted', async () => {
    const element = <Sheet defaultFilter={range(['2026-11-01', '2026-11-14'])} />;
    const html = renderToString(element);
    expect(html).toContain('value="01/11/26 – 14/11/26"');
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const error = vi.spyOn(console, 'error');
    let hydrated: ReturnType<typeof hydrateRoot> | undefined;
    onTestFinished(() => {
      act(() => hydrated?.unmount());
      container.remove();
    });
    await act(async () => {
      hydrated = hydrateRoot(container, element);
    });
    expect(error).not.toHaveBeenCalled();
    expect(field()).toHaveValue('01/11 – 14/11');
  });

  it('is one Tab stop beside the operator button in widget mode', () => {
    render(<Sheet />);
    const cell = field().closest('td')!;
    focusOn(cell);
    // Enter goes into the value of the cell, the field, as in every filter cell; it opens nothing.
    expect(press(cell, 'Enter')).toBe(true);
    expect(field()).toHaveFocus();
    expect(isOpen()).toBe(false);
    // The calendar button is never a stop.
    expect(press(field(), 'Tab')).toBe(true);
    expect(operator()).toHaveFocus();
    expect(press(operator(), 'Tab')).toBe(true);
    expect(field()).toHaveFocus();
    expect(press(field(), 'Tab', { shiftKey: true })).toBe(true);
    expect(operator()).toHaveFocus();
  });
});

describe('opening', () => {
  it('opens on a press of the field or the button, on Enter with or without Ctrl, Alt or Meta, and on Alt+ArrowDown, with the focus on From; a second press closes it', () => {
    render(<Sheet />);
    const opened = () => {
      expect(field()).toHaveAttribute('aria-expanded', 'true');
      expect(field()).toHaveAttribute('aria-controls', popup().id);
      expect(showing.has(popup())).toBe(true);
      expect(document.activeElement).toBe(from());
    };
    click(field());
    opened();
    click(field());
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    click(calendarButton());
    opened();
    click(calendarButton());
    expect(isOpen()).toBe(false);
    for (const held of [{}, { ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      focusOn(field());
      expect(press(field(), 'Enter', held)).toBe(true);
      opened();
      click(field());
    }
    focusOn(field());
    expect(press(field(), 'ArrowDown', { altKey: true })).toBe(true);
    opened();
  });

  it('lays out as the DateRangePicker does: presets column from 768px, chips at 700px, one month below 640px', () => {
    const calendar = () => popup().querySelector('.flg-calendar')!;
    const divider = () => popup().querySelector('.flg-divider[data-orientation="vertical"]');
    const chips = () => within(popup()).queryByRole('group', { name: 'Presets', hidden: true });
    render(<Sheet />);
    click(field());
    expect(popup()).toHaveAttribute('data-layout', 'wide');
    expect(list()).toHaveAttribute('aria-label', 'Presets');
    expect(options()).toHaveLength(9);
    expect(divider()).not.toBeNull();
    expect(calendar()).toHaveAttribute('data-months', '2');
    expect(chips()).toBeNull();
    cleanup();
    stubWidth(700);
    render(<Sheet />);
    click(field());
    expect(popup()).toHaveAttribute('data-layout', 'medium');
    expect(chips()).toHaveClass('flg-date-range-chips');
    expect(within(chips()!).getAllByRole('button', { hidden: true })).toHaveLength(9);
    expect(within(popup()).queryByRole('listbox', { hidden: true })).toBeNull();
    expect(calendar()).toHaveAttribute('data-months', '2');
    cleanup();
    stubWidth(390);
    render(<Sheet />);
    click(field());
    expect(popup()).toHaveAttribute('data-layout', 'phone');
    expect(calendar()).not.toHaveAttribute('data-months');
    expect(popup().querySelectorAll('.flg-calendar-grid')).toHaveLength(1);
    cleanup();
    stubWidth(1280);
    render(<Sheet filterRow={{ datePresets: false }} />);
    click(field());
    expect(popup()).toHaveAttribute('data-layout', 'wide');
    expect(within(popup()).queryByRole('listbox', { hidden: true })).toBeNull();
    expect(divider()).toBeNull();
  });

  it('opens the calendar on the month of From, else of today, and a range in another year where it is', () => {
    render(<Sheet defaultFilter={range(['2025-12-01', '2026-01-14'])} />);
    click(field());
    expect(titles()).toEqual(['tháng 12 năm 2025', 'tháng 1 năm 2026']);
    expect(tabStop()).toBe(day('2025-12-01'));
    expect(popup().querySelectorAll('.flg-calendar-grid')[0]!.contains(tabStop())).toBe(true);
    cleanup();
    render(<Sheet />);
    click(field());
    expect(titles()).toEqual(['tháng 11 năm 2026', 'tháng 12 năm 2026']);
    expect(tabStop()).toBe(day('2026-11-14'));
  });

  it('moves the two months to a range applied while the popup stays open', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '15/01/2027');
    focusOn(to());
    type(to(), '20/01/2027');
    focusOn(monthButton('Previous month'));
    expect(lastFilter(onFilterChange)).toEqual(range(['2027-01-15', '2027-01-20']));
    expect(isOpen()).toBe(true);
    expect(titles()).toEqual(['tháng 1 năm 2027', 'tháng 2 năm 2027']);
    expect(tabStop()).toBe(day('2027-01-15'));
  });
});

describe('typing', () => {
  it('applies an end typed when its input is left inside the popup, and keeps the popup open', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '01/11/2026');
    focusOn(to());
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-01', null]));
    expect(isOpen()).toBe(true);
    type(to(), '14/11/2026');
    press(to(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual(range(['2026-11-01', '2026-11-14']));
    expect(onFilterChange).toHaveBeenCalledTimes(2);
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    expect(ids()).toEqual(['N-14', 'N-13', 'N-12']);
  });

  it('swaps ends typed in the wrong order, once, also on Ctrl+Enter', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '14/11/2026');
    type(to(), '01/11/2026');
    expect(press(to(), 'Enter', { ctrlKey: true })).toBe(true);
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-01', '2026-11-14']));
    expect(isOpen()).toBe(false);
    click(field());
    expect(from()).toHaveValue('01/11/2026');
    expect(to()).toHaveValue('14/11/2026');
  });

  it('keeps an open end open, and both empty takes the value away with the operator kept', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '01/11/2026');
    press(from(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual(range(['2026-11-01', null]));
    expect(field()).toHaveValue('01/11 –');
    expect(ids()).toEqual(['N-14', 'N-13', 'N-12']);
    click(field());
    expect(from()).toHaveValue('01/11/2026');
    type(from(), '');
    type(to(), '12/11/2026');
    press(to(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual(range([null, '2026-11-12']));
    expect(field()).toHaveValue('– 12/11');
    expect(ids()).toEqual(['N-12', 'O-30']);
    click(field());
    type(to(), '');
    press(to(), 'Enter');
    expect(lastFilter(onFilterChange)).toEqual(BETWEEN);
    expect(field('Filter Ngày')).toHaveValue('');
    expect(ids()).toHaveLength(4);
    expect(operator()).toHaveAccessibleName('Operator: Between');
  });

  it('keeps text that is no date with its message, applies nothing, and stays open on Enter', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '01/11/2026');
    type(to(), 'abc');
    expect(fireEvent.keyDown(to(), { key: 'Enter' })).toBe(false);
    expect(isOpen()).toBe(true);
    expect(to()).toHaveAttribute('aria-invalid', 'true');
    expect(from()).not.toHaveAttribute('aria-invalid');
    expect(message()).toBe('Invalid date');
    const error = popup().querySelector('.flg-field-error')!;
    expect(to()).toHaveAttribute('aria-describedby', error.id);
    expect(from()).toHaveAttribute('aria-describedby', error.id);
    expect(onFilterChange).not.toHaveBeenCalled();
    expect(from()).toHaveValue('01/11/2026');
    type(to(), '14/11/2026');
    press(to(), 'Enter');
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-01', '2026-11-14']));
  });

  it('takes the message away from an input that now says a day when the other is refused again', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), 'abc');
    type(to(), 'xyz');
    press(to(), 'Enter');
    expect(from()).toHaveAttribute('aria-invalid', 'true');
    expect(to()).toHaveAttribute('aria-invalid', 'true');
    // From mended alone: To is refused again, and the message the popup shows is To's, not From's of before.
    type(from(), '01/11/2026');
    press(from(), 'Enter');
    expect(isOpen()).toBe(true);
    expect(from()).not.toHaveAttribute('aria-invalid');
    expect(to()).toHaveAttribute('aria-invalid', 'true');
    expect(message()).toBe('Invalid date');
    const error = popup().querySelector('.flg-field-error')!;
    expect(to()).toHaveAttribute('aria-describedby', error.id);
    expect(from()).toHaveValue('01/11/2026');
    expect(onFilterChange).not.toHaveBeenCalled();
    // To mended too: the range is applied.
    type(to(), '14/11/2026');
    press(to(), 'Enter');
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-01', '2026-11-14']));
  });

  it('drops what was typed and not applied when Esc or a press outside closes the popup', () => {
    const onFilterChange = vi.fn();
    render(
      <Sheet defaultFilter={range(['2026-11-01', '2026-11-14'])} onFilterChange={onFilterChange} />,
    );
    click(field());
    type(from(), '05/11/2026');
    type(to(), 'abc');
    press(to(), 'Enter');
    expect(message()).toBe('Invalid date');
    // Esc is the browser's: it closes the popup.
    expect(press(to(), 'Escape')).toBe(false);
    browserCloses();
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    click(field());
    expect(from()).toHaveValue('01/11/2026');
    expect(to()).toHaveValue('14/11/2026');
    expect(to()).not.toHaveAttribute('aria-invalid');
    expect(message()).toBeNull();
    type(from(), '05/11/2026');
    // A press outside, which the browser takes for a light dismiss.
    pressOutside(from());
    expect(isOpen()).toBe(false);
    click(field());
    expect(from()).toHaveValue('01/11/2026');
    type(from(), '05/11/2026');
    // A press on another control that Safari does not focus: the popup is hidden with the focus still in
    // From, which then loses it to nowhere.
    fireEvent.pointerDown(operator());
    act(() => {
      const element = popup();
      element.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' }));
      showing.delete(element);
      from().blur();
      element.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });
    expect(isOpen()).toBe(false);
    expect(onFilterChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('01/11 – 14/11');
  });

  it('applies and says nothing when a press outside on what takes no focus sends the focus of an input nowhere', async () => {
    const onFilterChange = vi.fn();
    render(
      <Sheet defaultFilter={range(['2026-11-01', '2026-11-14'])} onFilterChange={onFilterChange} />,
    );
    const said = () =>
      Array.from(root().querySelectorAll('[aria-live]')).map((region) => region.textContent);
    for (const [name, input] of [
      ['From', from],
      ['To', to],
    ] as const) {
      for (const typed of ['09/11/2026', 'abc']) {
        const at = `${name}, To ${typed}`;
        click(field());
        focusOn(input());
        type(from(), '05/11/2026');
        type(to(), typed);
        pressOutside(input());
        await aTaskLater();
        expect(isOpen(), at).toBe(false);
        expect(onFilterChange, at).not.toHaveBeenCalled();
        expect(said(), at).not.toContain('Invalid date');
        click(field());
        expect(from(), at).toHaveValue('01/11/2026');
        expect(to(), at).toHaveValue('14/11/2026');
        expect(message(), at).toBeNull();
        click(field());
      }
    }
  });

  it('applies what the inputs say when a press in the popup sends the focus of one nowhere', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '05/11/2026');
    type(to(), '09/11/2026');
    // A press on what takes no focus: the title of a month.
    const title = popup().querySelector<HTMLElement>('.flg-calendar-title')!;
    fireEvent.pointerDown(title);
    fireEvent.mouseDown(title);
    act(() => from().blur());
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-05', '2026-11-09']));
    expect(isOpen()).toBe(true);
    // A press on a button, which Safari does not focus.
    focusOn(to());
    type(to(), '10/11/2026');
    const next = monthButton('Next month');
    fireEvent.pointerDown(next);
    fireEvent.mouseDown(next);
    act(() => to().blur());
    expect(lastFilter(onFilterChange)).toEqual(range(['2026-11-05', '2026-11-10']));
    expect(onFilterChange).toHaveBeenCalledTimes(2);
    expect(isOpen()).toBe(true);
  });

  it('drops what was typed and not applied when the filter is cleared and the parent keeps it', () => {
    const ref = createRef<DataGridHandle>();
    render(<Sheet gridRef={ref} filter={range(['2026-11-01', null])} onFilterChange={() => {}} />);
    click(field());
    type(from(), 'abc');
    type(to(), '14/11/2026');
    press(to(), 'Enter');
    expect(message()).toBe('Invalid date');
    act(() => ref.current!.clearFilter());
    expect(isOpen()).toBe(true);
    expect(from()).toHaveValue('01/11/2026');
    expect(to()).toHaveValue('');
    expect(message()).toBeNull();
  });

  it('writes the inputs in a new grid locale and keeps their verdicts', () => {
    const { rerender } = render(<Sheet />);
    click(field());
    type(from(), 'abc');
    // Leaving From reads it.
    focusOn(to());
    expect(from()).toHaveAttribute('aria-invalid', 'true');
    expect(message()).toBe('Invalid date');
    type(to(), '14/11/2026');
    rerender(<Sheet locale="en-US" />);
    expect(isOpen()).toBe(true);
    expect(from()).toHaveValue('abc');
    expect(from()).toHaveAttribute('aria-invalid', 'true');
    expect(message()).toBe('Invalid date');
    expect(to()).toHaveValue('11/14/2026');
    expect(to()).toHaveAttribute('placeholder', 'mm/dd/yyyy');
  });
});

describe('the calendar and the presets', () => {
  it('writes the first press into From without applying it, and applies the second press and closes', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    fireEvent.click(day('2026-11-03'));
    expect(from()).toHaveValue('03/11/2026');
    expect(to()).toHaveValue('');
    expect(onFilterChange).not.toHaveBeenCalled();
    fireEvent.click(day('2026-11-09'));
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-03', '2026-11-09']));
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue('03/11 – 09/11');
  });

  it('takes a pressed start away when the focus comes to an input, which shows what it holds again', () => {
    render(<Sheet defaultFilter={range(['2026-11-20', '2026-11-25'])} />);
    click(field());
    focusOn(day('2026-11-20'));
    fireEvent.click(day('2026-11-03'));
    expect(from()).toHaveValue('03/11/2026');
    expect(to()).toHaveValue('');
    focusOn(to());
    expect(from()).toHaveValue('20/11/2026');
    expect(to()).toHaveValue('25/11/2026');
    expect(popup().querySelector('[data-preview]')).toBeNull();
  });

  it('applies a preset and closes, marks the one equal to the condition, and calls nothing for the same range', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    fireEvent.click(option('Last 7 days'));
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-08', '2026-11-14']));
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue('08/11 – 14/11');
    click(field());
    expect(option('Last 7 days')).toHaveAttribute('aria-selected', 'true');
    expect(options().filter((item) => item.getAttribute('aria-selected') === 'true')).toHaveLength(
      1,
    );
    fireEvent.click(option('Last 7 days'));
    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
  });

  it('applies the same range from typing, the calendar and a preset, one call each', () => {
    const ways = [
      () => {
        type(from(), '08/11/2026');
        type(to(), '14/11/2026');
        press(to(), 'Enter');
      },
      () => {
        fireEvent.click(day('2026-11-08'));
        fireEvent.click(day('2026-11-14'));
      },
      () => fireEvent.click(option('Last 7 days')),
    ];
    for (const way of ways) {
      const onFilterChange = vi.fn();
      render(<Sheet onFilterChange={onFilterChange} />);
      click(field());
      way();
      expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-08', '2026-11-14']));
      expect(isOpen()).toBe(false);
      cleanup();
    }
  });

  it("takes the app's presets, none with false, and warns for a value that is neither", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Sheet
        filterRow={{ datePresets: [{ label: 'Quarter 4', value: ['2026-10-01', '2026-12-31'] }] }}
      />,
    );
    click(field());
    expect(options().map((item) => item.textContent)).toEqual(['Quarter 4']);
    cleanup();
    render(<Sheet filterRow={{ datePresets: false }} />);
    click(field());
    expect(options()).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
    cleanup();
    render(<Sheet filterRow={{ datePresets: 'x' as never }} />);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <DataGrid> filterRow.datePresets is false or an array of presets; the default presets are used.`,
    );
    click(field());
    expect(options()).toHaveLength(9);
  });

  it('leaves out an entry of datePresets that is not a preset, an undefined among them, with one warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cond: boolean | undefined = undefined;
    const myPreset = { label: 'Quarter 4', value: ['2026-10-01', '2026-12-31'] as CalendarRange };
    render(
      <Sheet
        filterRow={{ datePresets: [cond && myPreset, ...dateRangePresets()] as DateRangePreset[] }}
      />,
    );
    expect(warn).not.toHaveBeenCalled();
    click(field());
    expect(isOpen()).toBe(true);
    expect(options().map((item) => item.textContent)).toEqual(
      dateRangePresets().map((preset) => preset.label),
    );
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <DataGrid> filterRow.datePresets has an entry that is not a preset ({ label, value }); it is left out.`,
    );
    fireEvent.click(option('Last 7 days'));
    expect(field()).toHaveValue('08/11 – 14/11');
  });

  it('warns for a bad preset in the words of the grid', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Sheet
        filterRow={{
          datePresets: [
            { label: 'Q4', value: ['2026-12-31', '2026-10-01'] },
            {
              label: 'Throws',
              value: () => {
                throw new Error('no');
              },
            },
            { label: 'Week', value: ['2026-11-09', '2026-11-15'] },
          ],
        }}
      />,
    );
    click(field());
    expect(options().map((item) => item.textContent)).toEqual(['Week']);
    expect(warn.mock.calls).toEqual([
      [
        `${WARN_PREFIX} <DataGrid> filterRow.datePresets has a preset whose value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.`,
      ],
      [
        `${WARN_PREFIX} <DataGrid> filterRow.datePresets has a preset whose value function threw; it is left out.`,
      ],
    ]);
  });

  it('gives the presets of a datetime column today in the zone the column shows', () => {
    // 00:30 on 15 November in Ho Chi Minh City.
    vi.setSystemTime(new Date('2026-11-14T17:30:00Z'));
    const onFilterChange = vi.fn();
    render(
      <DataGrid
        data={[
          { id: 'L-1', at: '2026-11-14T17:15:00Z' },
          { id: 'L-2', at: '2026-11-14T16:30:00Z' },
        ]}
        rowKey="id"
        columns={[
          { field: 'id', caption: 'Log', rowHeader: true, allowFiltering: false },
          {
            field: 'at',
            caption: 'At',
            dataType: 'datetime',
            format: { timeZone: 'Asia/Ho_Chi_Minh' },
          },
        ]}
        caption="Logs"
        paging={false}
        timeZone="UTC"
        locale="vi-VN"
        filterRow
        defaultFilter={{ columns: { at: { operator: 'between' } } }}
        onFilterChange={onFilterChange}
      />,
    );
    click(field(/^Filter At/));
    fireEvent.click(option('Today'));
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith({
      columns: { at: { operator: 'between', value: ['2026-11-15', '2026-11-15'] } },
    });
    expect(ids()).toEqual(['L-1']);
  });

  it('reads each preset function once per opening', () => {
    const read = vi.fn((): CalendarRange => ['2026-11-01', '2026-11-02']);
    render(<Sheet filterRow={{ datePresets: [{ label: 'X', value: read }] }} />);
    expect(read).not.toHaveBeenCalled();
    click(field());
    expect(read).toHaveBeenCalledExactlyOnceWith('2026-11-14', { weekStartsOn: 1 });
    fireEvent.click(day('2026-11-03'));
    for (const date of nov(4, 13)) fireEvent.mouseEnter(day(date));
    focusOn(day('2026-11-03'));
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft']) {
      fireEvent.keyDown(document.activeElement!, { key });
    }
    expect(read).toHaveBeenCalledTimes(1);
    click(field());
    click(field());
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('keys and focus', () => {
  it('leaves the focus on the input it went to when leaving a typed end applies it, with the popup open', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '13/11/2026');
    userMovesFocus(to());
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-13', null]));
    expect(to()).toHaveFocus();
    expect(isOpen()).toBe(true);
    type(to(), '14/11/2026');
    userMovesFocus(from());
    expect(lastFilter(onFilterChange)).toEqual(range(['2026-11-13', '2026-11-14']));
    expect(from()).toHaveFocus();
    expect(isOpen()).toBe(true);
    press(from(), 'Enter');
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    expect(ids()).toEqual(['N-14', 'N-13']);
  });

  it('leaves the focus on To in a virtual grid too, whose window is drawn again for the rows applied', () => {
    const onFilterChange = vi.fn();
    render(<Sheet scrolling="virtual" height={400} onFilterChange={onFilterChange} />);
    click(field());
    type(from(), '13/11/2026');
    userMovesFocus(to());
    expect(field()).toHaveValue('13/11 –');
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith(range(['2026-11-13', null]));
    expect(to()).toHaveFocus();
    expect(isOpen()).toBe(true);
  });

  it('leaves the focus on the cell a DatePicker of a virtual grid is left for when it applies', () => {
    render(
      <Sheet
        scrolling="virtual"
        height={400}
        defaultFilter={{ columns: { day: { operator: '>=' } } }}
      />,
    );
    const picker = screen.getByRole('textbox', { name: 'Filter Ngày' });
    focusOn(picker);
    type(picker, '13/11/2026');
    const cell = grid().querySelector<HTMLElement>(':scope > tbody > tr.flg-data-grid-row')!
      .children[1] as HTMLElement;
    userMovesFocus(cell);
    expect(ids()).toEqual(['N-14', 'N-13']);
    expect(cell).toHaveFocus();
  });

  it('drops a pressed start on Esc from every part of the popup, and closes on the next Esc with the focus on the field', () => {
    render(<Sheet defaultFilter={range(['2026-11-20', '2026-11-25'])} />);
    const parts: [string, () => HTMLElement][] = [
      ['the presets', list],
      ['From', from],
      ['To', to],
      ['the previous month button', () => monthButton('Previous month')],
      ['the day with the tab stop', tabStop],
      ['the next month button', () => monthButton('Next month')],
    ];
    for (const [name, part] of parts) {
      click(field());
      const target = part();
      focusOn(target);
      // A press that leaves the focus where it was, as Safari's does.
      fireEvent.click(day('2026-11-03'));
      expect(from(), name).toHaveValue('03/11/2026');
      expect(to(), name).toHaveValue('');
      // Taken: the browser does not close the popup on it.
      expect(press(target, 'Escape'), name).toBe(true);
      expect(isOpen(), name).toBe(true);
      expect(from(), name).toHaveValue('20/11/2026');
      expect(to(), name).toHaveValue('25/11/2026');
      // The next Esc is the browser's, which closes the popup.
      expect(press(target, 'Escape'), name).toBe(false);
      browserCloses();
      expect(isOpen(), name).toBe(false);
      expect(field(), name).toHaveFocus();
    }
  });

  it('closes on Tab past the last stop and on Shift+Tab before the first, the focus on the field', () => {
    const onFilterChange = vi.fn();
    render(<Sheet onFilterChange={onFilterChange} />);
    click(field());
    // Tab between the parts of the popup is the browser's.
    expect(press(from(), 'Tab')).toBe(false);
    const next = monthButton('Next month');
    focusOn(next);
    expect(press(next, 'Tab', { shiftKey: true })).toBe(false);
    expect(press(next, 'Tab')).toBe(true);
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    click(field());
    focusOn(list());
    expect(press(list(), 'Tab', { shiftKey: true })).toBe(true);
    expect(isOpen()).toBe(false);
    expect(field()).toHaveFocus();
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it('keeps the focus in From when a resize changes the layout, and sends it to From when the part that had it goes', () => {
    const resize = stubWidth(1280);
    render(<Sheet />);
    click(field());
    expect(from()).toHaveFocus();
    resize(700);
    expect(popup()).toHaveAttribute('data-layout', 'medium');
    expect(from()).toHaveFocus();
    resize(390);
    expect(popup()).toHaveAttribute('data-layout', 'phone');
    expect(from()).toHaveFocus();
    resize(1280);
    expect(popup()).toHaveAttribute('data-layout', 'wide');
    // The column of presets becomes a row of chips: the focus goes to From.
    focusOn(list());
    resize(700);
    expect(popup()).toHaveAttribute('data-layout', 'medium');
    expect(from()).toHaveFocus();
  });

  it('sends the focus to the operator button when the operator leaves between from outside while the popup has it', () => {
    const { rerender } = render(<Sheet filter={BETWEEN} onFilterChange={() => {}} />);
    click(field());
    expect(from()).toHaveFocus();
    rerender(<Sheet filter={{ columns: { day: { operator: '=' } } }} onFilterChange={() => {}} />);
    const cell = screen.getByRole('textbox', { name: 'Filter Ngày' }).closest('td')!;
    expect(document.activeElement).toBe(cell.querySelector('.flg-data-grid-operator'));
  });

  it("shows the parent's condition when a controlled filter refuses a range", async () => {
    render(<Sheet filter={range(['2026-11-12', '2026-11-13'])} onFilterChange={() => {}} />);
    click(field());
    type(from(), '01/11/2026');
    type(to(), '14/11/2026');
    press(to(), 'Enter');
    await aTaskLater();
    expect(field()).toHaveValue('12/11 – 13/11');
    click(field());
    expect(from()).toHaveValue('12/11/2026');
    expect(to()).toHaveValue('13/11/2026');
    expect(popup().querySelector('[data-preview]')).toBeNull();
    fireEvent.click(option('This month'));
    await aTaskLater();
    expect(field()).toHaveValue('12/11 – 13/11');
    click(field());
    expect(from()).toHaveValue('12/11/2026');
    expect(to()).toHaveValue('13/11/2026');
    expect(popup().querySelector('[data-preview]')).toBeNull();
  });
});

it('formats nothing in the field when the grid draws again with the same filter', () => {
  const filter = range(['2026-11-01', '2026-11-14']);
  const onFilterChange = vi.fn();
  const { rerender } = render(<Sheet filter={filter} onFilterChange={onFilterChange} />);
  // `format` is a getter that hands out the bound function: every date formatted reads it.
  const formats = vi.spyOn(
    Intl.DateTimeFormat.prototype as unknown as { format: unknown },
    'format',
    'get',
  );
  const parts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
  rerender(<Sheet filter={filter} onFilterChange={onFilterChange} />);
  expect(formats.mock.calls.length + parts.mock.calls.length).toBe(0);
  expect(field()).toHaveValue('01/11 – 14/11');
});
