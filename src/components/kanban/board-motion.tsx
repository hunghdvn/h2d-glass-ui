// How the cards of a board go to their new places when the keys, the move menu or the app moved
// them (spec phase 10 §3.6): those of one column slide, as the rows of every list do, and one that
// goes to another column flies there. The drag moves its card by itself (`use-kanban-drag.ts`), and
// nothing here moves until the card that was dropped has flown home.
import { Component } from 'react';
import type { ReactNode } from 'react';
import { zoomOf } from '../../internal/layout-scale';
import { isUnfit } from '../../internal/leaving';
import { enterRows, noteRows, restRows, rowsChanged, slideRows } from '../../internal/list-motion';
import type { NotedRows } from '../../internal/list-motion';
import { isCoveredByModal } from '../../internal/modal-stack';
import { msOf } from '../../internal/motion';
import {
  bodyOf,
  cardItems,
  columnSections,
  emptyCellOf,
  focusPointOf,
  listOf,
  scrollerOf,
} from './kanban-dom';
import { copyOf, drawCanvases, drawnItem, pageOf, show } from './kanban-drag-dom';
import type { Box } from './kanban-drag-dom';
import { placeOfCard } from './kanban-move';
import type { Board, BoardColumn } from './kanban-structure';
import type { KanbanKey } from './types';

/** More cards that cross, come or go at once are another view of the data, as after a filter. */
const MOST_CHANGES = 8;

/** No more cards than this move at once. */
const MOST_MOVING = 60;

/** How far around a copy its shadow and its ring are drawn, which nothing is to cut off. */
const ROUND = 24;

/** What is seen of the row of columns, in the window, and the CSS `zoom` that it is drawn at. */
interface View extends Box {
  zoom: number;
}

/** One end of a flight. */
interface End {
  /** Where the top left corner of the copy is, in the window. */
  x: number;
  y: number;
  /** The `clip-path` that cuts off the copy what is not seen of the card there. */
  clip: string | null;
  /** Whether anything of the card is seen there. */
  isSeen: boolean;
}

interface Flight {
  /** The card itself, `data-landing` while the copy flies to it. */
  item: HTMLElement;
  popover: HTMLElement;
  copy: HTMLElement;
  to: End;
  animation: Animation;
}

/** What a flight starts from, read before anything moves. */
interface Launch {
  item: HTMLElement;
  from: End;
  to: End;
  width: number;
}

/** What is written down of a column whose cards changed, as it was before the first change. */
interface NotedColumn {
  rows: NotedRows;
  /** The key of each row. */
  keys: Map<HTMLElement, KanbanKey>;
  /** Where its body was, and what was seen of the row of columns: what its cards were seen in. */
  body: DOMRect;
  view: View;
}

/** What is written down for changes that the cards have not moved for yet. */
interface Noted {
  /** The board before the first of them. */
  board: Board;
  timing: KeyframeAnimationOptions;
  /** The open columns whose cards changed. */
  columns: Map<HTMLElement, NotedColumn>;
  /** Where each card was seen that has left its column. */
  from: Map<KanbanKey, End>;
}

const isDrawn = (column: BoardColumn | undefined): column is BoardColumn =>
  !!column && !column.collapsed && !column.loading;

/** The same column on another board. */
const sameOn = (board: Board, column: BoardColumn | null) =>
  board.columns.find(({ reactKey }) => reactKey === column?.reactKey);

const hasSameCards = (one: BoardColumn, other: BoardColumn) =>
  one.cards.length === other.cards.length &&
  one.cards.every(({ reactKey }, at) => reactKey === other.cards[at]!.reactKey);

/**
 * In which column each card is, by its key; null for a key that two cards have. The board never
 * moves such a card, and which of them went where is anybody's guess: it is there, or gone, at
 * once.
 */
function columnsByCard(board: Board): Map<KanbanKey, BoardColumn | null> {
  const columns = new Map<KanbanKey, BoardColumn | null>();
  for (const column of board.columns) {
    for (const { key } of column.cards) columns.set(key, columns.has(key) ? null : column);
  }
  return columns;
}

/** What became of the cards between two boards. */
function changesBetween(before: Board, after: Board) {
  const was = columnsByCard(before);
  const now = columnsByCard(after);
  const crossed: KanbanKey[] = [];
  /** How many cards came or went. Those that take the place of a skeleton did not come. */
  let others = 0;
  for (const [key, column] of now) {
    const old = was.get(key);
    if (old && column && old.reactKey !== column.reactKey) crossed.push(key);
    else if (!was.has(key) && !sameOn(before, column)?.loading) others += 1;
  }
  for (const [key, column] of was) {
    if (!now.has(key) && !sameOn(after, column)?.loading) others += 1;
  }
  return { was, now, crossed, count: crossed.length + others };
}

/** How a card flies, as the theme of the board says. Null when nothing is to move. */
function timingOf(root: HTMLElement): KeyframeAnimationOptions | null {
  if (root.ownerDocument.visibilityState === 'hidden') return null;
  const theme = getComputedStyle(root);
  const duration = msOf(theme.getPropertyValue('--flg-duration-normal'));
  if (duration === 0 || typeof root.animate !== 'function') return null;
  const easing = theme.getPropertyValue('--flg-ease').trim() || 'ease';
  const timing: KeyframeAnimationOptions = { duration, easing, fill: 'forwards' };
  try {
    // What `animate` would throw for, as a curve that the engine cannot read.
    new KeyframeEffect(null, null, timing);
  } catch {
    return null;
  }
  return timing;
}

/** What is seen of the row of columns: what scrolls around the board can cut it, and the window. */
function viewOf(root: HTMLElement): View {
  const { area } = pageOf(root);
  const row = scrollerOf(root)!.getBoundingClientRect();
  return {
    left: Math.max(area.left, row.left),
    top: Math.max(area.top, row.top),
    right: Math.min(area.right, row.right),
    bottom: Math.min(area.bottom, row.bottom),
    zoom: zoomOf(root),
  };
}

/**
 * Where a flight starts or ends whose card is at `card`, in a column with this `body`. In the top
 * layer nothing cuts a copy, so it is cut here, just as the card is: it never lies over the head of
 * a column or outside the board, and nothing jumps when it lands. A card of which nothing is seen,
 * in a column that is scrolled away from it, comes from the edge that is the nearest to it, or goes
 * there.
 */
function endAt(card: DOMRect, body: DOMRect, view: View): End {
  let top = Math.max(body.top, view.top);
  let bottom = Math.min(body.bottom, view.bottom);
  const isSeen =
    card.bottom > top && card.top < bottom && card.right > view.left && card.left < view.right;
  // Nothing is seen of the column either.
  if (bottom <= top) ({ top, bottom } = view);
  const { left, right, zoom } = view;
  const x = isSeen ? card.left : Math.max(left, Math.min(card.left, right - card.width));
  const y = isSeen ? card.top : Math.max(top, Math.min(card.top, bottom - card.height));
  const cut = [top - y, x + card.width - right, y + card.height - bottom, left - x];
  const inset = cut.map((length) => `${Math.max(length / zoom, -ROUND)}px`).join(' ');
  return { x, y, clip: cut.some((length) => length > 0) ? `inset(${inset})` : null, isSeen };
}

/** Where a copy is on its way. */
function endOf(copy: HTMLElement): End {
  const { left: x, top: y } = copy.getBoundingClientRect();
  const { clipPath } = getComputedStyle(copy);
  return { x, y, clip: clipPath?.startsWith('inset') ? clipPath : null, isSeen: true };
}

/**
 * Whether a dialog lies over the board, or still fades there: a board that asks before it moves a
 * card closes its dialog in the same change. The copy would be drawn over it.
 */
function isCovered(root: HTMLElement): boolean {
  return (
    isCoveredByModal(root) ||
    root.ownerDocument.querySelector('.flg-dialog[data-flg-leaving]') !== null
  );
}

/**
 * Gives the copy what its card has by now and a copy does not keep, so that nothing changes when it
 * lands: the mark of a card just moved, and the handle and the ring of the one that has the focus,
 * which is on the card itself. They have names of their own here (kanban.css): whoever asks the
 * page for the card that has just moved gets one answer.
 */
function dress({ item, copy }: Flight): void {
  copy.toggleAttribute('data-marked', item.hasAttribute('data-moved'));
  if (item.contains(item.ownerDocument.activeElement)) {
    const isRinged = focusPointOf(item)?.matches(':focus-visible');
    copy.setAttribute('data-focus', isRinged ? 'visible' : '');
  } else copy.removeAttribute('data-focus');
}

interface BoardMotionProps {
  board: Board;
  /** The layout of `board` (`layoutSignature`): no card moves while this is the same. */
  when: string;
  root: () => HTMLElement | null;
  /** Whether a card is dragged, or flies home from where it was dropped. */
  busy: () => boolean;
  children: ReactNode;
}

/**
 * Goes around the columns of a board and moves its cards, in the rhythm of `ListMotion`: what is
 * there is written down right before React changes the DOM, the cards are in their places at once,
 * and they move a moment later, before the page is drawn. In between the board gives the focus to
 * the card that was moved and scrolls to it, where it stays.
 */
export class BoardMotion extends Component<BoardMotionProps> {
  /** Null when nothing is to move for the changes so far, and undefined when there were none. */
  private noted: Noted | null | undefined;
  /** As of the last change: React may have taken its own ref off while it is in a commit. */
  private root: HTMLElement | null = null;
  private readonly flights = new Map<KanbanKey, Flight>();

  /** Lands every card that flies, at once. Those that slide go on. */
  end(): void {
    for (const key of [...this.flights.keys()]) this.land(key);
  }

  /** Puts every card in its place: what is measured or scrolled to next is where it stays. */
  rest(): void {
    this.end();
    for (const section of this.root ? columnSections(this.root) : []) {
      restRows(cardItems(section));
    }
  }

  getSnapshotBeforeUpdate(before: BoardMotionProps): null {
    const { board, when, busy } = this.props;
    const isChanged = when !== before.when;
    this.root = this.props.root();
    if (!this.root) this.noted = undefined;
    // The drag may have shifted the cards, and may end in this very commit: these places say
    // nothing.
    else if (busy()) this.noted = isChanged || this.noted ? null : this.noted;
    else if (isChanged && this.noted !== null) this.note(this.root, before.board, board);
    return null;
  }

  componentDidUpdate(): void {
    const { noted } = this;
    if (noted === undefined) {
      for (const flight of this.flights.values()) dress(flight);
      return;
    }
    if (!noted) this.rest();
    else {
      for (const [section, { rows }] of noted.columns) {
        const items = cardItems(section);
        if (rowsChanged(rows, items)) restRows(items);
      }
    }
    // Not in the first microtask, but after those of this commit: when the dialog that asked closes
    // in it, the board gets the focus back in one of them (`followTo` in `use-card-focus.ts`).
    queueMicrotask(() => queueMicrotask(() => this.start()));
  }

  componentWillUnmount(): void {
    this.noted = undefined;
    this.end();
  }

  /** Writes down where the cards are that `after` has elsewhere, right before the DOM changes. */
  private note(root: HTMLElement, before: Board, after: Board): void {
    // A second change can come before the cards move for the first one, as from the state that a
    // layout effect sets. They move once, from where they were seen.
    const first = this.noted?.board ?? before;
    const { now, count } = changesBetween(first, after);
    const timing = this.noted?.timing ?? timingOf(root);
    if (!timing || count > MOST_CHANGES) {
      this.noted = null;
      return;
    }
    const noted = (this.noted ??= { board: first, timing, columns: new Map(), from: new Map() });
    const sections = columnSections(root);
    const view = viewOf(root);
    for (const [index, column] of before.columns.entries()) {
      const next = sameOn(after, column);
      const section = sections[index];
      if (!section || !isDrawn(column) || (isDrawn(next) && hasSameCards(column, next))) continue;
      const items = cardItems(section);
      const body = bodyOf(section)!.getBoundingClientRect();
      if (isDrawn(next) && !noted.columns.has(section)) {
        const rows = noteRows(listOf(section)!, items);
        const keys = new Map(items.map((item, at) => [item, column.cards[at]!.key]));
        if (rows) noted.columns.set(section, { rows, keys, body, view });
      }
      // An earlier change has put the cards of this column in their places, and the column may be
      // shorter since, or have scrolled: they were seen where that change found them.
      const seen = noted.columns.get(section);
      for (const [at, item] of items.entries()) {
        const { key } = column.cards[at]!;
        // One that is gone may be back in another column before the cards move. Not so with all
        // those that a skeleton takes the place of.
        const isLeaving = now.has(key) ? sameOn(after, now.get(key)!) !== next : !next?.loading;
        if (!isLeaving || noted.from.has(key)) continue;
        const place = seen?.rows.places.get(item) ?? item.getBoundingClientRect();
        noted.from.set(key, endAt(place, seen?.body ?? body, seen?.view ?? view));
      }
    }
  }

  /** Moves the cards from where they were seen to where they are. */
  private start(): void {
    const { noted, root } = this;
    this.noted = undefined;
    if (!noted || !root) return;
    const { board, busy } = this.props;
    if (busy()) {
      this.rest();
      return;
    }
    const changes = changesBetween(noted.board, board);
    const { was, now } = changes;
    const sections = columnSections(root);
    const bodies = sections.map((section) => bodyOf(section)?.getBoundingClientRect());
    const view = viewOf(root);
    // Everything of the flights is read before the first card moves.
    const due = this.aim(root, noted, changes, bodies, view);

    let room = MOST_MOVING - this.flights.size - due.size;
    for (const [index, column] of board.columns.entries()) {
      const section = sections[index];
      if (!section || !isDrawn(column)) continue;
      const items = cardItems(section);
      const keyOf = (item: HTMLElement) => column.cards[items.indexOf(item)]!.key;
      const isSeen = (place: DOMRect) => endAt(place, bodies[index]!, view).isSeen;
      const { rows, keys } = noted.columns.get(section) ?? {};
      if (rows && keys && rowsChanged(rows, items)) {
        slideRows(rows, items, {
          starts: (from, to) => {
            // A column with no card left shows a cell in the place of its cards, over the list,
            // which the cards that fade went down with.
            const cell = emptyCellOf(section);
            const down = cell
              ? rows.list.getBoundingClientRect().y - cell.getBoundingClientRect().y
              : 0;
            for (const place of from.values()) place.y -= down;
            for (const [item, place] of to) {
              const old = from.get(item);
              if (!old || !(isSeen(old) || isSeen(place))) continue;
              if (Math.hypot(old.x - place.x, old.y - place.y) < 0.5) continue;
              if (room > 0) room -= 1;
              else from.set(item, place);
            }
          },
          // A card that is in another column now is gone from this one at once.
          leaves: (item) => !!was.get(keys.get(item)!) && !now.has(keys.get(item)!),
          enters: (item) =>
            !due.get(keyOf(item)) && was.get(keyOf(item)) !== null && !!now.get(keyOf(item)),
        });
      }
      const before = sameOn(noted.board, column);
      if (before?.loading && !before.collapsed) {
        const come = items.filter(
          (item) => !due.get(keyOf(item)) && isSeen(item.getBoundingClientRect()),
        );
        enterRows(listOf(section)!, come.slice(0, room));
        room -= Math.min(room, come.length);
      }
    }
    for (const [key, launch] of due) {
      this.land(key);
      if (launch) this.fly(root, key, launch, noted.timing, view.zoom);
    }
    // The cards under the copies are in their places: that is where the next change looks for them.
    restRows([...this.flights.values()].map(({ item }) => item));
  }

  /**
   * What starts to fly, of the cards that fly already and those that are in another column now:
   * from where to where, or null for a flight that only ends. One that goes to the right place
   * flies on, and is left out.
   */
  private aim(
    root: HTMLElement,
    noted: Noted,
    { now, crossed }: ReturnType<typeof changesBetween>,
    bodies: readonly (DOMRect | undefined)[],
    view: View,
  ): Map<KanbanKey, Launch | null> {
    const { board } = this.props;
    const covered = isCovered(root);
    const due = new Map<KanbanKey, Launch | null>();
    for (const key of new Set([...this.flights.keys(), ...crossed])) {
      const flight = this.flights.get(key);
      const at = now.get(key) ? placeOfCard(board, key) : null;
      const item = at ? drawnItem(root, board, at) : undefined;
      const from = flight ? endOf(flight.copy) : noted.from.get(key);
      due.set(key, null);
      if (!at || !item || !from) continue;
      const box = item.getBoundingClientRect();
      const to = endAt(box, bodies[at.column]!, view);
      if (flight?.item === item && Math.hypot(flight.to.x - to.x, flight.to.y - to.y) < 0.5) {
        due.delete(key);
        dress(flight);
      } else if (
        !covered &&
        (from.isSeen || to.isSeen) &&
        // Its copy would load a page or a film again, or run code of the app a second time.
        ![...item.querySelectorAll('*')].some(isUnfit) &&
        this.flights.size + due.size <= MOST_MOVING
      ) {
        due.set(key, { item, from, to, width: box.width });
      }
    }
    return due;
  }

  /** Lets a copy of a card fly to it, in the top layer, where nothing of the board cuts it. */
  private fly(
    root: HTMLElement,
    key: KanbanKey,
    { item, from, to, width }: Launch,
    timing: KeyframeAnimationOptions,
    zoom: number,
  ): void {
    const popover = root.ownerDocument.createElement('div');
    popover.className = 'flg-kanban-drag';
    popover.setAttribute('popover', 'manual');
    popover.setAttribute('data-flg-leaving', '');
    popover.setAttribute('aria-hidden', 'true');
    popover.setAttribute('inert', '');
    const copy = copyOf(item, width / zoom);
    // It is not held up, as the card is that is dragged: it looks as the card does where it lies.
    copy.removeAttribute('data-floating');
    popover.append(copy);
    root.append(popover);
    show(popover);
    const frameOf = ({ x, y, clip }: End): Keyframe => ({
      translate: `${x / zoom}px ${y / zoom}px`,
      // Only where there is something to cut: this alone is work for the main thread.
      ...((from.clip || to.clip) && { clipPath: clip ?? `inset(-${ROUND}px)` }),
    });
    const animation = copy.animate([frameOf(from), frameOf(to)], timing);
    const flight: Flight = { item, popover, copy, to, animation };
    item.setAttribute('data-landing', '');
    dress(flight);
    this.flights.set(key, flight);
    if (item.querySelector('canvas')) {
      // The card is new in its column: the app may draw in it only after this, and go on for a while.
      const draw = () => {
        if (this.flights.get(key) !== flight) return;
        drawCanvases(item, copy);
        requestAnimationFrame(draw);
      };
      requestAnimationFrame(draw);
    }
    animation.finished.then(
      () => {
        if (this.flights.get(key) === flight) this.land(key);
      },
      // Cut short: `land` has done it all.
      () => {},
    );
  }

  private land(key: KanbanKey): void {
    const flight = this.flights.get(key);
    if (!flight) return;
    this.flights.delete(key);
    flight.animation.cancel();
    flight.item.removeAttribute('data-landing');
    flight.popover.remove();
  }

  render(): ReactNode {
    return this.props.children;
  }
}
