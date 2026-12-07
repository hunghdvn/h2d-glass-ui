import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { DataGrid } from './DataGrid';
import type { DataGridColumn, DataGridEmptyReason, DataGridFilter, DataGridProps } from './index';

// What an empty grid draws when the app gives `empty` (spec phase 8 §6.3, "DataGrid: prop
// empty"): the app's content in place of the words, for one reason or both, and the empty cell is
// then a place of the keyboard, as a cell that holds controls is. A reason that `empty` gives
// nothing for keeps the grid's own cell, its words and its keys, as before.

beforeEach(() => {
  resetDevWarnings();
  HTMLElement.prototype.checkVisibility = () => true;
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  vi.restoreAllMocks();
});

interface Order {
  id: string;
  customer: string;
  qty: number;
}

const ORDERS: Order[] = Array.from({ length: 12 }, (_, index) => ({
  id: `DH-${1000 + index}`,
  customer: `Customer ${index + 1}`,
  qty: index + 1,
}));

const COLUMNS: DataGridColumn<Order>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 104 },
  { field: 'customer', caption: 'Customer', width: 200 },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 80 },
];

/** Keeps no row. */
const NONE: DataGridFilter = { search: 'nobody at all' };

function Orders(props: Partial<DataGridProps<Order>>) {
  return (
    <DataGrid
      data={ORDERS}
      rowKey="id"
      columns={COLUMNS}
      caption="Orders"
      paging={false}
      {...props}
    />
  );
}

const grid = () => screen.getByRole('grid') as HTMLTableElement;
const stops = () => Array.from(grid().querySelectorAll<HTMLElement>('[tabindex="0"]'));
const clearButton = () => screen.getByRole('button', { name: 'Clear filter' });
const head = (caption: string) =>
  Array.from(grid().querySelectorAll<HTMLElement>('thead th')).find((th) =>
    th.textContent?.startsWith(caption),
  )!;
const press = (element: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean => {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true, ...init });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
const cell = () => grid().querySelector<HTMLElement>('.flg-data-grid-empty-cell')!;

describe('the content of empty', () => {
  it('does not ask a function of empty again for a render that changes nothing it reads', () => {
    const empty = vi.fn(() => <p>Nothing</p>);
    const { rerender } = render(<Orders data={[]} empty={empty} />);
    const asked = empty.mock.calls.length;
    expect(asked).toBeGreaterThan(0);
    rerender(<Orders data={[]} empty={empty} />);
    expect(empty).toHaveBeenCalledTimes(asked);
  });

  it('draws a node of empty in place of the words of both reasons, in a box marked data-custom', () => {
    const { unmount } = render(<Orders data={[]} empty={<p>Nothing yet</p>} />);
    expect(cell().innerHTML).toBe(
      '<div class="flg-data-grid-empty-content" data-custom=""><p>Nothing yet</p></div>',
    );
    expect(cell()).not.toHaveAttribute('data-home');
    expect(stops()).toEqual([cell()]);
    // An uncontrolled grid reads `defaultFilter` once: the other reason is a grid of its own.
    unmount();
    render(<Orders defaultFilter={NONE} empty={<p>Nothing yet</p>} />);
    expect(cell().textContent).toBe('Nothing yet');
    expect(screen.queryByRole('button', { name: 'Clear filter' })).toBeNull();
  });

  it('calls a function of empty with the reason and clear, and draws what it returns', () => {
    const onFilterChange = vi.fn();
    const empty = vi.fn((reason: DataGridEmptyReason, clear: () => void) => (
      <button type="button" onClick={clear}>
        {reason}
      </button>
    ));
    const { unmount } = render(<Orders data={[]} empty={empty} />);
    expect(cell()).toHaveTextContent('noData');
    unmount();
    render(<Orders defaultFilter={NONE} empty={empty} onFilterChange={onFilterChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'noMatches' }));
    expect(onFilterChange).toHaveBeenCalledExactlyOnceWith({});
    expect(grid().querySelectorAll('tbody > tr.flg-data-grid-row')).toHaveLength(12);
  });

  // RF1. Each case in a tuple of its own: `it.each` spreads a case that is an array, which would
  // make `[]` no argument at all.
  it.each<[ReactNode]>([[null], [undefined], [false], [''], [[]]])(
    'keeps the default cell of a reason the function gives %s for',
    (nothing) => {
      render(
        <Orders
          defaultFilter={NONE}
          empty={(reason) => (reason === 'noData' ? <p>Empty</p> : nothing)}
        />,
      );
      expect(clearButton().closest('td')).toHaveAttribute('data-home', 'control');
      expect(stops()).toEqual([clearButton()]);
    },
  );

  // RF1
  it('keeps the words of noData, which are no place, when the function gives false for it', () => {
    render(<Orders data={[]} empty={(reason) => reason === 'noMatches' && <p>Nothing found</p>} />);
    expect(cell().innerHTML).toBe('<div class="flg-data-grid-empty-content">No data</div>');
    expect(cell()).not.toHaveAttribute('tabindex');
    expect(stops()).toEqual([head('Order')]);
  });

  // RF1
  it('keeps the default words with empty={false}', () => {
    render(<Orders data={[]} empty={false} />);
    expect(cell().innerHTML).toBe('<div class="flg-data-grid-empty-content">No data</div>');
    expect(cell()).not.toHaveAttribute('tabindex');
  });

  it('warns once and draws the default cell when the function throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const empty = () => {
      throw new Error('x');
    };
    const { rerender } = render(<Orders data={[]} empty={empty} />);
    rerender(<Orders data={[]} empty={empty} caption="Orders again" />);
    expect(cell().textContent).toBe('No data');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <DataGrid> empty threw; the default empty cell is shown.`,
    );
  });

  it('does not call empty while the grid loads', () => {
    const empty = vi.fn(() => <p>x</p>);
    render(<Orders data={[]} loading empty={empty} />);
    expect(empty).not.toHaveBeenCalled();
  });

  it('renders the content of empty on a server', () => {
    const html = renderToString(<Orders data={[]} empty={<p>Nothing yet</p>} />);
    expect(html).toContain('data-custom=""');
    expect(html).toContain('Nothing yet');
  });
});

const CONTROLS = (
  <div>
    <button type="button">Add</button>
    <button type="button">Import</button>
  </div>
);

describe.each<[DataGridEmptyReason, Partial<DataGridProps<Order>>]>([
  ['noData', { data: [] }],
  ['noMatches', { defaultFilter: NONE }],
])('the keyboard in the cell that holds the content of empty (%s)', (_, props) => {
  const add = () => screen.getByRole('button', { name: 'Add' });
  const importButton = () => screen.getByRole('button', { name: 'Import' });

  it('takes the buttons of the content out of the Tab order: the cell is the one stop', () => {
    render(<Orders {...props} empty={CONTROLS} />);
    expect(stops()).toEqual([cell()]);
    expect(add()).toHaveAttribute('tabindex', '-1');
    expect(importButton()).toHaveAttribute('tabindex', '-1');
  });

  it('is reached by ↓ from a title and left by ↑', () => {
    render(<Orders {...props} empty={CONTROLS} />);
    const title = head('Customer');
    act(() => title.focus());
    expect(press(title, 'ArrowDown')).toBe(true);
    expect(document.activeElement).toBe(cell());
    expect(press(cell(), 'ArrowUp')).toBe(true);
    expect(document.activeElement).toBe(title);
  });

  it('goes into its first control with Enter or F2, cycles with Tab, and comes back with Esc or F2', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Orders {...props} empty={CONTROLS} />
        <button type="button">After</button>
      </>,
    );
    act(() => cell().focus());
    await user.keyboard('{Enter}');
    expect(add()).toHaveFocus();
    await user.tab();
    expect(importButton()).toHaveFocus();
    await user.tab();
    expect(add()).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(cell()).toHaveFocus();
    await user.keyboard('{F2}');
    expect(add()).toHaveFocus();
    await user.keyboard('{F2}');
    expect(cell()).toHaveFocus();
    expect(stops()).toEqual([cell()]);
  });

  it('moves nowhere by ← → Home End and ↓, and cancels them', () => {
    render(<Orders {...props} empty={CONTROLS} />);
    act(() => cell().focus());
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Home', 'End', 'PageDown']) {
      expect(press(cell(), key), key).toBe(true);
      expect(document.activeElement, key).toBe(cell());
    }
    expect(stops()).toEqual([cell()]);
  });

  it('cancels Space on the cell holding the content, or the page scrolls', () => {
    render(<Orders {...props} empty={CONTROLS} />);
    act(() => cell().focus());
    expect(press(cell(), ' ')).toBe(true);
    expect(document.activeElement).toBe(cell());
    expect(stops()).toEqual([cell()]);
  });

  it('makes the cell the place when a button in it is pressed, and the button keeps the focus', () => {
    render(<Orders {...props} empty={CONTROLS} />);
    act(() => head('Qty').focus());
    expect(stops()).toEqual([head('Qty')]);
    act(() => {
      fireEvent.mouseDown(importButton());
      importButton().focus();
    });
    expect(document.activeElement).toBe(importButton());
    expect(cell()).toHaveAttribute('tabindex', '0');
  });
});

describe('the empty cell when the content of empty goes away while it has the focus', () => {
  it('gives the focus to the title of its column, not to a cell that is no place any more', () => {
    const { rerender } = render(<Orders data={[]} empty={CONTROLS} />);
    act(() => head('Customer').focus());
    press(head('Customer'), 'ArrowDown');
    expect(document.activeElement).toBe(cell());
    rerender(<Orders data={[]} />);
    expect(grid().querySelector('.flg-data-grid-empty-content')).not.toHaveAttribute('data-custom');
    expect(document.activeElement).toBe(head('Customer'));
    expect(stops()).toEqual([head('Customer')]);
  });

  it('keeps the focus in the grid when a control of the content clears the filter', () => {
    render(
      <Orders
        defaultFilter={NONE}
        empty={(reason, clear) =>
          reason === 'noMatches' && <button onClick={clear}>Show all</button>
        }
      />,
    );
    act(() => head('Customer').focus());
    press(head('Customer'), 'ArrowDown');
    press(cell(), 'Enter');
    const showAll = screen.getByRole('button', { name: 'Show all' });
    expect(showAll).toHaveFocus();
    act(() => showAll.click());
    expect(grid().querySelectorAll('tbody > tr.flg-data-grid-row')).toHaveLength(12);
    expect(grid().contains(document.activeElement)).toBe(true);
    expect(stops()).toEqual([document.activeElement]);
  });
});
