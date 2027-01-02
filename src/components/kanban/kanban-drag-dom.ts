import { createAutoScroll } from '../../internal/auto-scroll';
import type { AutoScroll } from '../../internal/auto-scroll';
import { msOf } from '../../internal/motion';
import {
  bodyOf,
  cardItems,
  columnSections,
  itemAt,
  listOf,
  refusalLabelOf,
  scrollerOf,
  slotOf,
} from './kanban-dom';
import { measureBoard, shiftsFor, slotTop, targetAt } from './kanban-drop';
import type { DropLayout, DropScroll, DropTarget } from './kanban-drop';
import { placeOfCard } from './kanban-move';
import type { Ask, CardAt } from './kanban-move';
import type { Board } from './kanban-structure';
import type { KanbanLabels } from './labels';
import type { KanbanKey } from './types';

/**
 * The DOM side of the drag of a card (spec §3.4): what a measure reads, the floating copy, what a
 * target writes and every end takes off, the scrollers, and the flight back to place. No React:
 * `use-kanban-drag.ts` owns when.
 */

/** A box in the client coordinates of the viewport. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const moved = (box: Box, dx: number, dy: number): Box => ({
  left: box.left + dx,
  top: box.top + dy,
  right: box.right + dx,
  bottom: box.bottom + dy,
});

const within = (value: number, start: number, end: number) => Math.min(Math.max(value, start), end);

/**
 * The part of `box` inside `view`. A box wholly outside collapses onto the edge of `view` it is
 * past, so that a pointer still scrolls towards it.
 */
const clipped = (box: Box, view: Box): Box => ({
  left: within(box.left, view.left, view.right),
  top: within(box.top, view.top, view.bottom),
  right: within(box.right, view.left, view.right),
  bottom: within(box.bottom, view.top, view.bottom),
});

/** The attribute of `<html>` that gives the whole page the cursor of a drag. */
export const CURSOR = 'data-flg-kanban-cursor';
const SHIFT = '--flg-kanban-shift';
const HEAD_HEIGHT = '--flg-kanban-head-height';
const ROOM = '--flg-kanban-room';
/**
 * What the copy of a card keeps of no element: no id, no stop for Tab, nothing it names, no `name`
 * or `form` of a control, so that no radio of the copy joins a group of the page (a checked one put
 * on the page would uncheck the card's own), and no mark of a card just moved, which fades from the
 * card but would stay on a still picture of it.
 */
const STRIPPED = [
  'id',
  'tabindex',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-expanded',
  'name',
  'form',
  'data-moved',
];

/** The board as one measure read it (spec §3.4 "Đo"). */
export interface Measure {
  /** The board the DOM that was read was rendered from. */
  board: Board;
  /** The place of the dragged card on it. */
  at: CardAt;
  layout: DropLayout;
  /** The box of the root at the measure: how far the board has moved since is `dx`, `dy`. */
  origin: { left: number; top: number };
  scroll: DropScroll;
  scroller: HTMLElement;
  sections: HTMLElement[];
  /** The body of each column; `null` for a strip. */
  bodies: Array<HTMLElement | null>;
  /** The `<li>` of each card of each column, in the order of the layout. */
  items: HTMLElement[][];
  /** The `<li>` of the dragged card. */
  source: HTMLElement;
  /** The lists that have room for the card at their end (`makeRoom`), which every end takes off. */
  room: HTMLElement[];
  /** The columns that refuse the card, with the reason (`''` for none of the app's). */
  refused: Map<number, string>;
  refusing: ReadonlySet<number>;
}

/** A drag from the threshold to its end. */
export interface Session extends Measure {
  /** The dragged card, found again by this after the app changed the layout. */
  key: KanbanKey;
  root: HTMLElement;
  doc: Document;
  popover: HTMLElement;
  /** The copy of the card in the popover: a still picture of it at the start. */
  clone: HTMLElement;
  /** Where the pointer holds the card from its top left corner, as at the start. */
  grab: { x: number; y: number };
  /** `canMove`'s answers by the key of the column: each column is asked once. */
  answers: Map<KanbanKey, true | string>;
  /** The pointer's last place. */
  x: number;
  y: number;
  /** The `translate` of the copy, as last written: where its flight starts. */
  translate: string;
  /** The row of columns, which scrolls sideways all through the drag. */
  row: AutoScroll;
  /** The box around the board that scrolls up and down, or the page: found at the start. */
  page: AutoScroll;
  /**
   * Where the board can be seen, from the start: the viewport, or the part of it that the box
   * around the board that scrolls takes. Every zone is clipped to it, so that none is out of reach.
   */
  visible: Box;
  /**
   * The one that scrolls up and down now: the body of the target column (`column`) when it
   * overflows, else `page` (`column` is `null`).
   */
  vertical: { column: number | null; scroll: AutoScroll };
  /** The target drawn now; nothing is drawn after a measure, until the next look. */
  target: DropTarget | null;
  drawn: boolean;
  /** What the drag wrote, so that every end takes it off. */
  shifted: Map<HTMLElement, number>;
  slot: HTMLElement | null;
  lit: HTMLElement | null;
  labelled: HTMLElement[];
  /** A measure that waits for the next frame. */
  frame: number | null;
  onScroll: () => void;
  /** Watches the lists of the measured columns for a change of size (`watchLists`). */
  watch: ResizeObserver | null;
}

/**
 * Watches the lists of the measured columns while the drag lasts, and calls `changed` when one
 * changes size: a card that grows or shrinks (an update from the server, an image that loads) moves
 * the places the measure read, with no change of the layout's signature and maybe no commit. What
 * the drag writes changes no list's content box: the room is padding, the shifts are transforms,
 * the slot is absolute. The first notice, of the sizes at the start, is no change. A measure
 * watches its own lists, so this is called again after each. Nothing without `ResizeObserver`.
 */
export function watchLists(s: Session, changed: () => void): void {
  s.watch?.disconnect();
  s.watch = null;
  if (typeof ResizeObserver !== 'function') return;
  let first = true;
  const watch = new ResizeObserver(() => {
    if (first) first = false;
    else changed();
  });
  for (const body of s.bodies) {
    const list = body?.querySelector(':scope > ol.flg-kanban-cards');
    if (list) watch.observe(list);
  }
  s.watch = watch;
}

/** The `<li>` of the card at `at` on `board`, or nothing when its column does not draw it. */
export function drawnItem(root: HTMLElement, board: Board, at: CardAt): HTMLElement | undefined {
  const column = board.columns[at.column];
  return column && !column.collapsed && !column.loading ? itemAt(root, at) : undefined;
}

/** Whether the card with the key `key` can be dragged on `board`, and where it is. */
export function placeToDrag(root: HTMLElement, board: Board, key: KanbanKey): CardAt | null {
  const at = board.movable ? placeOfCard(board, key) : null;
  const card = at && board.columns[at.column]!.cards[at.card]!;
  return at && card?.movable && drawnItem(root, board, at) ? at : null;
}

/**
 * Gives each open column of a board that orders its cards by hand, but the column of the dragged
 * card `source`, room for one more card at the end of its list (spec §3.4 "Khe"): the height of
 * the card and the gap of the list, in `--flg-kanban-room`, which the list takes as padding at its
 * end. A slot at the end of that column, and its cards that move down for a slot, then stay inside
 * it: a column with less room to spare grows by the difference, or overflows in a board with a
 * height. The card's own column has its place already; a strip, a loading column and a sorted
 * board open no slot. A list of `before` left out loses its room. Everything is read before
 * anything is written, so the measure that follows lays the board out once.
 */
function makeRoom(
  root: HTMLElement,
  board: Board,
  at: CardAt,
  source: HTMLElement,
  before: readonly HTMLElement[],
): HTMLElement[] {
  const rooms: Array<[HTMLElement, string]> = [];
  if (!board.sorted) {
    const height = source.offsetHeight;
    columnSections(root).forEach((section, index) => {
      const column = board.columns[index];
      const list =
        index === at.column || !column || column.collapsed || column.loading
          ? null
          : listOf(section);
      const gap = list ? Number.parseFloat(getComputedStyle(list).rowGap) || 0 : 0;
      if (list) rooms.push([list, `${height + gap}px`]);
    });
  }
  const lists = rooms.map(([list]) => list);
  for (const list of before) if (!lists.includes(list)) list.style.removeProperty(ROOM);
  for (const [list, room] of rooms) list.style.setProperty(ROOM, room);
  return lists;
}

/**
 * Reads the board of `root`, rendered from `board`, with the card at `at` dragged and held at
 * `grab`, once the other columns have room for the card at their end (`makeRoom`, in place of the
 * room of a measure before, `room`). Each column but the card's own says whether it takes the
 * card: from `answers` when it was asked before, else from `ask` (once, kept in `answers`); a
 * duplicate column never takes it and is never asked. The only layout reads of a drag but the box
 * of the root after a scroll.
 */
export function measure(
  root: HTMLElement,
  board: Board,
  at: CardAt,
  grab: { x: number; y: number },
  answers: Map<KanbanKey, true | string>,
  ask: Ask,
  room: readonly HTMLElement[] = [],
): Measure | null {
  const source = drawnItem(root, board, at);
  const scroller = scrollerOf(root);
  if (!source || !scroller) return null;
  const roomed = makeRoom(root, board, at, source, room);
  const layout = measureBoard(root, board, at, grab);
  const { left, top } = root.getBoundingClientRect();
  const sections = columnSections(root);
  const from = board.columns[at.column]!;
  const card = from.cards[at.card]!;
  const refused = new Map<number, string>();
  board.columns.forEach((column, index) => {
    if (index === at.column) return;
    let answer: true | string = '';
    if (!column.duplicate) {
      answer = answers.get(column.key) ?? ask(card, from, column);
      answers.set(column.key, answer);
    }
    if (answer !== true) refused.set(index, answer);
  });
  return {
    board,
    at,
    layout,
    origin: { left, top },
    scroll: {
      scrollLeft: layout.scrollLeft,
      scrollTops: layout.columns.map((column) => column.scrollTop),
      dx: 0,
      dy: 0,
    },
    scroller,
    sections,
    bodies: layout.columns.map((column, i) =>
      column.kind === 'strip' ? null : bodyOf(sections[i]!),
    ),
    items: layout.columns.map((column, i) =>
      column.kind === 'open' ? cardItems(sections[i]!) : [],
    ),
    source,
    room: roomed,
    refused,
    refusing: new Set(refused.keys()),
  };
}

/** Draws in the copy of a card what its canvases show by now, which a browser does not copy. */
export function drawCanvases(item: HTMLElement, copy: HTMLElement): void {
  const twins = copy.querySelectorAll('canvas');
  const canvases = [...item.querySelectorAll('canvas')].filter(
    (one) => !one.closest('[data-flg-leaving]'),
  );
  for (const [at, canvas] of canvases.entries()) {
    const twin = twins[at];
    // The copy has none for one that came since, and nothing can be drawn from one with no size.
    if (!twin || canvas.width === 0 || canvas.height === 0) continue;
    // This empties it as well.
    twin.width = canvas.width;
    twin.height = canvas.height;
    twin.getContext('2d')?.drawImage(canvas, 0, 0);
  }
}

/** The copy of a card that floats under the pointer (Claude chốt 10), or flies to another column. */
export function copyOf(item: HTMLElement, width: number): HTMLElement {
  const clone = item.cloneNode(true) as HTMLElement;
  // An overlay in the card that has just closed still fades (internal/leaving.ts). Here it would stay.
  for (const fading of clone.querySelectorAll('[data-flg-leaving]')) fading.remove();
  for (const element of [clone, ...Array.from(clone.querySelectorAll('*'))]) {
    for (const name of STRIPPED) element.removeAttribute(name);
  }
  drawCanvases(item, clone);
  clone.style.removeProperty(SHIFT);
  clone.setAttribute('data-floating', '');
  clone.style.width = `${width}px`;
  return clone;
}

export function show(popover: HTMLElement): void {
  if (typeof popover.showPopover !== 'function') return;
  try {
    popover.showPopover();
  } catch {
    // Not connected, or open already: it is a plain box on the page then.
  }
}

/** A scroller that never scrolls: the page of a board that does not move with the page. */
export const STILL: AutoScroll = { update() {}, stop() {} };

/**
 * What scrolls the board up and down when the target column does not (spec §3.4 "Tự cuộn"): the
 * nearest box around it whose `overflow-y` scrolls and that overflows, with the part of its box in
 * the viewport, else the page (`document.scrollingElement`) with the viewport. Read once, when a
 * drag starts. The search stops below `<body>`: what scrolls the page is `scrollingElement`.
 *
 * Nothing (`element` is `null`) when the page does not carry the board: a board fixed to the
 * viewport, or a box fixed to the viewport around it (a modal Dialog, in the top layer, is one),
 * or a page whose scroll is locked (`overflow: hidden` on `<html>`, or on `<body>` when `<html>`
 * lets it through to the viewport). A script could still scroll that page, under a board that
 * would not move.
 */
export function pageOf(root: HTMLElement): { element: HTMLElement | null; area: Box } {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const viewport = {
    left: 0,
    top: 0,
    right: view?.innerWidth ?? 0,
    bottom: view?.innerHeight ?? 0,
  };
  // The root itself is only asked whether it is fixed: what scrolls inside it is the row.
  if (getComputedStyle(root).position === 'fixed') return { element: null, area: viewport };
  for (
    let element = root.parentElement;
    element && element !== doc.body && element !== doc.documentElement;
    element = element.parentElement
  ) {
    const { overflowY, position } = getComputedStyle(element);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight
    ) {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { element, area: clipped({ left, top, right, bottom }, viewport) };
    }
    if (position === 'fixed') return { element: null, area: viewport };
  }
  const html = doc.documentElement;
  let overflow = getComputedStyle(html).overflowY;
  if (overflow === 'visible' && doc.body) overflow = getComputedStyle(doc.body).overflowY;
  if (overflow === 'hidden' || overflow === 'clip') return { element: null, area: viewport };
  return {
    // jsdom has no `scrollingElement`; in a browser it is `<html>`, or `<body>` in quirks mode.
    element: (doc.scrollingElement ?? html) as HTMLElement,
    area: viewport,
  };
}

/** The visible box of the row of columns now: as measured, moved with the board, clipped. */
export function rowArea(s: Session): Box {
  return clipped(moved(s.layout.box, s.scroll.dx, s.scroll.dy), s.visible);
}

// What a scroller says it scrolled is counted with no layout read (the `scroll` event that follows
// reads the true numbers), then the pointer's last place is looked at again.

/** The row scrolled sideways by `dx`. */
export function scrolledRow(s: Session, dx: number): void {
  s.scroll = { ...s.scroll, scrollLeft: s.scroll.scrollLeft + dx };
  aim(s);
}

/** The page, or a box around the board, scrolled down by `dy`: the board moved up by as much. */
export function scrolledPage(s: Session, dy: number): void {
  s.scroll = { ...s.scroll, dy: s.scroll.dy - dy };
  aim(s);
}

/**
 * The scroller of the body of the column at `index`, from its box at the measure, clipped to where
 * the board can be seen: a body that runs past the bottom of the viewport scrolls from there.
 */
function bodyScroller(s: Session, index: number): AutoScroll {
  const column = s.layout.columns[index]!;
  const body = {
    left: column.left,
    top: column.bodyTop,
    right: column.right,
    bottom: column.bodyBottom,
  };
  return createAutoScroll(s.bodies[index]!, {
    axis: 'y',
    // The row scrolls the column sideways; the board moving moves it both ways.
    area: () =>
      clipped(
        moved(body, s.scroll.dx - (s.scroll.scrollLeft - s.layout.scrollLeft), s.scroll.dy),
        s.visible,
      ),
    onScroll: (_dx, dy) => {
      const scrollTops = s.scroll.scrollTops.slice();
      scrollTops[index] = scrollTops[index]! + dy;
      s.scroll = { ...s.scroll, scrollTops };
      aim(s);
    },
  });
}

/**
 * Gives the vertical scroll to the body of the target column when it overflows, else to the page
 * (spec §3.4 "Tự cuộn"): the scroller before stops, and the next one is told where the pointer
 * is. Never the scroller whose frame is running: it is the one that stops.
 */
function steer(s: Session): void {
  const { target } = s;
  const column =
    target !== null && s.layout.columns[target.column]!.overflows ? target.column : null;
  if (column === s.vertical.column) return;
  s.vertical.scroll.stop();
  s.vertical = { column, scroll: column === null ? s.page : bodyScroller(s, column) };
  s.vertical.scroll.update(s.x, s.y);
}

/**
 * After a measure: the scroller of a body was made from the old numbers, so the page takes the
 * vertical scroll over until the next look gives it back.
 */
export function unsteer(s: Session): void {
  if (s.vertical.column === null) return;
  s.vertical.scroll.stop();
  s.vertical = { column: null, scroll: s.page };
  s.page.update(s.x, s.y);
}

function hide(popover: HTMLElement): void {
  if (typeof popover.hidePopover !== 'function') return;
  try {
    popover.hidePopover();
  } catch {
    // Gone with its board, or closed already.
  }
}

/** Takes the reasons of the refusing columns off their layers. */
function unlabel(s: Session): void {
  for (const section of s.labelled) {
    section.style.removeProperty(HEAD_HEIGHT);
    refusalLabelOf(section)?.removeAttribute('data-reason');
  }
  s.labelled = [];
}

/**
 * Writes the reason of each open column that refuses the card on its layer, and where the layer
 * starts (below the head of the column), once per measure: the layer shows when the column is the
 * target, by CSS.
 */
export function label(s: Session, labels: KanbanLabels): void {
  unlabel(s);
  for (const [index, reason] of s.refused) {
    const section = s.sections[index]!;
    const layer = s.layout.columns[index]!.kind === 'strip' ? null : refusalLabelOf(section);
    if (!layer) continue;
    layer.setAttribute('data-reason', reason || labels.cannotDrop);
    section.style.setProperty(HEAD_HEIGHT, `${s.layout.columns[index]!.headHeight}px`);
    s.labelled.push(section);
  }
}

function clearSlot(slot: HTMLElement): void {
  slot.removeAttribute('data-active');
  slot.style.removeProperty('top');
  slot.style.removeProperty('height');
}

const sameTarget = (a: DropTarget | null, b: DropTarget | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.kind === b.kind &&
    a.column === b.column &&
    (a.kind !== 'slot' || a.index === (b as typeof a).index));

/**
 * Draws `target` by writing to the DOM alone (spec §3.4 "Vẽ một đích", §3.12): the shift of each
 * card whose shift changes, the slot, the column that is the target, the cursor of the page. With
 * no target, or one that refuses, the slot is back at the card's old place and no card moves.
 */
function draw(s: Session, target: DropTarget | null): void {
  const { layout } = s;
  const { from } = layout;
  const next = new Map<HTMLElement, number>();
  shiftsFor(layout, target).forEach((column, c) => {
    column.forEach((shift, i) => {
      const item = s.items[c]?.[i];
      if (item && shift !== 0) next.set(item, shift);
    });
  });
  for (const [item, shift] of next) {
    if (s.shifted.get(item) !== shift) item.style.setProperty(SHIFT, `${shift}px`);
  }
  for (const item of s.shifted.keys()) {
    if (!next.has(item)) item.style.removeProperty(SHIFT);
  }
  s.shifted = next;

  const place =
    target === null || target.kind === 'refused'
      ? { column: from.column, index: from.card }
      : target.kind === 'slot'
        ? target
        : null;
  const slot = place ? slotOf(s.sections[place.column]!) : null;
  if (s.slot && s.slot !== slot) clearSlot(s.slot);
  if (slot && place) {
    const own = place.column === from.column;
    const top = slotTop(
      layout.columns[place.column]!,
      place.index,
      own ? { card: from.card, height: from.height } : null,
    );
    slot.setAttribute('data-active', '');
    slot.style.top = `${top}px`;
    slot.style.height = `${from.height}px`;
  }
  s.slot = slot;

  const lit = target ? s.sections[target.column]! : null;
  if (s.lit && s.lit !== lit) s.lit.removeAttribute('data-drop');
  if (lit && target)
    lit.setAttribute('data-drop', target.kind === 'refused' ? 'refused' : 'target');
  s.lit = lit;
  s.doc.documentElement.setAttribute(
    CURSOR,
    target?.kind === 'refused' ? 'not-allowed' : 'grabbing',
  );
}

/**
 * Works out the target at the pointer's last place, and when it changed draws it and gives the
 * vertical scroll to what scrolls under it.
 */
export function aim(s: Session): void {
  const target = targetAt(s.board, s.layout, s.scroll, s.x, s.y, s.target, s.refusing);
  if (s.drawn && sameTarget(target, s.target)) return;
  s.target = target;
  s.drawn = true;
  draw(s, target);
  steer(s);
}

/**
 * Takes off everything a drag set: the scrollers, the shifts, the room at the end of the columns,
 * the slot, the lit column, the reasons, the source's mark, the cursor of the page, the scroll
 * listener, a measure that waits. The floating card goes too, unless it is `landing`: then it
 * stays for its flight, which reads where the card is once the room has gone.
 */
export function teardown(s: Session, landing: boolean): void {
  s.watch?.disconnect();
  s.watch = null;
  s.row.stop();
  s.vertical.scroll.stop();
  s.page.stop();
  if (s.frame !== null) cancelAnimationFrame(s.frame);
  s.frame = null;
  s.doc.removeEventListener('scroll', s.onScroll, true);
  for (const item of s.shifted.keys()) item.style.removeProperty(SHIFT);
  s.shifted.clear();
  for (const list of s.room) list.style.removeProperty(ROOM);
  s.room = [];
  if (s.slot) clearSlot(s.slot);
  s.slot = null;
  s.lit?.removeAttribute('data-drop');
  s.lit = null;
  unlabel(s);
  s.source.removeAttribute('data-dragging-source');
  s.doc.documentElement.removeAttribute(CURSOR);
  if (landing) return;
  s.popover.replaceChildren();
  hide(s.popover);
}

/** The floating card on its way back to the place of its card, after a drag (`landing`). */
export interface Flight {
  root: HTMLElement;
  popover: HTMLElement;
  /** The copy of the card, in the popover. */
  clone: HTMLElement;
  /** The card it lands on, found by its key on the board of the commit that ended the drag. */
  key: KanbanKey;
  /** Where the copy stood when the drag ended, or when the flight turned: its start. */
  from: string;
  /** The tilt it starts from when it turned; null for the tilt CSS gives the copy. */
  rotate: string | null;
  /** Until that commit, which starts the flight. */
  waiting: boolean;
  /** The real card under the flight, `data-landing` until it lands, and its place on the board. */
  item: HTMLElement | null;
  at: CardAt | null;
  animation: Animation | null;
}

/**
 * Starts the flight of the copy to the card with its key on `board`, in the layout effect of the
 * commit that ended the drag (Claude chốt 13), or of a later one that turned it (`turn`): from
 * where it was let go, tilted as CSS tilts it (or from where it turned, as tilted then),
 * to the box of the real card, straight, in `--flg-duration-normal` with `--flg-ease` of the
 * board. The real card is `data-landing` until it lands. Nothing flies at 0ms (reduced motion),
 * with no card drawn to land on (its column is collapsed or loading), on a board that stopped
 * moving cards in that commit (its popover went), or with no Web Animations: then `null`, and the
 * copy should go at once.
 */
export function launch(f: Flight, board: Board): Animation | null {
  if (!board.movable) return null;
  const at = placeOfCard(board, f.key);
  const item = at ? drawnItem(f.root, board, at) : undefined;
  if (!item || typeof f.clone.animate !== 'function') return null;
  const theme = getComputedStyle(f.root);
  const duration = msOf(theme.getPropertyValue('--flg-duration-normal'));
  if (duration === 0) return null;
  const easing = theme.getPropertyValue('--flg-ease').trim() || 'ease';
  // `none` in forced colours and under reduced motion.
  const rotate = f.rotate ?? (getComputedStyle(f.clone).rotate || 'none');
  const { left, top } = item.getBoundingClientRect();
  try {
    f.animation = f.clone.animate(
      [
        { translate: f.from, rotate },
        { translate: `${left}px ${top}px`, rotate: '0deg' },
      ],
      { duration, easing, fill: 'forwards' },
    );
  } catch {
    // An easing the engine cannot read.
    return null;
  }
  item.setAttribute('data-landing', '');
  f.item = item;
  f.at = at;
  return f.animation;
}

/**
 * Whether a flight under way still flies to its card: the app may draw the card at another place
 * in a later commit (an answer after a `startTransition`, an `await` or a timer), take it away, or
 * stop moving cards.
 */
export function onCourse(f: Flight, board: Board): boolean {
  if (!board.movable || !f.item || !f.at) return false;
  const at = placeOfCard(board, f.key);
  return (
    at !== null &&
    at.column === f.at.column &&
    at.card === f.at.card &&
    drawnItem(f.root, board, at) === f.item
  );
}

/**
 * Turns a flight that is off course back to waiting, from where the copy is now and as tilted:
 * the commit that found it so starts it again (`launch`) to the card's new place, or ends it.
 * The card it was flying to shows again.
 */
export function turn(f: Flight): void {
  // Read before the animation goes, which holds the copy there.
  const now = getComputedStyle(f.clone);
  f.from = now.translate || f.from;
  f.rotate = now.rotate || null;
  const { animation } = f;
  f.animation = null;
  animation?.cancel();
  f.item?.removeAttribute('data-landing');
  f.item = null;
  f.at = null;
  f.waiting = true;
}

/**
 * Ends a flight: one under way stops where it is (its `finished` rejects), the copy goes and the
 * real card shows.
 */
export function endFlight(f: Flight): void {
  const { animation } = f;
  f.animation = null;
  animation?.cancel();
  f.item?.removeAttribute('data-landing');
  f.item = null;
  f.popover.replaceChildren();
  hide(f.popover);
}
