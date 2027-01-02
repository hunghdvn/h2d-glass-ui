import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useLayoutEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations } from '../../../tests/fake-animations';
import { resetDevWarnings } from '../../internal/warn';
import { DataGrid } from './DataGrid';
import { groupKey } from './engine/group';
import type { DataGridColumn, DataGridProps } from './index';

// Which changes of the rows slide them, and which do not (spec phase 10 §3.6). How far a row slides
// is in `list-motion.test.tsx`, and what is seen of it in `MotionGrid.stories.tsx`. How the content
// of a detail comes in is in `DataGrid.detail.test.tsx`.

const ROW_HEIGHT = 40;
const DETAIL_HEIGHT = 100;
const FORM_HEIGHT = 200;
const HEIGHTS = {
  'flg-data-grid-detail-row': DETAIL_HEIGHT,
  'flg-data-grid-form-row': FORM_HEIGHT,
};

let web: ReturnType<typeof fakeAnimations>;
beforeEach(() => {
  resetDevWarnings();
  web = fakeAnimations();
  HTMLElement.prototype.checkVisibility = () => true;
  // jsdom lays nothing out: the rows of a body lie under one another here, and the totals under
  // them.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('.flg-data-grid-frame')) return new DOMRect(0, 0, 500, 600);
    const table = this.closest('table');
    let top = 0;
    for (const row of table ? [...table.tBodies[0]!.rows, ...(table.tFoot?.rows ?? [])] : []) {
      const height =
        Object.entries(HEIGHTS).find(([name]) => row.classList.contains(name))?.[1] ?? ROW_HEIGHT;
      if (row === this) return new DOMRect(0, top, 500, height);
      top += height;
    }
    return this === table ? new DOMRect(0, 0, 500, top) : new DOMRect();
  });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  vi.restoreAllMocks();
  web.remove();
});

interface Order {
  id: string;
  status: string;
  qty: number;
}

const order = (at: number, status = 'New'): Order => ({ id: `O-${at}`, status, qty: at });
const orders = (...ats: number[]) => ats.map((at) => order(at));
/** `1` to `count`. */
const upTo = (count: number) => orders(...Array.from({ length: count }, (_, at) => at + 1));

const COLUMNS: DataGridColumn<Order>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 120, allowEditing: false },
  { field: 'status', caption: 'Status', width: 120 },
  { field: 'qty', caption: 'Qty', dataType: 'number', width: 80 },
];

const THEME = {
  '--flg-duration-normal': '300ms',
  '--flg-duration-exit': '180ms',
  '--flg-stagger': '26ms',
  '--flg-ease-spring': 'linear(0, 1.1, 1)',
  '--flg-ease-spring-fade': 'linear(0, 1, 1)',
} as CSSProperties;

type OrdersProps = Partial<DataGridProps<Order>>;

const gridOf = (props: OrdersProps, theme = THEME) => (
  <StrictMode>
    <div style={theme}>
      <DataGrid
        data={upTo(4)}
        rowKey="id"
        columns={COLUMNS}
        caption="Orders"
        paging={false}
        {...props}
      />
    </div>
  </StrictMode>
);

/** Once the rows have begun to slide, which is after the commit and before the page is drawn. */
const begun = () => act(async () => Promise.resolve());

function show(props: OrdersProps = {}, theme = THEME) {
  const { rerender } = render(gridOf(props, theme));
  return async (next: OrdersProps) => {
    web.animate.mockClear();
    rerender(gridOf({ ...props, ...next }, theme));
    await begun();
  };
}

const body = () => document.querySelector('tbody')!;
const nameOf = (row: Element) =>
  row.querySelector('[scope="row"], .flg-data-grid-group-value, .flg-data-grid-form-title')
    ?.textContent ?? row.textContent;
const ids = () => [...body().children].map(nameOf);

/** What was put in motion, without what is in a row: which row, how, and when. */
const ran = () =>
  web.animate.mock.calls
    .map(([frames, options], at) => ({
      row: web.animate.mock.contexts[at] as unknown as HTMLElement,
      frames,
      options,
    }))
    .filter(({ row }) => row.localName === 'tr');
/** The rows that slide, which were there before, and from how far. */
const slid = () =>
  Object.fromEntries(
    ran()
      .filter(({ frames }) => !frames[0]!.clipPath && frames[0]!.opacity === undefined)
      .map(({ row, frames }) => [nameOf(row), frames[0]!.translate]),
  );
/** The rows that are uncovered, and from what. */
const opened = () =>
  Object.fromEntries(
    ran()
      .filter(({ frames }) => frames[0]!.clipPath)
      .map(({ row, frames }) => [nameOf(row), frames[0]!.clipPath]),
  );
/** The same rows, and how far from their places they are at first. */
const openedFrom = () =>
  Object.fromEntries(
    ran()
      .filter(({ frames }) => frames[0]!.clipPath)
      .map(({ row, frames }) => [nameOf(row), frames[0]!.translate]),
  );
/** The rows that fade in. */
const faded = () =>
  ran()
    .filter(({ frames }) => frames[0]!.opacity === 0)
    .map(({ row }) => nameOf(row));

const SHUT = 'inset(-24px -24px 100%)';

describe('the rows of a DataGrid slide', () => {
  afterEach(() => {
    // A row that goes is gone at once: a picture of it beside the table would have no columns.
    expect(document.querySelector('[data-flg-leaving]')).toBeNull();
  });

  it('up over the gap that one leaves, which is gone at once', async () => {
    const change = show();
    await change({ data: orders(1, 3, 4) });
    expect(ids()).toEqual(['O-1', 'O-3', 'O-4']);
    expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px' });
    expect(ran()).toHaveLength(2);
  });

  it('down for a new one, which is uncovered and fades in', async () => {
    const change = show({ data: orders(1, 3, 4) });
    await change({ data: upTo(4) });
    expect(slid()).toEqual({ 'O-3': '0px -40px', 'O-4': '0px -40px' });
    expect(opened()).toEqual({ 'O-2': SHUT });
    expect(faded()).toEqual(['O-2']);
  });

  it('when one changes places, as the app answers a move', async () => {
    const change = show();
    await change({ data: orders(2, 3, 1, 4) });
    expect(slid()).toEqual({ 'O-2': '0px 40px', 'O-3': '0px 40px', 'O-1': '0px -80px' });
    expect(ran()).toHaveLength(3);
  });

  it('when a group of a few is closed and opened, whose own row stays', async () => {
    const data = [order(1, 'New'), order(2, 'New'), order(3, 'Sent')];
    const grouping = [{ field: 'status', direction: 'asc' as const }];
    const change = show({ data, grouping });
    expect(ids()).toEqual(['New', 'O-1', 'O-2', 'Sent', 'O-3']);
    const closed = groupKey([{ field: 'status', value: 'New' }]);
    await change({ expandedGroups: { allExpanded: true, except: [closed] } });
    expect(ids()).toEqual(['New', 'Sent', 'O-3']);
    expect(slid()).toEqual({ Sent: '0px 80px', 'O-3': '0px 80px' });
    await change({ expandedGroups: { allExpanded: true, except: [] } });
    expect(slid()).toEqual({ Sent: '0px -80px', 'O-3': '0px -80px' });
    expect(Object.keys(opened())).toEqual(['O-1', 'O-2']);
  });

  it('down for a detail, which is uncovered and does not fade, as what is in it does', async () => {
    const change = show({ renderDetail: (row) => `Lines of ${row.id}`, expandedRows: [] });
    await change({ expandedRows: ['O-2'] });
    expect(slid()).toEqual({ 'O-3': '0px -100px', 'O-4': '0px -100px' });
    expect(opened()).toEqual({ 'Lines of O-2': SHUT });
    expect(faded()).toEqual([]);
    await change({ expandedRows: [] });
    expect(slid()).toEqual({ 'O-3': '0px 100px', 'O-4': '0px 100px' });
    expect(ran()).toHaveLength(2);
  });

  const press = async (name: string) => {
    web.animate.mockClear();
    act(() => screen.getByRole('button', { name }).click());
    await begun();
  };

  it('down for the form of a row, which has the place of the row at once and opens from there', async () => {
    show({ editing: { mode: 'form' }, onSaving: () => {} });
    await press('Edit O-2');
    expect(slid()).toEqual({ 'O-3': '0px -160px', 'O-4': '0px -160px' });
    // 40px of its 200px are where the row was.
    expect(opened()).toEqual({ 'Edit O-2': 'inset(-24px -24px 80%)' });
    expect(faded()).toEqual([]);
    await press('Cancel');
    expect(ids()).toEqual(['O-1', 'O-2', 'O-3', 'O-4']);
    expect(slid()).toEqual({ 'O-3': '0px 160px', 'O-4': '0px 160px' });
    expect(ran()).toHaveLength(2);
  });

  it('for the form of the last row, and of one with its detail open', async () => {
    const renderDetail = (row: Order) => `Lines of ${row.id}`;
    show({ editing: { mode: 'form' }, renderDetail, defaultExpandedRows: ['O-4'] });
    await press('Edit O-4');
    expect(ids()).toEqual(['O-1', 'O-2', 'O-3', 'Edit O-4']);
    // The row and its detail were 140px together.
    expect(opened()).toEqual({ 'Edit O-4': 'inset(-24px -24px 30%)' });
    expect(ran()).toHaveLength(1);
    await press('Cancel');
    expect(ids()).toEqual(['O-1', 'O-2', 'O-3', 'O-4', 'Lines of O-4']);
    expect(ran()).toEqual([]);
  });

  it('with the totals under them, which the last one is never drawn over', async () => {
    const change = show({ summary: { total: [{ column: 'qty', type: 'sum' }] } });
    const totals = document.querySelector('tfoot > tr')!;
    const ofTotals = () => ran().find(({ row }) => row === totals)?.frames;
    await change({ data: orders(1, 3, 4) });
    expect(ofTotals()).toEqual([{ translate: '0px 40px' }, { translate: '0 0' }]);
    await change({ data: orders(1, 3, 4, 5) });
    expect(ofTotals()).toEqual([{ translate: '0px -40px' }, { translate: '0 0' }]);
    expect(opened()).toEqual({ 'O-5': SHUT });
    await change({ data: orders(4, 3, 1, 5) });
    expect(ran()).toEqual([]);
  });

  describe('as the data changes, in a grid', () => {
    const circular: { self?: unknown } = {};
    circular.self = circular;
    const broken = {
      toJSON: () => {
        throw new Error('no JSON');
      },
      toString: () => {
        throw new Error('no text');
      },
    };

    /** As an app writes them in its JSX: another object in every render. */
    const inline = (value: unknown): OrdersProps => ({
      sort: [{ field: 'qty', direction: 'asc' }],
      filter: { search: 'O', columns: { status: { operator: '=', value } } },
      grouping: [],
    });

    it.each<[string, () => unknown]>([
      ['a day', () => new Date(2027, 0, 1)],
      ['a range of days', () => [new Date(2027, 0, 1), null]],
      ['a bigint', () => 12n],
      ['an object that holds itself', () => circular],
      ['an object that cannot be written', () => broken],
    ])('that is sorted and filtered, by %s', async (_what, value) => {
      const server = { remote: true, totalCount: 4 };
      const change = show({ ...server, ...inline(value()) });
      await change({ ...inline(value()), data: orders(1, 3, 4) });
      expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px' });
      // By another one, they are another view.
      await change({ ...inline('x'), data: orders(1, 4) });
      expect(ran()).toEqual([]);
    });

    it('whose sort or filter was changed before and moved nothing', async () => {
      const change = show();
      await change({ sort: [{ field: 'qty', direction: 'asc' }], filter: { search: 'O' } });
      expect(ran()).toEqual([]);
      await change({ ...inline(null), filter: { search: 'O' }, data: orders(1, 3, 4) });
      expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px' });
    });

    it('that is sorted by what was edited', async () => {
      Element.prototype.scrollIntoView = () => {};
      function Edited() {
        const [data, setData] = useState(upTo(4));
        const onSaving: OrdersProps['onSaving'] = ([saved]) => {
          if (saved?.type !== 'update') return;
          setData((all) =>
            all.map((row) => (row.id === saved.key ? { ...row, ...saved.data } : row)),
          );
        };
        return gridOf({
          data,
          sort: [{ field: 'qty', direction: 'asc' }],
          editing: { mode: 'cell' },
          onSaving,
        });
      }
      try {
        render(<Edited />);
        act(() => body().querySelector<HTMLElement>('tr:nth-child(2) > td:nth-child(3)')!.focus());
        fireEvent.keyDown(document.activeElement!, { key: 'F2' });
        fireEvent.change(document.activeElement!, { target: { value: '9' } });
        web.animate.mockClear();
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        await begun();
        expect(ids()).toEqual(['O-1', 'O-3', 'O-4', 'O-2']);
        expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px', 'O-2': '0px -80px' });
      } finally {
        Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
      }
    });
  });

  describe('that is dropped', () => {
    beforeEach(() => {
      // The size of the frame that the pointer is over.
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    });

    const send = (to: Element | Document, type: 'Down' | 'Move' | 'Up', y: number) =>
      fireEvent[`pointer${type}`](to, {
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
        button: 0,
        buttons: type === 'Up' ? 0 : 1,
        clientX: 10,
        clientY: y,
      });

    /** A grid whose app answers a move at once, or when it is told to. */
    async function drop(name: string, y: number, answersLater = false) {
      let answer = () => {};
      function Moving() {
        const [data, setData] = useState(upTo(5));
        const onRowReorder: OrdersProps['onRowReorder'] = (from, to, position) => {
          answer = () =>
            setData((all) => {
              const others = all.filter(({ id }) => id !== from);
              const at = others.findIndex(({ id }) => id === to) + (position === 'after' ? 1 : 0);
              return [
                ...others.slice(0, at),
                all.find(({ id }) => id === from)!,
                ...others.slice(at),
              ];
            });
          if (!answersLater) answer();
        };
        return gridOf({ data, rowReorder: true, onRowReorder });
      }
      render(<Moving />);
      send(screen.getByRole('button', { name: `Reorder ${name}` }), 'Down', 20);
      send(document, 'Move', y);
      send(document, 'Up', y);
      if (answersLater) act(answer);
      await begun();
    }

    it('opens under the row that it was dropped under, and not from where it was', async () => {
      await drop('O-2', 155);
      expect(ids()).toEqual(['O-1', 'O-3', 'O-4', 'O-2', 'O-5']);
      expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px' });
      expect(opened()).toEqual({ 'O-2': SHUT });
      // Where O-5 begins, which is 40px under its place.
      const { frames } = ran().find(({ row }) => nameOf(row) === 'O-2')!;
      expect(frames[0]!.translate).toBe('0px 40px');
      // It was seen all along.
      expect(faded()).toEqual([]);
    });

    it('opens over the first one, and at the end', async () => {
      await drop('O-4', 5);
      expect(ids()).toEqual(['O-4', 'O-1', 'O-2', 'O-3', 'O-5']);
      expect(ran().find(({ row }) => nameOf(row) === 'O-4')!.frames[0]).toEqual({
        clipPath: SHUT,
        translate: '0px 0px',
      });
      web.animate.mockClear();
      const handle = screen.getByRole('button', { name: 'Reorder O-1' });
      send(handle, 'Down', 60);
      send(document, 'Move', 195);
      send(document, 'Up', 195);
      await begun();
      expect(ids()).toEqual(['O-4', 'O-2', 'O-3', 'O-5', 'O-1']);
      expect(ran().find(({ row }) => nameOf(row) === 'O-1')!.frames[0]).toEqual({
        clipPath: SHUT,
        translate: '0px 40px',
      });
    });

    it('slides from where it is by then when the app answers later', async () => {
      await drop('O-2', 155, true);
      expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px', 'O-2': '0px -80px' });
      expect(opened()).toEqual({});
    });

    describe('only until one is in the hand, whose line is', () => {
      /** Where the line was asked to be, each time, and how many rows still slid then. */
      const lines: string[] = [];
      const moving = () =>
        web.animations.filter(
          ({ cancel }, at) =>
            cancel.mock.calls.length === 0 &&
            (web.animate.mock.contexts[at] as unknown as Element).localName === 'tr',
        ).length;
      beforeEach(() => {
        lines.length = 0;
        // As a browser does, it says where a row is drawn: 15px off for as long as it slides.
        const atRest = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation()!;
        vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (
          this: Element,
        ) {
          const box = atRest.call(this);
          const isSliding = this.localName === 'tr' && moving() > 0;
          return isSliding ? new DOMRect(box.x, box.y + 15, box.width, box.height) : box;
        });
      });
      const line = () =>
        document.querySelector<HTMLElement>('.flg-data-grid-drop-line')?.style.top ?? 'none';

      it('between rows that are in their places, right after another drop', async () => {
        await drop('O-2', 155);
        expect(moving()).toBe(3);
        send(screen.getByRole('button', { name: 'Reorder O-1' }), 'Down', 20);
        await act(async () => send(document, 'Move', 75));
        expect(moving()).toBe(0);
        // Under O-3, the second one by now.
        const settled = line();
        expect(settled).not.toBe('none');
        await act(async () => send(document, 'Move', 76));
        expect(line()).toBe(settled);
        send(document, 'Up', 76);
        await begun();
        expect(ids()).toEqual(['O-3', 'O-1', 'O-4', 'O-2', 'O-5']);
      });

      it('moved with them when they change under a pointer that rests', async () => {
        const change = show({ data: upTo(5), rowReorder: true, onRowReorder: () => {} });
        send(screen.getByRole('button', { name: 'Reorder O-5' }), 'Down', 180);
        await act(async () => send(document, 'Move', 45));
        // Over O-2.
        const before = line();
        expect(before).not.toBe('none');
        await change({ data: orders(1, 3, 4, 5) });
        expect(ran().length).toBeGreaterThan(0);
        expect(moving()).toBe(0);
        // Over O-3, which has the place of O-2.
        expect(line()).toBe(before);
        // The one over the pointer goes under it: there is nothing to move there.
        await change({ data: orders(1, 5, 3, 4) });
        expect(moving()).toBe(0);
        expect(line()).toBe('none');
        send(document, 'Up', 45);
      });
    });
  });

  it('only until the grid scrolls to one of them, which it finds in its place', async () => {
    const scrolledTo: string[] = [];
    const cancelled = () => web.animations.filter(({ cancel }) => cancel.mock.calls.length > 0);
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolledTo.push(`${this.textContent}, ${cancelled().length} at rest`);
    };
    try {
      const change = show();
      act(() => body().querySelector<HTMLElement>('tr:nth-child(3) th')!.focus());
      await change({ data: orders(1, 3, 4) });
      expect(ran()).toHaveLength(2);
      expect(cancelled()).toHaveLength(0);
      scrolledTo.length = 0;
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
      expect(scrolledTo).toEqual(['O-4, 2 at rest']);
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });

  it('only until a grid in a detail scrolls to one of its own, as do those around it', async () => {
    const atRest: number[] = [];
    Element.prototype.scrollIntoView = () => {
      atRest.push(web.animations.filter(({ cancel }) => cancel.mock.calls.length > 0).length);
    };
    try {
      const change = show({
        data: orders(1, 2),
        expandedRows: ['O-1'],
        renderDetail: () => gridOf({ data: orders(7, 8), caption: 'Lines' }),
      });
      act(() => screen.getByRole('rowheader', { name: 'O-7' }).focus());
      await change({ data: orders(3, 1, 2) });
      expect(slid()).toMatchObject({ 'O-1': '0px -40px', 'O-2': '0px -40px' });
      atRest.length = 0;
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
      expect(document.activeElement).toHaveTextContent('O-8');
      // All but what only fades, and is in its place.
      expect(faded()).toEqual(['O-3']);
      expect(atRest).toEqual([web.animations.length - 1]);
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });

  it('down for two in the place of one: the first is there at once', async () => {
    const change = show({ data: orders(1, 2, 3) });
    await change({ data: orders(1, 7, 8, 3) });
    expect(slid()).toEqual({ 'O-3': '0px -40px' });
    expect(opened()).toEqual({ 'O-8': 'inset(-24px -24px 100%)' });
    expect(faded()).toEqual([]);
  });

  it('down for three in the place of one: none begins lower than that one ended', async () => {
    const change = show({ data: orders(1, 2, 3) });
    await change({ data: orders(1, 7, 8, 9, 3) });
    expect(slid()).toEqual({ 'O-3': '0px -80px' });
    expect(opened()).toEqual({ 'O-8': SHUT, 'O-9': SHUT });
    expect(openedFrom()).toEqual({ 'O-8': '0px 0px', 'O-9': '0px -40px' });
    expect(faded()).toEqual([]);
  });

  it('down for a new last one, which opens where it is, also as another is replaced', async () => {
    const change = show({ data: orders(1, 2, 3) });
    await change({ data: orders(1, 7, 3, 8) });
    expect(slid()).toEqual({});
    expect(opened()).toEqual({ 'O-8': SHUT });
    expect(openedFrom()).toEqual({ 'O-8': '0px 0px' });
    expect(faded()).toEqual(['O-8']);
  });
});

describe('the rows of a DataGrid do not move', () => {
  afterEach(() => {
    const moved = ran();
    const leaving = document.querySelector('[data-flg-leaving]');
    // An error here would leave the grid to the next test.
    cleanup();
    expect(moved).toEqual([]);
    expect(leaving).toBeNull();
  });

  it('as they first show, or when the app gives the same ones again', async () => {
    const change = show();
    await begun();
    expect(ran()).toEqual([]);
    await change({ data: upTo(4) });
    await change({ data: upTo(4).map((row) => ({ ...row, qty: row.qty * 2 })) });
  });

  it('when they are sorted, which changes the places of more than one', async () => {
    const change = show();
    await change({ sort: [{ field: 'qty', direction: 'desc' }] });
    expect(ids()).toEqual(['O-4', 'O-3', 'O-2', 'O-1']);
  });

  describe('when another view of the data is asked for, in a grid', () => {
    /** On the first page of 5, a few of them stay, and in the same order. */
    const MIXED = upTo(12).map((row) => ({ ...row, qty: [6, 1, 9, 3, 8][row.qty % 5]! }));
    const FIRST = ['O-1', 'O-2', 'O-3', 'O-4', 'O-5'];
    const paged = { data: MIXED, paging: {}, page: { index: 0, size: 5 } };
    const by = (field: string, direction: 'asc' | 'desc' = 'asc') => [{ field, direction }];
    const LAYOUT = { order: ['id', 'status', 'qty'], widths: {}, pinned: {} };
    const grouped = [order(1, 'A'), order(2, 'B'), order(3, 'C'), order(4, 'C')];

    it.each<[string, OrdersProps, OrdersProps, string[], string[]]>([
      [
        'that is sorted, with pages',
        paged,
        { sort: by('qty') },
        FIRST,
        ['O-1', 'O-6', 'O-11', 'O-3', 'O-8'],
      ],
      [
        'that is sorted by another column, where only one changes places',
        { data: [order(1, 'C'), order(2, 'A'), order(3, 'B')], sort: by('qty') },
        { sort: by('status') },
        ['O-1', 'O-2', 'O-3'],
        ['O-2', 'O-3', 'O-1'],
      ],
      [
        'that is sorted the other way, where only one changes places',
        { data: [order(1, 'A'), order(2, 'B'), order(3, '')], sort: by('status') },
        { sort: by('status', 'desc') },
        ['O-1', 'O-2', 'O-3'],
        ['O-2', 'O-1', 'O-3'],
      ],
      [
        'that is filtered, with pages',
        paged,
        { filter: { columns: { qty: { operator: '>=', value: 6 } } } },
        FIRST,
        ['O-2', 'O-4', 'O-5', 'O-7', 'O-9'],
      ],
      [
        'whose conditions are put aside',
        { ...paged, filter: { columns: { qty: { operator: '>=', value: 6 } } } },
        { filter: { columns: { qty: { operator: '>=', value: 6 } }, enabled: false } },
        ['O-2', 'O-4', 'O-5', 'O-7', 'O-9'],
        FIRST,
      ],
      ['that is searched, with pages', paged, { filter: { search: '3' } }, FIRST, ['O-3', 'O-8']],
      [
        'that is searched for more, where a few go',
        { data: upTo(12), filter: { search: '1' } },
        { filter: { search: '12' } },
        ['O-1', 'O-10', 'O-11', 'O-12'],
        ['O-12'],
      ],
      [
        'whose groups come the other way round',
        { ...paged, data: grouped, grouping: by('status') },
        { grouping: by('status', 'desc') },
        ['A', 'O-1', 'B', 'O-2', 'C'],
        ['C', 'O-3', 'O-4', 'B', 'O-2'],
      ],
      [
        'that is sorted by a column that is hidden then',
        { ...paged, sort: by('qty'), columnLayout: { ...LAYOUT, hidden: [] } },
        { columnLayout: { ...LAYOUT, hidden: ['qty'] } },
        ['O-1', 'O-6', 'O-11', 'O-3', 'O-8'],
        FIRST,
      ],
      [
        'that is searched in a column that is hidden then',
        {
          data: [order(1, '2'), order(2)],
          filter: { search: '2' },
          columnLayout: { ...LAYOUT, hidden: ['qty'] },
        },
        { columnLayout: { ...LAYOUT, hidden: ['qty', 'status'] } },
        ['O-1', 'O-2'],
        ['O-2'],
      ],
      [
        'that has no pages then',
        { ...paged, data: MIXED.slice(0, 8) },
        { paging: false },
        FIRST,
        ['O-1', 'O-2', 'O-3', 'O-4', 'O-5', 'O-6', 'O-7', 'O-8'],
      ],
      [
        'that sorts as another language does',
        {
          data: [order(1, 'z'), order(2, 'ä'), order(3, 'zz')],
          locale: 'sv',
          sort: by('status'),
        },
        { locale: 'de' },
        ['O-1', 'O-3', 'O-2'],
        ['O-2', 'O-1', 'O-3'],
      ],
    ])('%s', async (_what, before, after, was, now) => {
      const change = show(before);
      expect(ids()).toEqual(was);
      await change(after);
      expect(ids()).toEqual(now);
    });

    it('whose rows still slide, and are in their places then', async () => {
      const change = show({ data: upTo(4) });
      await change({ data: orders(1, 3, 4) });
      expect(slid()).toEqual({ 'O-3': '0px 40px', 'O-4': '0px 40px' });
      await change({ data: orders(1, 3, 4), sort: by('qty', 'desc') });
      expect(ids()).toEqual(['O-4', 'O-3', 'O-1']);
      for (const { cancel } of web.animations) expect(cancel).toHaveBeenCalled();
    });

    it('whose server sends the rows later', async () => {
      // An app that makes its rows in each render gives new ones with the sort, and the next ones
      // later.
      const answer = (...ats: number[]) => orders(...ats);
      const server = { remote: true, totalCount: 12, paging: {}, page: { index: 0, size: 5 } };
      const change = show({ ...server, data: answer(1, 2, 3, 4, 5) });
      await change({ data: answer(1, 2, 3, 4, 5), sort: by('qty') });
      expect(ran()).toEqual([]);
      await change({ data: answer(1, 6, 3, 8, 5), sort: by('qty') });
      expect(ids()).toEqual(['O-1', 'O-6', 'O-3', 'O-8', 'O-5']);
      expect(ran()).toEqual([]);
      const next = { sort: by('qty'), filter: { search: 'O' } };
      await change({ ...next, data: answer(1, 6, 3, 8, 5) });
      await change({ ...next, data: answer(1, 3, 5, 7, 9) });
      expect(ids()).toEqual(['O-1', 'O-3', 'O-5', 'O-7', 'O-9']);
      expect(ran()).toEqual([]);
      // Also when a detail is opened while they are on their way.
      const open = {
        page: { index: 1, size: 5 },
        renderDetail: () => <p>More</p>,
        expandedRows: ['O-1'],
      };
      await change({ ...next, data: answer(1, 3, 5, 7, 9), ...open, expandedRows: [] });
      await change({ ...next, data: answer(1, 3, 5, 7, 9), ...open });
      await change({ ...next, data: answer(3, 7, 9, 11, 12), ...open });
      expect(ids()).toEqual(['O-3', 'O-7', 'O-9', 'O-11', 'O-12']);
    });
  });

  it('when a filter takes more than 8 of them, or gives them back', async () => {
    const change = show({ data: upTo(12) });
    await change({ filter: { search: 'O-2' } });
    expect(ids()).toEqual(['O-2']);
    expect(ran()).toEqual([]);
    await change({ filter: {} });
    expect(ids()).toHaveLength(12);
  });

  it.each([5, 20])('when another page is shown, of %i rows', async (size) => {
    const change = show({ data: upTo(3 * size), paging: {}, page: { index: 0, size } });
    await change({ page: { index: 1, size } });
    expect(ids()[0]).toBe(`O-${size + 1}`);
  });

  it('when another page is shown that begins with a group of this one', async () => {
    const all = Array.from({ length: 12 }, (_, at) => order(at + 1, at < 7 ? 'New' : 'Sent'));
    const grouping = [{ field: 'status', direction: 'asc' as const }];
    const change = show({ data: all, grouping, paging: {}, page: { index: 0, size: 4 } });
    expect(ids()).toEqual(['New', 'O-1', 'O-2', 'O-3']);
    await change({ page: { index: 1, size: 4 } });
    expect(ids()).toEqual(['New', 'O-4', 'O-5', 'O-6', 'O-7']);
    expect(ran()).toEqual([]);
    await change({ page: { index: 2, size: 4 } });
    expect(ids()).toEqual(['Sent', 'O-8', 'O-9', 'O-10']);
  });

  it('when a page that the server sends comes after the page is turned', async () => {
    const first = { data: orders(1, 2, 3, 4), page: { index: 0, size: 4 } };
    const change = show({ ...first, remote: true, totalCount: 8, paging: {} });
    await change({ page: { index: 1, size: 4 } });
    // One of them is on both pages: a row was added since.
    await change({ page: { index: 1, size: 4 }, data: orders(4, 5, 6, 7) });
    expect(ids()).toEqual(['O-4', 'O-5', 'O-6', 'O-7']);
  });

  it('when one takes the place of another, as an added row with the key of the server', async () => {
    const change = show();
    await change({ data: orders(1, 9, 3, 4) });
    expect(ids()).toEqual(['O-1', 'O-9', 'O-3', 'O-4']);
  });

  it('when they are grouped, or not any more, also in the order that they had', async () => {
    const data = [order(1, 'New'), order(2, 'New'), order(3, 'Sent')];
    const change = show({ data });
    const grouping = [{ field: 'status', direction: 'asc' as const }];
    await change({ grouping });
    expect(ids()).toEqual(['New', 'O-1', 'O-2', 'Sent', 'O-3']);
    expect(ran()).toEqual([]);
    await change({ grouping: [] });
    expect(ids()).toEqual(['O-1', 'O-2', 'O-3']);
  });

  it('in a virtual grid, nor as a grid becomes one or is one no more', async () => {
    const change = show({ height: 400, scrolling: 'virtual' });
    await change({ data: orders(1, 3, 4) });
    expect(ran()).toEqual([]);
    await change({ data: upTo(4), scrolling: 'standard' });
    expect(ran()).toEqual([]);
    await change({ data: orders(1, 3, 4) });
    expect(ids()).toEqual(['O-1', 'O-3', 'O-4']);
  });

  it('when the last one goes and the first one comes', async () => {
    const change = show({ data: orders(1) });
    await change({ data: [] });
    expect(body()).toHaveTextContent('No data');
    expect(ran()).toEqual([]);
    await change({ data: orders(1, 2) });
  });

  it('when a second change, right after the first, takes them all', async () => {
    /** Where there are only two left, it asks for others, before the page is drawn. */
    function Reloading({ data: given }: { data: Order[] }) {
      const [data, setData] = useState(given);
      const [last, setLast] = useState(given);
      if (last !== given) {
        setLast(given);
        setData(given);
      }
      useLayoutEffect(() => {
        if (data.length === 2) setData([]);
      }, [data]);
      return gridOf({ data, loading: data.length === 0 });
    }
    const view = render(<Reloading data={upTo(4)} />);
    view.rerender(<Reloading data={orders(1, 4)} />);
    await begun();
    expect(body().querySelectorAll('.flg-data-grid-skeleton-row')).not.toHaveLength(0);
  });

  it('at 0ms, as with reduced motion', async () => {
    const change = show({}, { ...THEME, '--flg-duration-normal': '0ms' } as CSSProperties);
    await change({ data: orders(1, 3, 4) });
    await change({ data: [], loading: true });
    await change({ data: upTo(4) });
  });
});

describe('the rows of a DataGrid that take the place of the skeleton', () => {
  const LOADING: OrdersProps = { data: [], loading: true };

  it('come one after another, from below and from nothing', async () => {
    const change = show(LOADING);
    await change({ data: upTo(12), loading: false });
    expect(ran().map(({ row }) => nameOf(row))).toEqual(upTo(12).map(({ id }) => id));
    for (const { frames } of ran()) {
      expect(frames).toEqual([
        { offset: 0, opacity: 0, easing: 'linear(0, 1, 1)' },
        { offset: 0, translate: '0 var(--flg-motion-shift)', easing: 'linear(0, 1.1, 1)' },
      ]);
    }
    expect(ran().map(({ options }) => options.delay)).toEqual([
      0, 26, 52, 78, 104, 130, 156, 182, 208, 208, 208, 208,
    ]);
  });

  it('do so again after another load with no row, in the same body', async () => {
    const change = show();
    const was = body();
    await change(LOADING);
    expect(ran()).toEqual([]);
    await change({ data: upTo(3), loading: false });
    expect(faded()).toEqual(['O-1', 'O-2', 'O-3']);
    expect(body()).toBe(was);
  });

  it('are there at once when they come to an empty grid, or to a virtual one', async () => {
    const change = show({ data: [] });
    await change({ data: upTo(3) });
    expect(ran()).toEqual([]);
    await change({ ...LOADING, height: 400, scrolling: 'virtual' });
    await change({ data: upTo(3), height: 400, scrolling: 'virtual', loading: false });
    expect(ids()).toHaveLength(3);
    expect(ran()).toEqual([]);
  });

  it('do not come again when a grid with rows loads, and is done with it', async () => {
    const change = show();
    const rows = [...body().children];
    await change({ loading: true });
    expect(ran()).toEqual([]);
    await change({ loading: false, data: upTo(4) });
    expect(ran()).toEqual([]);
    expect([...body().children]).toEqual(rows);
  });

  it('are none when the load brings nothing', async () => {
    const change = show(LOADING);
    await change({ data: [], loading: false });
    expect(body()).toHaveTextContent('No data');
    expect(ran()).toEqual([]);
  });
});
