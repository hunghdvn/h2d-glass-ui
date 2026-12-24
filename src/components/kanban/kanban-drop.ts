import { cardItems, columnSections } from './kanban-dom';
import { moveTo } from './kanban-move';
import type { CardAt } from './kanban-move';
import { layoutSignature } from './kanban-structure';
import type { Board } from './kanban-structure';
import type { KanbanCardMove, KanbanKey } from './types';

/**
 * The geometry of a drag (spec §3.4). `measureBoard` reads the DOM once; everything else turns a
 * pointer position into a target from those numbers, with no layout reads.
 */

/** How far past a boundary the pointer goes before the slot moves over it, in px. */
export const SLOT_HYSTERESIS = 8;

export interface DropCard {
  key: KanbanKey;
  /** `offsetTop` in the `<ol>` of its column: the layout place, whatever its `transform`. */
  top: number;
  height: number;
}

export interface DropColumn {
  index: number;
  key: KanbanKey;
  kind: 'open' | 'strip' | 'loading';
  /** The sides of the column, client x at the measure. */
  left: number;
  right: number;
  /** `offsetHeight` of the head of the column: the top of its refusal layer. */
  headHeight: number;
  /** The box of the body of the column, client y at the measure. */
  bodyTop: number;
  bodyBottom: number;
  /** The top of the `<ol>`, client y at the measure. */
  listTop: number;
  scrollTop: number;
  gap: number;
  overflows: boolean;
  /** `offsetTop` of the empty cell less that of the `<ol>` after it; `null` with no such cell. */
  emptyTop: number | null;
  /** In DOM order, the dragged card included. */
  cards: DropCard[];
}

export interface DropLayout {
  /** The box of the row of columns, client at the measure. */
  box: { left: number; top: number; right: number; bottom: number };
  scrollLeft: number;
  columns: DropColumn[];
  /** The dragged card, and where the pointer holds it from its top left corner. */
  from: CardAt & { height: number; width: number; grabX: number; grabY: number };
  signature: string;
}

/** What has scrolled: the row and the columns now, and how far the board itself has moved. */
export interface DropScroll {
  scrollLeft: number;
  scrollTops: readonly number[];
  dx: number;
  dy: number;
}

export type DropTarget =
  | { kind: 'slot'; column: number; index: number }
  | { kind: 'column'; column: number }
  | { kind: 'strip'; column: number }
  | { kind: 'refused'; column: number };

/** The dragged card, as the column it comes from sees it. */
type Dragged = { card: number; height: number } | null;

function measureColumn(section: HTMLElement, board: Board, index: number): DropColumn {
  const column = board.columns[index]!;
  const { left, right } = section.getBoundingClientRect();
  const measured: DropColumn = {
    index,
    key: column.key,
    kind: column.collapsed ? 'strip' : column.loading ? 'loading' : 'open',
    left,
    right,
    headHeight: 0,
    bodyTop: 0,
    bodyBottom: 0,
    listTop: 0,
    scrollTop: 0,
    gap: 0,
    overflows: false,
    emptyTop: null,
    cards: [],
  };
  if (column.collapsed) return measured;

  const head = section.querySelector<HTMLElement>(':scope > .flg-kanban-column-head')!;
  const body = section.querySelector<HTMLElement>(':scope > .flg-kanban-column-body')!;
  const list = body.querySelector<HTMLElement>(':scope > ol.flg-kanban-cards')!;
  const empty = body.querySelector<HTMLElement>(':scope > .flg-kanban-empty');
  const box = body.getBoundingClientRect();
  measured.headHeight = head.offsetHeight;
  measured.bodyTop = box.top;
  measured.bodyBottom = box.bottom;
  measured.listTop = list.getBoundingClientRect().top;
  measured.scrollTop = body.scrollTop;
  measured.gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
  measured.overflows = body.scrollHeight > body.clientHeight;
  // The two are siblings, so their offsets count from the same element.
  measured.emptyTop = empty === null ? null : empty.offsetTop - list.offsetTop;
  measured.cards = cardItems(section).map((item, card) => ({
    key: column.cards[card]!.key,
    top: item.offsetTop,
    height: item.offsetHeight,
  }));
  return measured;
}

/**
 * Reads the board of `root` as it stands. `board` is what that DOM was rendered from, `from` the
 * place of the dragged card on it, and `grab` the offset of the pointer from the corner of the
 * card when the drag started (kept as it is when the board is measured again).
 */
export function measureBoard(
  root: HTMLElement,
  board: Board,
  from: CardAt,
  grab: { x: number; y: number },
): DropLayout {
  const scroller = root.querySelector<HTMLElement>(':scope > .flg-kanban-scroller')!;
  const { left, top, right, bottom } = scroller.getBoundingClientRect();
  const sections = columnSections(root);
  const item = cardItems(sections[from.column]!)[from.card]!;
  return {
    box: { left, top, right, bottom },
    scrollLeft: scroller.scrollLeft,
    columns: sections.map((section, index) => measureColumn(section, board, index)),
    from: {
      column: from.column,
      card: from.card,
      height: item.offsetHeight,
      width: item.getBoundingClientRect().width,
      grabX: grab.x,
      grabY: grab.y,
    },
    signature: layoutSignature(board),
  };
}

/**
 * The column under the pointer, or `null` outside the row of columns and after the last one. In
 * the gap between two columns, `current` holds if it is one of them, else the nearer one wins.
 */
export function columnAt(
  layout: DropLayout,
  scroll: DropScroll,
  x: number,
  y: number,
  current: number | null,
): number | null {
  const { box, columns } = layout;
  const { dx, dy } = scroll;
  if (x < box.left + dx || x > box.right + dx || y < box.top + dy || y > box.bottom + dy) {
    return null;
  }
  const shiftX = scroll.scrollLeft - layout.scrollLeft - dx;
  for (let i = 0; i < columns.length; i += 1) {
    const left = columns[i]!.left - shiftX;
    if (x < left) {
      if (i === 0) return 0;
      const before = columns[i - 1]!.right - shiftX;
      if (current === i - 1 || current === i) return current;
      return x - before <= left - x ? i - 1 : i;
    }
    if (x <= columns[i]!.right - shiftX) return i;
  }
  return null;
}

/** The cards of a column once the dragged one is out of it and those after it have moved up. */
function closedCards(column: DropColumn, dragged: Dragged): DropCard[] {
  if (dragged === null) return column.cards;
  const freed = dragged.height + column.gap;
  return column.cards
    .filter((_, i) => i !== dragged.card)
    .map((card, i) => (i < dragged.card ? card : { ...card, top: card.top - freed }));
}

/**
 * The place of the slot among the cards of `column` for a pointer at `y` of its list: the number
 * of cards whose middle is above it, in the closed layout, so an open slot moves no middle.
 * `current` holds for `SLOT_HYSTERESIS` px on either side of the middle that divides it from the
 * next place.
 */
export function slotAt(
  column: DropColumn,
  y: number,
  current: number | null,
  dragged: Dragged,
): number {
  const middles = closedCards(column, dragged).map((card) => card.top + card.height / 2);
  let place = 0;
  for (let lo = 0, hi = middles.length; lo < hi;) {
    const mid = (lo + hi) >> 1;
    if (middles[mid]! < y) {
      place = mid + 1;
      lo = mid + 1;
    } else hi = mid;
  }
  if (current !== null && Math.abs(place - current) === 1) {
    const between = middles[Math.min(place, current)]!;
    if (Math.abs(y - between) <= SLOT_HYSTERESIS) return current;
  }
  return place;
}

/** The top, in the list, of the slot at `index` of `column`. */
export function slotTop(column: DropColumn, index: number, dragged: Dragged): number {
  // An empty column: the slot covers the empty cell, which stands before the list.
  if (column.cards.length === 0) return column.emptyTop ?? 0;
  const cards = closedCards(column, dragged);
  const at = cards[index];
  if (at !== undefined) return at.top;
  const last = cards[cards.length - 1];
  return last === undefined ? 0 : last.top + last.height + column.gap;
}

/**
 * How far each card of each column moves for `target`, in DOM order. The column of the dragged
 * card closes over it; the column of a slot opens at it. With no target, or a column that refuses,
 * the slot is back at the old place, so nothing moves.
 */
export function shiftsFor(layout: DropLayout, target: DropTarget | null): number[][] {
  const { from } = layout;
  const slot =
    target === null || target.kind === 'refused'
      ? { column: from.column, index: from.card }
      : target.kind === 'slot'
        ? target
        : null;
  return layout.columns.map((column, c) => {
    const room = from.height + column.gap;
    return column.cards.map((_, i) => {
      const source = c === from.column;
      if (source && i === from.card) return 0;
      const after = source && i > from.card;
      const closed = after ? i - 1 : i;
      const opens = slot !== null && slot.column === c && closed >= slot.index;
      return (after ? -room : 0) + (opens ? room : 0);
    });
  });
}

/**
 * Where the card would land with the pointer at (`x`, `y`). `previous` is the target so far (the
 * hysteresis), `refused` the columns that `canMove` turned down.
 */
export function targetAt(
  board: Board,
  layout: DropLayout,
  scroll: DropScroll,
  x: number,
  y: number,
  previous: DropTarget | null,
  refused: ReadonlySet<number>,
): DropTarget | null {
  const index = columnAt(layout, scroll, x, y, previous?.column ?? null);
  if (index === null) return null;
  const column = layout.columns[index]!;
  const { from } = layout;
  if (refused.has(index) || board.columns[index]!.duplicate) {
    return { kind: 'refused', column: index };
  }
  if (column.kind === 'strip') return { kind: 'strip', column: index };
  if (column.kind === 'loading') return { kind: 'column', column: index };
  const own = index === from.column;
  if (board.sorted) return own ? null : { kind: 'column', column: index };
  // The middle of the floating card, from the top of the list as it stands now.
  const listTop = column.listTop - (scroll.scrollTops[index]! - column.scrollTop) + scroll.dy;
  const place = slotAt(
    column,
    y - from.grabY + from.height / 2 - listTop,
    previous?.kind === 'slot' && previous.column === index ? previous.index : null,
    own ? { card: from.card, height: from.height } : null,
  );
  return { kind: 'slot', column: index, index: place };
}

/** The move a drop on `target` asks for; `null` when it would change nothing or is not taken. */
export function targetMove(
  board: Board,
  from: CardAt,
  target: DropTarget | null,
): KanbanCardMove | null {
  if (target === null || target.kind === 'refused') return null;
  if (target.kind === 'slot') {
    if (target.column === from.column && target.index === from.card) return null;
    return moveTo(board, from, target.column, target.index);
  }
  return target.column === from.column ? null : moveTo(board, from, target.column, 0);
}
