import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import {
  endStopped,
  eventually,
  expectSamePlace,
  holdSlides,
  LEVELS,
  PEAK,
  slidesIn,
  stopAt,
} from '../../.storybook/motion';
import {
  change,
  Changing,
  column,
  finish,
  MOMENTS,
  openTo,
  slowly,
} from '../../.storybook/motion-lists';
import type { Rows } from '../../.storybook/motion-lists';
import { onPlatform } from '../../.storybook/platform';
import { pointerAway, settled } from '../../.storybook/real-input';
import { DataGrid } from '../components/data-grid';
import type { DataGridColumn, DataGridProps } from '../components/data-grid';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
import { MenuItem } from '../components/menu/Menu';

// How the rows of a DataGrid make room for a new one, for a detail or a form, close the gap that
// one leaves, and change places (spec phase 10 §3.6). What a list does in a scroller, on a page and
// under a dialog is in `MotionLists.stories.tsx`, and which changes move no row is in
// `DataGrid.motion.test.tsx`. `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion grid',
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Order {
  id: string;
  customer: string;
  city: string;
  note: string;
  total: number;
}

/** The names of some orders: `O-01` is the first. */
const upTo = (count: number): string[] =>
  Array.from({ length: count }, (_, at) => `O-${`${at + 1}`.padStart(2, '0')}`);
const ordersOf = (ids: Rows): Order[] =>
  ids.map((id) => ({
    id,
    customer: `Customer of ${id}`,
    city: `City of ${id}`,
    note: 'Two years, five percent off',
    total: Number(id.slice(2)) * 100,
  }));

/** Wider than the frames here, and the first and the last of them stay in sight. */
const COLUMNS: DataGridColumn<Order>[] = [
  { field: 'id', caption: 'Order', rowHeader: true, width: 100, pinned: 'left' },
  { field: 'customer', width: 200 },
  { field: 'city', width: 200 },
  { field: 'note', width: 240 },
  { field: 'total', dataType: 'number', width: 100, pinned: 'right' },
];
/** All of them fit. */
const NARROW: DataGridColumn<Order>[] = [
  { field: 'id', caption: 'Order', rowHeader: true },
  { field: 'customer' },
];
/** And one that has a total. */
const WITH_TOTAL = [...NARROW, COLUMNS.at(-1)!];

type OrdersProps = Partial<Omit<DataGridProps<Order>, 'data'>> & { ids: Rows };

const Orders = ({ ids, ...props }: OrdersProps) => (
  <DataGrid
    aria-label="Orders"
    data={ordersOf(ids)}
    rowKey="id"
    columns={COLUMNS}
    paging={false}
    {...props}
  />
);

/** The orders, in the order that the grid asks for. */
const MovableOrders = ({ ids: start, ...props }: OrdersProps) => {
  const [ids, setIds] = useState(start);
  return (
    <Orders
      ids={ids}
      rowReorder
      onRowReorder={(from, to, position) =>
        setIds((all) => {
          const others = all.filter((id) => id !== from);
          const at = others.indexOf(`${to}`) + (position === 'after' ? 1 : 0);
          return [...others.slice(0, at), `${from}`, ...others.slice(at)];
        })
      }
      {...props}
    />
  );
};

const boxOf = (frame: HTMLElement) => frame.querySelector<HTMLElement>('.flg-data-grid-frame')!;
const headOf = (frame: HTMLElement) => frame.querySelector<HTMLElement>('thead')!;
const rowsOf = (frame: HTMLElement) => [
  ...frame.querySelectorAll<HTMLTableRowElement>('.flg-data-grid-table > tbody > tr'),
];
const nameOf = (row: Element) =>
  (row.querySelector('[scope="row"], .flg-data-grid-form-title') ?? row).textContent;
const rowOf = (frame: HTMLElement, name: string) =>
  rowsOf(frame).find((row) => nameOf(row) === name)!;
/** What one is found by: a soft one and a lively one are in each story. */
const frameOf = (canvas: ReturnType<typeof within>, name: string) => canvas.getByTestId(name);

/** Where a row is drawn, and each of its cells. */
const drawn = (row: HTMLTableRowElement) =>
  [row, ...row.cells].map((part) => part.getBoundingClientRect());

/** What the frame shows: how far it is scrolled, and how large it is without its scrollbars. */
const viewOf = (box: HTMLElement) => ({
  left: box.scrollLeft,
  top: box.scrollTop,
  width: box.clientWidth,
  height: box.clientHeight,
});

/**
 * The pinned cells of the rows that are not where the title of their column is, from side to side.
 */
const unpinned = (frame: HTMLElement) => {
  const titles = [...headOf(frame).querySelectorAll('[data-pinned]')];
  return rowsOf(frame).flatMap((row) =>
    [...row.querySelectorAll('[data-pinned]')].flatMap((cell, at) => {
      const off = cell.getBoundingClientRect().left - titles[at]!.getBoundingClientRect().left;
      return Math.abs(off) > 0.5 ? [`${nameOf(row)}: ${off}`] : [];
    }),
  );
};

/** What is seen at the bottom of the heading, at its start, in the middle and at its end. */
const overTheHead = (frame: HTMLElement) => {
  const { left, bottom } = headOf(frame).getBoundingClientRect();
  const box = boxOf(frame).getBoundingClientRect();
  return [20, box.width / 2, box.width - 40].map(
    (x) =>
      document.elementFromPoint(Math.max(left, box.left) + x, bottom - 3)?.closest('thead, tbody')
        ?.localName,
  );
};

/**
 * The bottom edge of what is seen of a row. One that is chosen is cut all the time, to round its
 * corners.
 */
const seenTo = (row: HTMLElement) =>
  getComputedStyle(row).clipPath.includes('round')
    ? row.getBoundingClientRect().bottom
    : openTo(row);

/**
 * Each row that is uncovered and is over the one under it, or has the one above it over itself, by
 * more than 1px. (One that only slides goes past its place, over the next one, as its spring
 * swings.)
 */
const covered = (rows: readonly HTMLElement[], opens: Record<string, number>) =>
  rows.slice(1).flatMap((row, at) => {
    const names = [rows[at]!, row].map(nameOf) as [string, string];
    const over = seenTo(rows[at]!) - row.getBoundingClientRect().top;
    return over > 1 && names.some((name) => name in opens) ? [`${names.join(', ')}: ${over}`] : [];
  });

/** Whether something of a row is seen in its frame, under the heading. */
const isSeen = (frame: HTMLElement, { top, bottom }: DOMRect) =>
  bottom > headOf(frame).getBoundingClientRect().bottom &&
  top < boxOf(frame).getBoundingClientRect().bottom;

interface Slide {
  /** What begins it. */
  act: () => unknown;
  /** The rows that are uncovered, by their names, and how far down each is seen at first. */
  opens?: Record<string, number>;
}

/**
 * The rows slide: each that stays sets off from where it was, with all of its cells, and none is
 * over the heading on its way, or over one that opens. Nothing is left of those that go.
 */
const expectRowsSlide = async (frame: HTMLElement, what: string, { act, opens = {} }: Slide) => {
  const box = boxOf(frame);
  frame.scrollIntoView({ block: 'nearest' });
  const before = new Map(rowsOf(frame).map((row) => [row, drawn(row)]));
  await act();
  await holdSlides(box, 0);
  const rows = rowsOf(frame);
  const view = viewOf(box);
  for (const row of rows) {
    const name = nameOf(row)!;
    if (name in opens) {
      await expect(Math.abs(openTo(row) - opens[name]!), `${what}: ${name} opens`).toBeLessThan(1);
      continue;
    }
    const was = before.get(row);
    await expect(was, `${what}: ${name} was there`).toBeDefined();
    const now = drawn(row);
    if (!isSeen(frame, was![0]!) && !isSeen(frame, now[0]!)) continue;
    await expectSamePlace(now[0]!, was![0]!, `${what}: ${name}`, 0.6);
    const moved = now.filter((cell, at) => Math.abs(cell.left - was![at]!.left) > 0.5);
    await expect(moved, `${what}: cells of ${name} that are elsewhere`).toEqual([]);
  }
  for (const time of MOMENTS) {
    stopAt(slidesIn(box), time);
    const at = `${what}, at ${time}ms`;
    await expect(frame.querySelector('tr[data-flg-leaving], [data-flg-shell]'), at).toBeNull();
    await expect(covered(rows, opens), at).toEqual([]);
    await expect(unpinned(frame), at).toEqual([]);
    await expect(overTheHead(frame), at).toEqual(['thead', 'thead', 'thead']);
    await expect(viewOf(box), at).toEqual(view);
  }
  await finish(frame);
  await expect(viewOf(box), `${what}, at the end`).toEqual(view);
};

const START = upTo(12);
const STEPS: readonly Rows[] = [
  START,
  // One goes.
  START.filter((id) => id !== 'O-03'),
  // One comes, and another goes.
  [...START.slice(0, 2), 'O-20', 'O-04', 'O-05', ...START.slice(6)],
  // All of that is undone at once.
  START,
];

/**
 * A row that goes is gone at once, and those under it close the gap; they make room for one that
 * comes. All their cells go with them: those of pinned columns too, in a grid that is scrolled both
 * ways, and no row comes out over the heading.
 */
export const GridRows: Story = {
  tags: ['no-visual'],
  beforeEach: onPlatform('other'),
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={column}>
          {(['lined', 'striped'] as const).map((variant) => (
            <Changing key={variant} name={`${level} ${variant}`} steps={STEPS}>
              {(ids) => (
                <Orders ids={ids} {...{ variant }} height={260} defaultSelectedKeys={['O-04']} />
              )}
            </Changing>
          ))}
          <div data-testid={`${level} moves`} style={slowly}>
            <MovableOrders ids={START} height={260} />
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      for (const variant of ['lined', 'striped']) {
        const name = `${level} ${variant}`;
        const frame = frameOf(canvas, name);
        const act = () => change(frame);
        boxOf(frame).scrollTo(90, 30);
        await eventually(() => expect(boxOf(frame).scrollTop).toBe(30));
        await expectRowsSlide(frame, `${name}, without O-03`, { act });
        const { top } = rowOf(frame, 'O-04').getBoundingClientRect();
        await expectRowsSlide(frame, `${name}, with O-20`, { act, opens: { 'O-20': top } });
        act();
        await holdSlides(boxOf(frame), PEAK);
        await expect(unpinned(frame), name).toEqual([]);
        await finish(frame);
        await expect(rowsOf(frame).map(nameOf), name).toEqual(START);
      }

      // By the keys, one goes past its neighbour. It keeps the focus.
      const frame = frameOf(canvas, `${level} moves`);
      boxOf(frame).scrollLeft = 90;
      rowOf(frame, 'O-03').cells[2]!.focus();
      await settled(frame);
      await expectRowsSlide(frame, `${level}, O-03 down`, {
        act: () => userEvent.keyboard('{Control>}{Shift>}{ArrowDown}{/Shift}{/Control}'),
      });
      await expect(rowsOf(frame).slice(2, 4).map(nameOf)).toEqual(['O-04', 'O-03']);
      await expect(rowOf(frame, 'O-03')).toContainElement(document.activeElement as HTMLElement);
    }
  },
};

const WITHOUT: Rows = upTo(6).filter((id) => id !== 'O-02');
const TOTALLED: readonly Rows[] = [upTo(6), WITHOUT, [...upTo(6), 'O-20'], WITHOUT];

/**
 * The totals go along with the rows. In a grid that is as high as its rows nothing is behind them,
 * and the last row would be read through them. In one that scrolls they stay at its end, over the
 * rows.
 */
export const TotalsUnderTheRows: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={column}>
          {[undefined, 220].map((height) => (
            <Changing
              key={height ?? 0}
              name={`${level} ${height ? 'scrolls' : 'grows'}`}
              steps={TOTALLED}
            >
              {(ids) => (
                <Orders
                  ids={ids}
                  {...{ height }}
                  columns={WITH_TOTAL}
                  summary={{ total: [{ column: 'total', type: 'sum' }] }}
                />
              )}
            </Changing>
          ))}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      for (const name of ['grows', 'scrolls']) {
        const frame = frameOf(canvas, `${level} ${name}`);
        frame.scrollIntoView({ block: 'nearest' });
        const totals = frame.querySelector('tfoot > tr') as HTMLElement;
        for (const step of ['without O-02', 'with O-02 and O-20', 'without them']) {
          const was = totals.getBoundingClientRect();
          change(frame);
          await holdSlides(boxOf(frame), 0);
          const what = `${level}, one that ${name}, ${step}`;
          await expectSamePlace(totals.getBoundingClientRect(), was, what, 0.6);
          for (const time of MOMENTS) {
            stopAt(slidesIn(boxOf(frame)), time);
            const { top, right, height } = totals.getBoundingClientRect();
            if (name === 'grows') {
              // As their spring swings they go past their place, but not as far as the words of a
              // row.
              const over = seenTo(rowsOf(frame).at(-1)!) - top;
              await expect(over, `${what}, at ${time}ms`).toBeLessThan(10);
            } else {
              await expect(Math.abs(top - was.top), `${what}, at ${time}ms`).toBeLessThan(0.6);
              const onTop = document.elementFromPoint(right - 30, top + height / 2);
              await expect(totals, `${what}, at ${time}ms`).toContainElement(onTop as HTMLElement);
            }
          }
          await finish(frame);
        }
      }
    }
  },
};

/**
 * A detail opens over the rows that make room for it, and is not faded, since what is in it is. The
 * form of a row takes the place of the row at once, as high as the row was, and opens from there;
 * the row is there at once again as the form closes. So no row is missing for a moment, and the
 * focus is where it always was.
 */
export const DetailAndForm: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level}>
          <div data-testid={level} style={slowly}>
            <Orders
              ids={upTo(6)}
              columns={NARROW}
              height={520}
              renderDetail={(order) => (
                <p style={{ margin: 0, height: 60 }}>What was in {order.id}.</p>
              )}
              editing={{ mode: 'form', allowUpdating: true }}
              onSaving={() => {}}
            />
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      const frame = frameOf(canvas, level);
      const press = (name: string | RegExp) => () =>
        within(frame).getByRole('button', { name }).click();
      const placeOf = (name: string) => rowOf(frame, name).getBoundingClientRect();
      const detail = 'What was in O-02.';
      frame.scrollIntoView({ block: 'nearest' });

      const row = placeOf('O-02');
      const act = press(/details of O-02$/);
      await expectRowsSlide(frame, `${level}, the detail`, {
        act,
        opens: { [detail]: row.bottom },
      });
      await expectRowsSlide(frame, `${level}, without the detail`, { act });
      await expect(rowsOf(frame).map(nameOf)).not.toContain(detail);
      // Again, for its look.
      act();
      await holdSlides(boxOf(frame), 0);
      const opacities = [rowOf(frame, detail), rowOf(frame, detail).cells[0]!].map(
        (part) => getComputedStyle(part).opacity,
      );
      await expect(opacities, `${level}: the row of a detail does not fade`).toEqual(['1', '1']);
      await finish(frame);
      act();
      await holdSlides(boxOf(frame), 0);
      await finish(frame);

      await expectRowsSlide(frame, `${level}, the form`, {
        act: press('Edit O-02'),
        opens: { 'Edit O-02': row.bottom },
      });
      const form = rowOf(frame, 'Edit O-02');
      await expect(Math.abs(form.getBoundingClientRect().top - row.top), level).toBeLessThan(0.6);
      await expect(form).toContainElement(document.activeElement as HTMLElement);

      press('Cancel')();
      await holdSlides(boxOf(frame), 0);
      await expectSamePlace(placeOf('O-02'), row, `${level}: the row again`, 0.6);
      await expect(slidesIn(rowOf(frame, 'O-02')), `${level}: it is there`).toEqual([]);
      await expect(openTo(rowOf(frame, 'O-02'))).toBe(placeOf('O-02').bottom);
      await expect(rowOf(frame, 'O-02')).toContainElement(document.activeElement as HTMLElement);
      await finish(frame);
    }
  },
};

const DeletableOrders = ({ name, ...props }: Partial<OrdersProps> & { name: string }) => {
  const [ids, setIds] = useState<Rows>(upTo(5));
  const columns: DataGridColumn<Order>[] = [
    ...NARROW,
    {
      field: 'total',
      caption: 'Actions',
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger size="sm" variant="ghost" aria-label={`Actions of ${row.id}`}>
            …
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <MenuItem onSelect={() => setIds((all) => all.filter((id) => id !== row.id))}>
              Delete {row.id}
            </MenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];
  return (
    <div data-testid={name} style={{ ...slowly, minHeight: 330 }}>
      <Orders ids={ids} {...{ columns }} {...props} />
    </div>
  );
};

/** What is not the same in every row: the line under it, its stripe, and its corners. */
const looksOf = (frame: HTMLElement) =>
  rowsOf(frame).map((row) => {
    const { borderBottomWidth, backgroundColor, borderRadius } = getComputedStyle(row.cells[0]!);
    return [nameOf(row), row.offsetHeight, borderBottomWidth, backgroundColor, borderRadius].join();
  });

/**
 * A row is deleted from its own menu. The menu fades where it was, and beside the table: the last
 * row looks like the last one from the first frame on, and the frame has nothing to scroll.
 */
export const GridRowGoesFromItsMenu: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      <DeletableOrders name="lined" />
      <DeletableOrders name="striped" variant="striped" />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ['lined', 'striped']) {
      const frame = frameOf(canvas, name);
      for (const id of ['O-05', 'O-02']) {
        within(frame)
          .getByRole('button', { name: `Actions of ${id}` })
          .click();
        const menu = await within(frame).findByRole('menu');
        await eventually(() => expect(menu.style.left).not.toBe(''));
        for (const animation of menu.getAnimations({ subtree: true })) animation.finish();
        const place = menu.getBoundingClientRect();
        const what = `${name}, without ${id}`;
        within(menu).getByRole('menuitem').click();
        await holdSlides(frame, 0);
        const leaving = [...frame.querySelectorAll('[data-flg-leaving]')];
        await expect(leaving, what).toHaveLength(1);
        await expect(leaving[0]!.closest('table'), what).toBeNull();
        await expectSamePlace(leaving[0]!.getBoundingClientRect(), place, `${what}: the menu`, 0.5);
        const first = { looks: looksOf(frame), view: viewOf(boxOf(frame)) };
        await finish(frame);
        await expect({ looks: looksOf(frame), view: viewOf(boxOf(frame)) }, what).toEqual(first);
      }
    }
  },
};

/**
 * A mouse that the browser does not know of: a real button cannot stay down while a story looks.
 */
const mouse = (target: EventTarget, type: string, x: number, y: number) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 77,
      isPrimary: true,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: x,
      clientY: y,
    }),
  );

/**
 * A row that is dropped opens where the line was, between two rows that make room for it. It has
 * been seen to go there in the hand, and does not go the whole way again over the others, from far
 * off when the frame has scrolled meanwhile.
 */
export const DroppedRowOpensAtTheLine: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level}>
          <div data-testid={level} style={slowly}>
            <MovableOrders ids={upTo(20)} height={260} />
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      const frame = frameOf(canvas, level);
      const box = boxOf(frame);
      const order = () => rowsOf(frame).map(nameOf);
      frame.scrollIntoView({ block: 'nearest' });
      // To under O-04; further than the frame shows, after it has scrolled; and back up there. Each
      // place is far enough from the edges of the frame that the drag does not scroll it by itself.
      for (const [id, after, scrolled] of [
        ['O-02', 'O-04', 0],
        ['O-03', 'O-15', 440],
        ['O-03', 'O-12', 340],
      ] as const) {
        const what = `${level}, ${id} to under ${after}`;
        const handle = within(frame).getByRole('button', { name: `Reorder ${id}` });
        const grip = handle.getBoundingClientRect();
        const x = grip.left + grip.width / 2;
        mouse(handle, 'pointerdown', x, grip.top + grip.height / 2);
        mouse(document, 'pointermove', x, grip.top + grip.height / 2 + 20);
        box.scrollTop = scrolled;
        await eventually(() => expect(box.scrollTop).toBe(scrolled));
        const { top, height } = rowOf(frame, after).getBoundingClientRect();
        mouse(document, 'pointermove', x, top + height * 0.75);
        await eventually(() =>
          expect(frame.querySelector('.flg-data-grid-drop-line')).not.toBeNull(),
        );
        await expectRowsSlide(frame, what, {
          act: () => mouse(document, 'pointerup', x, top + height * 0.75),
          opens: { [id]: top + height },
        });
        const now = order();
        await expect(now[now.indexOf(after) + 1], what).toBe(id);
      }
    }
  },
};

/**
 * A row that is taken while others still slide from the drop before: they are in their places at
 * once, and the line is where the drop goes, also while the pointer rests.
 */
export const TakenWhileRowsSlide: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level}>
          <div data-testid={level} style={slowly}>
            <MovableOrders ids={upTo(6)} />
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      const frame = frameOf(canvas, level);
      const order = () => rowsOf(frame).map(nameOf);
      const middleOf = (element: Element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      };
      const handleOf = (id: string) => within(frame).getByRole('button', { name: `Reorder ${id}` });
      frame.scrollIntoView({ block: 'nearest' });
      // O-01 goes to under O-05: four rows slide up by one.
      const places = rowsOf(frame).map((row) => row.getBoundingClientRect().top);
      const first = middleOf(handleOf('O-01'));
      const under = rowOf(frame, 'O-05').getBoundingClientRect();
      mouse(handleOf('O-01'), 'pointerdown', first.x, first.y);
      mouse(document, 'pointermove', first.x, under.top + under.height * 0.75);
      mouse(document, 'pointerup', first.x, under.top + under.height * 0.75);
      await holdSlides(frame, 0);
      await expect(order(), level).toEqual(['O-02', 'O-03', 'O-04', 'O-05', 'O-01', 'O-06']);
      await expect(
        Math.abs(rowOf(frame, 'O-04').getBoundingClientRect().top - places[2]!),
        level,
      ).toBeGreaterThan(20);

      // O-06 is taken, to where O-04 stands by now, and the pointer rests there.
      const last = middleOf(handleOf('O-06'));
      const to = places[2]! + (places[3]! - places[2]!) * 0.25;
      mouse(handleOf('O-06'), 'pointerdown', last.x, last.y);
      mouse(document, 'pointermove', last.x, to);
      const line = await eventually(() => {
        const found = frame.querySelector('.flg-data-grid-drop-line');
        expect(found).not.toBeNull();
        return found!;
      });
      await settled(boxOf(frame));
      for (const [at, row] of rowsOf(frame).entries()) {
        const off = Math.abs(row.getBoundingClientRect().top - places[at]!);
        await expect(off, `${level}, ${nameOf(row)}`).toBeLessThanOrEqual(0.5);
      }
      const drawn = line.getBoundingClientRect();
      await expect(
        Math.abs(drawn.top + drawn.height / 2 - places[2]!),
        `${level}: the line`,
      ).toBeLessThanOrEqual(1.5);
      mouse(document, 'pointerup', last.x, to);
      endStopped();
      await eventually(() =>
        expect(order()).toEqual(['O-02', 'O-03', 'O-06', 'O-04', 'O-05', 'O-01']),
      );
      await finish(frame);
    }
  },
};

/** Two that differ only in the time that things take: that of the theme, and none. */
const TIMED = {
  moving: {},
  still: { '--flg-duration-normal': '0ms', '--flg-duration-exit': '0ms' } as CSSProperties,
};

/**
 * A short while, in which rows have begun to slide: as long as between two presses of a key held.
 */
const shortly = () => new Promise((resolve) => setTimeout(resolve, 40));

/**
 * How far the frame is scrolled, and whether the row with the focus is all in sight, once at rest.
 */
const sightOf = async (frame: HTMLElement) => {
  const box = boxOf(frame);
  await settled(box);
  const row = document.activeElement!.closest('tr')!;
  const { top, bottom } = row.getBoundingClientRect();
  const end = box.getBoundingClientRect().top + box.clientTop + box.clientHeight;
  return {
    row: nameOf(row),
    scrollTop: box.scrollTop,
    inSight: top > headOf(frame).getBoundingClientRect().bottom - 1 && bottom < end + 1,
  };
};

/**
 * Keys that come faster than the rows slide find them in their places: the grid scrolls as it does
 * where nothing moves, and the row with the focus is all in sight at the end. That is the key held
 * that moves a row, and an arrow right after the form of a row has closed.
 */
export const HeldKeysKeepTheRowInSight: Story = {
  tags: ['no-visual'],
  beforeEach: onPlatform('other'),
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {Object.entries(TIMED).map(([name, style]) => (
        <div key={name} style={{ ...column, ...style }}>
          <div data-testid={`${name} moves`}>
            <MovableOrders ids={upTo(20)} columns={NARROW} height={190} />
          </div>
          <div data-testid={`${name} form`}>
            <Orders
              ids={upTo(20)}
              columns={NARROW}
              height={300}
              editing={{ mode: 'form', allowUpdating: true }}
              onSaving={() => {}}
            />
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const down = '{Control>}{Shift>}{ArrowDown}{/Shift}{/Control}';
    const ends = [];
    for (const name of Object.keys(TIMED)) {
      const moves = frameOf(canvas, `${name} moves`);
      rowOf(moves, 'O-03').cells[1]!.focus();
      await settled(moves);
      for (const keys of [down, down, down]) {
        await userEvent.keyboard(keys);
        await shortly();
      }
      await expect(rowsOf(moves).slice(2, 6).map(nameOf)).toEqual(['O-04', 'O-05', 'O-06', 'O-03']);
      const moved = await sightOf(moves);

      const form = frameOf(canvas, `${name} form`);
      rowOf(form, 'O-02').cells[1]!.focus();
      await userEvent.keyboard('{F2}');
      await settled(form);
      await userEvent.keyboard('{Escape}');
      await expect(rowsOf(form).map(nameOf), 'the form is closed').toContain('O-02');
      // With the rows still where they set off from.
      for (const animation of slidesIn(boxOf(form))) animation.currentTime = 0;
      await userEvent.keyboard('{ArrowDown}');
      ends.push({ moved, next: await sightOf(form) });
    }
    const [moving, still] = ends;
    await expect(still!.moved).toMatchObject({ row: 'O-03', inSight: true });
    await expect(still!.next).toMatchObject({ row: 'O-03', inSight: true });
    await expect(moving).toEqual(still);
  },
};

interface Load {
  ids: Rows;
  loading: boolean;
}

const LOADS: readonly Load[] = [
  { ids: [], loading: true },
  { ids: upTo(5), loading: false },
  { ids: upTo(5), loading: true },
  { ids: upTo(5), loading: false },
  { ids: [], loading: true },
  { ids: [], loading: false },
];

/**
 * The rows that take the place of the skeleton come one after another, from below. They start under
 * their places, and the frame has no scrollbar for that. Nothing moves when a grid that has rows
 * loads again, and is done with it, nor when there is none to show.
 */
export const RowsAfterTheSkeleton: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ ...column, width: 520 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={{ minHeight: 330 }}>
          <Changing name={level} steps={LOADS}>
            {(load) => <Orders {...load} columns={NARROW} paging={{ pageSize: 5 }} />}
          </Changing>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      const frame = frameOf(canvas, level);
      const box = boxOf(frame);
      const skeleton = viewOf(box);
      change(frame);
      // The skeleton has a motion of its own, which has no end.
      await eventually(() => expect(rowsOf(frame).map(nameOf)).toEqual(upTo(5)));
      await holdSlides(box, 0);
      const rows = rowsOf(frame);
      const starts = rows.map((row) => row.getBoundingClientRect().top);
      const opacities = () => rows.map((row) => Number(getComputedStyle(row).opacity));
      await expect(opacities(), level).toEqual([0, 0, 0, 0, 0]);
      for (const time of [0, 1500, PEAK]) {
        stopAt(slidesIn(box), time);
        await expect(viewOf(box).width, `${level}, at ${time}ms`).toBe(skeleton.width);
        await expect(getComputedStyle(box).overflowY, `${level}, at ${time}ms`).toBe('hidden');
      }
      // A second between two of them: those further down are less far on their way.
      stopAt(slidesIn(box), 2500);
      const [first, second, third, ...others] = opacities() as [number, number, number];
      await expect(first > second && second > third && third > 0, level).toBe(true);
      await expect(others, level).toEqual([0, 0]);
      await finish(frame);
      await expect(viewOf(box).width, level).toBe(skeleton.width);
      const ends = rows.map((row) => row.getBoundingClientRect().top);
      for (const [at, start] of starts.entries()) {
        await expect(start, `${level}: from below`).toBeGreaterThan(ends[at]! + 5);
      }

      const inRows = () => rowsOf(frame).flatMap((row) => row.getAnimations());
      for (const [name, isBusy] of [
        ['it loads again', true],
        ['it has loaded', false],
        ['it loads with no row', true],
        ['there is none', false],
      ] as const) {
        change(frame);
        await eventually(() =>
          expect(box.querySelector('table')!.hasAttribute('aria-busy'), name).toBe(isBusy),
        );
        await expect(inRows(), `${level}: ${name}`).toEqual([]);
        await expect(frame.querySelector('[data-flg-sliding]'), name).toBeNull();
      }
      endStopped();
    }
  },
};
