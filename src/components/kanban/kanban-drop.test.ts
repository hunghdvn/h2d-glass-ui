import { createElement } from 'react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { markPart } from '../../internal/collect-children';
import {
  SLOT_HYSTERESIS,
  columnAt,
  measureBoard,
  shiftsFor,
  slotAt,
  slotTop,
  targetAt,
  targetMove,
} from './kanban-drop';
import type { DropColumn, DropLayout, DropScroll, DropTarget } from './kanban-drop';
import { layoutSignature, readBoard } from './kanban-structure';
import type { KanbanCardProps, KanbanColumnProps } from './types';

const Column = markPart((() => null) as (props: KanbanColumnProps) => null, 'kanban-column');
const Card = markPart((() => null) as (props: KanbanCardProps) => null, 'kanban-card');

function column(value: string, count: number, props: Partial<KanbanColumnProps> = {}): ReactNode {
  return createElement(
    Column,
    { key: value, value, title: value.toUpperCase(), ...props },
    Array.from({ length: count }, (_, i) =>
      createElement(Card, { key: i, value: `${value}${i}`, title: `${value}${i}` }),
    ),
  );
}

function boardOf(columns: ReactNode[], sorted = false) {
  return readBoard(columns, vi.fn(), undefined, { movable: true, sorted });
}

/** a: four cards; b: two; c: collapsed. */
const board = (sorted = false) =>
  boardOf(
    [column('a', 4), column('b', 2), column('c', 3, { collapsible: true, defaultCollapsed: true })],
    sorted,
  );

function dropColumn(index: number, count: number, over: Partial<DropColumn> = {}): DropColumn {
  const key = 'abc'[index]!;
  const left = index * 284;
  return {
    index,
    key,
    kind: 'open',
    left,
    right: left + 272,
    headHeight: 40,
    bodyTop: 90,
    bodyBottom: 500,
    listTop: 100,
    scrollTop: 0,
    gap: 8,
    overflows: false,
    emptyTop: null,
    cards: Array.from({ length: count }, (_, i) => ({
      key: `${key}${i}`,
      top: i * 96,
      height: 88,
    })),
    ...over,
  };
}

/** Column 0 at x 0–272, column 1 at 284–556, a strip at 568–612; card a1 is dragged. */
function layout(card = 1): DropLayout {
  return {
    box: { left: 0, top: 0, right: 800, bottom: 600 },
    scrollLeft: 0,
    columns: [
      dropColumn(0, 4),
      dropColumn(1, 2),
      dropColumn(2, 0, { kind: 'strip', left: 568, right: 612 }),
    ],
    from: { column: 0, card, height: 88, width: 260, grabX: 20, grabY: 10 },
    signature: 'x',
  };
}

const still: DropScroll = { scrollLeft: 0, scrollTops: [0, 0, 0], dx: 0, dy: 0 };
const dragged = { card: 1, height: 88 };
const slot = (col: number, index: number): DropTarget => ({ kind: 'slot', column: col, index });
/** The pointer's y that puts the middle of the dragged card at `y` of a list. */
const pointerFor = (y: number) => y + 100 + 10 - 44;

describe('columnAt', () => {
  const at = (x: number, current: number | null = null, scroll = still, y = 200) =>
    columnAt(layout(), scroll, x, y, current);

  it('finds the column under the pointer', () => {
    expect(at(100)).toBe(0);
    expect(at(300)).toBe(1);
    expect(at(590)).toBe(2);
  });

  it('keeps the target in the gap, else takes the nearer column', () => {
    expect(at(275, 0)).toBe(0);
    expect(at(275, 1)).toBe(1);
    expect(at(281, 0)).toBe(0);
    expect(at(275)).toBe(0);
    expect(at(281)).toBe(1);
    // A target that is neither side of the gap does not hold the pointer.
    expect(at(281, 2)).toBe(1);
  });

  it('finds none after the last column or outside the box', () => {
    expect(at(700)).toBeNull();
    expect(at(-1)).toBeNull();
    expect(at(801)).toBeNull();
    expect(at(100, 0, still, -1)).toBeNull();
    expect(at(100, 0, still, 601)).toBeNull();
  });

  it('follows the scroll of the row and of what is around the board', () => {
    expect(at(200, null, { ...still, scrollLeft: 100 })).toBe(1);
    expect(at(250, null, { ...still, dx: -50 })).toBe(1);
  });

  it('checks the box where it stands now', () => {
    expect(at(100, null, { ...still, dy: -200 }, 500)).toBeNull();
    expect(at(100, null, { ...still, dy: 200 }, 700)).toBe(0);
    expect(at(820, null, { ...still, dx: 50 }, 200)).toBeNull();
    expect(at(20, null, { ...still, dx: 50 }, 200)).toBeNull();
  });
});

describe('slotAt', () => {
  const own = dropColumn(0, 4);

  it('counts the middles of the closed layout above the pointer', () => {
    expect(slotAt(own, 30, null, dragged)).toBe(0);
    expect(slotAt(own, 100, null, dragged)).toBe(1);
    expect(slotAt(own, 200, null, dragged)).toBe(2);
    expect(slotAt(own, 300, null, dragged)).toBe(3);
  });

  it('holds the slot it has for 8px around the boundary, both ways', () => {
    expect(SLOT_HYSTERESIS).toBe(8);
    expect(slotAt(own, 147, 1, dragged)).toBe(1);
    expect(slotAt(own, 148, 1, dragged)).toBe(1);
    expect(slotAt(own, 149, 1, dragged)).toBe(2);
    expect(slotAt(own, 133, 2, dragged)).toBe(2);
    expect(slotAt(own, 132, 2, dragged)).toBe(2);
    expect(slotAt(own, 131, 2, dragged)).toBe(1);
    // Two slots away is taken at once.
    expect(slotAt(own, 239, 1, dragged)).toBe(3);
  });

  it('counts every card of another column, and 0 in an empty one', () => {
    const other = dropColumn(1, 2);
    expect(slotAt(other, 30, null, null)).toBe(0);
    expect(slotAt(other, 500, null, null)).toBe(2);
    expect(slotAt(dropColumn(1, 0), 500, null, null)).toBe(0);
  });

  it.each([0, 3])('has the same closed middles when card %i is the dragged one', (card) => {
    const gone = { card, height: 88 };
    expect(slotAt(own, 30, null, gone)).toBe(0);
    expect(slotAt(own, 43, null, gone)).toBe(0);
    expect(slotAt(own, 45, null, gone)).toBe(1);
    expect(slotAt(own, 139, null, gone)).toBe(1);
    expect(slotAt(own, 141, null, gone)).toBe(2);
    expect(slotAt(own, 300, null, gone)).toBe(3);
  });
});

describe('slotTop', () => {
  it('is the top of the card at that place of the closed layout, or below the last one', () => {
    const own = dropColumn(0, 4);
    expect(slotTop(own, 0, dragged)).toBe(0);
    expect(slotTop(own, 1, dragged)).toBe(96);
    expect(slotTop(own, 3, dragged)).toBe(280 + 8);
    expect(slotTop(dropColumn(1, 2), 2, null)).toBe(184 + 8);
  });

  it('is the top of the empty cell in an empty column', () => {
    expect(slotTop(dropColumn(1, 0, { emptyTop: -88 }), 0, null)).toBe(-88);
    expect(slotTop(dropColumn(1, 0), 0, null)).toBe(0);
    // The column of the card, when it has no other, has no empty cell.
    expect(slotTop(dropColumn(0, 1), 0, { card: 0, height: 88 })).toBe(0);
  });
});

describe('shiftsFor', () => {
  it('closes the source column and opens the target one', () => {
    expect(shiftsFor(layout(), slot(1, 0))).toEqual([[0, 0, -96, -96], [96, 96], []]);
    expect(shiftsFor(layout(), slot(1, 1))).toEqual([[0, 0, -96, -96], [0, 96], []]);
  });

  it('opens the slot again within the column of the card', () => {
    expect(shiftsFor(layout(), slot(0, 2))).toEqual([[0, 0, -96, 0], [0, 0], []]);
    expect(shiftsFor(layout(), slot(0, 0))).toEqual([[96, 0, 0, 0], [0, 0], []]);
  });

  it('shifts nothing with no target or a refusing column', () => {
    const none = [[0, 0, 0, 0], [0, 0], []];
    expect(shiftsFor(layout(), null)).toEqual(none);
    expect(shiftsFor(layout(), { kind: 'refused', column: 1 })).toEqual(none);
    expect(shiftsFor(layout(), slot(0, 1))).toEqual(none);
  });

  it('only closes the source column for a strip or a whole column', () => {
    const closed = [[0, 0, -96, -96], [0, 0], []];
    expect(shiftsFor(layout(), { kind: 'strip', column: 2 })).toEqual(closed);
    expect(shiftsFor(layout(), { kind: 'column', column: 1 })).toEqual(closed);
  });
});

describe('targetAt', () => {
  const none: ReadonlySet<number> = new Set();
  const at = (
    x: number,
    y: number,
    previous: DropTarget | null = null,
    scroll = still,
    b = board(),
    l = layout(),
    refused = none,
  ) => targetAt(b, l, scroll, x, y, previous, refused);

  it('gives a slot by the middle of the floating card', () => {
    expect(at(100, pointerFor(100))).toEqual(slot(0, 1));
    expect(at(300, pointerFor(30))).toEqual(slot(1, 0));
    expect(at(300, pointerFor(300))).toEqual(slot(1, 2));
    expect(at(700, pointerFor(100))).toBeNull();
  });

  it('holds only the slot of the same column', () => {
    expect(at(100, pointerFor(147), slot(0, 1))).toEqual(slot(0, 1));
    expect(at(100, pointerFor(147), slot(1, 1))).toEqual(slot(0, 2));
    expect(at(100, pointerFor(147), { kind: 'refused', column: 0 })).toEqual(slot(0, 2));
  });

  it('keeps the column of the previous target in the gap', () => {
    expect(at(281, pointerFor(30), slot(0, 0))).toEqual(slot(0, 0));
    expect(at(281, pointerFor(30))).toEqual(slot(1, 0));
  });

  it('follows the scroll of a column and of the page', () => {
    const y = pointerFor(100);
    expect(at(100, y, null, { ...still, scrollTops: [96, 0, 0] })).toEqual(slot(0, 2));
    expect(at(100, y, null, { ...still, dy: 96 })).toEqual(slot(0, 0));
    const scrolled = layout();
    scrolled.columns[0]!.scrollTop = 96;
    expect(at(100, y, null, { ...still, scrollTops: [96, 0, 0] }, board(), scrolled)).toEqual(
      slot(0, 1),
    );
  });

  it('gives refused, strip and loading columns as a whole', () => {
    const y = pointerFor(100);
    expect(at(300, y, null, still, board(), layout(), new Set([1]))).toEqual({
      kind: 'refused',
      column: 1,
    });
    expect(at(590, y)).toEqual({ kind: 'strip', column: 2 });
    expect(at(590, y, null, still, board(), layout(), new Set([2]))).toEqual({
      kind: 'refused',
      column: 2,
    });
    const loading = layout();
    loading.columns[1] = dropColumn(1, 0, { kind: 'loading' });
    expect(at(300, y, null, still, board(), loading)).toEqual({ kind: 'column', column: 1 });
  });

  it('refuses a column whose key came before', () => {
    const twice = boardOf([column('a', 4), column('a', 0)]);
    expect(at(300, pointerFor(30), null, still, twice)).toEqual({ kind: 'refused', column: 1 });
  });

  it('takes a whole column on a sorted board, and nothing in the column of the card', () => {
    const sorted = board(true);
    expect(at(300, pointerFor(100), null, still, sorted)).toEqual({ kind: 'column', column: 1 });
    expect(at(100, pointerFor(100), null, still, sorted)).toBeNull();
    expect(at(590, pointerFor(100), null, still, sorted)).toEqual({ kind: 'strip', column: 2 });
  });
});

describe('targetMove', () => {
  const from = { column: 0, card: 1 };

  it('moves nothing for the old place, a refusal or no target', () => {
    expect(targetMove(board(), from, slot(0, 1))).toBeNull();
    expect(targetMove(board(), from, { kind: 'refused', column: 1 })).toBeNull();
    expect(targetMove(board(), from, null)).toBeNull();
  });

  it('counts the place without the card, which is never its own neighbour', () => {
    expect(targetMove(board(), from, slot(0, 3))).toEqual({
      card: 'a1',
      from: { column: 'a', index: 1 },
      to: { column: 'a', index: 3, after: 'a3', before: null },
    });
    expect(targetMove(board(), from, slot(0, 2))).toMatchObject({
      to: { index: 2, after: 'a2', before: 'a3' },
    });
    expect(targetMove(board(), from, slot(1, 1))).toMatchObject({
      to: { column: 'b', index: 1, after: 'b0', before: 'b1' },
    });
  });

  it('puts the card at 0 with no neighbours on a strip or a sorted column', () => {
    const top = { index: 0, after: null, before: null };
    expect(targetMove(board(), from, { kind: 'strip', column: 2 })).toMatchObject({
      to: { column: 'c', ...top },
    });
    expect(targetMove(board(true), from, { kind: 'column', column: 1 })).toMatchObject({
      to: { column: 'b', ...top },
    });
    expect(targetMove(board(true), from, { kind: 'column', column: 0 })).toBeNull();
  });
});

interface Box {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
}

/** jsdom lays nothing out: each element is given the numbers it is measured by. */
function place(element: Element, box: Box, numbers: Record<string, number> = {}) {
  const { left = 0, top = 0, width = 0, height = 0 } = box;
  element.getBoundingClientRect = () => new DOMRect(left, top, width, height);
  for (const [name, value] of Object.entries(numbers)) {
    Object.defineProperty(element, name, { configurable: true, value });
  }
}

describe('measureBoard', () => {
  it('reads the board once, and keeps the grab it is given', () => {
    const b = boardOf([
      column('a', 2),
      column('b', 0),
      column('c', 3, { collapsible: true, defaultCollapsed: true }),
      column('d', 0, { loading: true }),
    ]);
    const root = document.createElement('div');
    const items = '<li class="flg-kanban-card"></li><li class="flg-kanban-card"></li>';
    const open = (cards: string, empty = '') =>
      `<section class="flg-kanban-column"><header class="flg-kanban-column-head"></header>` +
      `<div class="flg-kanban-column-body">${empty}<ol class="flg-kanban-cards" ` +
      `style="row-gap: 8px">${cards}<li class="flg-kanban-slot"></li></ol></div></section>`;
    root.innerHTML =
      `<div class="flg-kanban-scroller">${open(items)}` +
      `${open('', '<div class="flg-kanban-empty"></div>')}` +
      `<section class="flg-kanban-column flg-kanban-strip"></section>` +
      `${open('<li class="flg-kanban-skeleton"></li>')}</div>`;
    const scroller = root.firstElementChild!;
    place(scroller, { left: 10, top: 20, width: 900, height: 600 }, { scrollLeft: 30 });
    const sections = Array.from(scroller.children);
    sections.forEach((section, i) => place(section, { left: 20 + i * 284, width: 272 }));
    for (const i of [0, 1, 3]) {
      const [head, body] = Array.from(sections[i]!.children) as [Element, Element];
      place(head, {}, { offsetHeight: 40 + i });
      place(
        body,
        { top: 70, height: 400 },
        { scrollTop: i * 5, scrollHeight: i === 0 ? 500 : 400, clientHeight: 400 },
      );
      place(body.querySelector('ol')!, { top: 75 + i }, { offsetTop: 150 });
    }
    place(sections[1]!.querySelector('.flg-kanban-empty')!, {}, { offsetTop: 62 });
    const [first, second] = Array.from(sections[0]!.querySelectorAll('li.flg-kanban-card'));
    place(first!, { width: 260 }, { offsetTop: 0, offsetHeight: 88 });
    place(second!, { width: 260 }, { offsetTop: 96, offsetHeight: 70 });

    const measured = measureBoard(root, b, { column: 0, card: 1 }, { x: 12, y: 34 });

    const shared = { headHeight: 40, bodyTop: 70, bodyBottom: 470, gap: 8, emptyTop: null };
    expect(measured).toEqual({
      box: { left: 10, top: 20, right: 910, bottom: 620 },
      scrollLeft: 30,
      columns: [
        {
          ...shared,
          index: 0,
          key: 'a',
          kind: 'open',
          left: 20,
          right: 292,
          listTop: 75,
          scrollTop: 0,
          overflows: true,
          cards: [
            { key: 'a0', top: 0, height: 88 },
            { key: 'a1', top: 96, height: 70 },
          ],
        },
        {
          ...shared,
          index: 1,
          key: 'b',
          kind: 'open',
          left: 304,
          right: 576,
          headHeight: 41,
          listTop: 76,
          scrollTop: 5,
          overflows: false,
          emptyTop: -88,
          cards: [],
        },
        {
          index: 2,
          key: 'c',
          kind: 'strip',
          left: 588,
          right: 860,
          headHeight: 0,
          bodyTop: 0,
          bodyBottom: 0,
          listTop: 0,
          scrollTop: 0,
          gap: 0,
          overflows: false,
          emptyTop: null,
          cards: [],
        },
        {
          ...shared,
          index: 3,
          key: 'd',
          kind: 'loading',
          left: 872,
          right: 1144,
          headHeight: 43,
          listTop: 78,
          scrollTop: 15,
          overflows: false,
          cards: [],
        },
      ],
      from: { column: 0, card: 1, height: 70, width: 260, grabX: 12, grabY: 34 },
      signature: layoutSignature(b),
    });
  });
});
