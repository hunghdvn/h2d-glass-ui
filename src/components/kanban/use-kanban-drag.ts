import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { usePointerDrag } from '../../internal/use-pointer-drag';
import type { PointerDragInfo } from '../../internal/use-pointer-drag';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useWriteOnCommit } from '../../internal/use-write-on-commit';
import { devWarn } from '../../internal/warn';
import {
  appControlAt,
  bodyOf,
  cardItems,
  cardOf,
  columnSections,
  focusPointOf,
  handleOf,
  itemAt,
  refusalLabelOf,
  scrollerOf,
  slotOf,
} from './kanban-dom';
import { measureBoard, shiftsFor, slotTop, targetAt, targetMove } from './kanban-drop';
import type { DropLayout, DropScroll, DropTarget } from './kanban-drop';
import { askOf, placeOfCard, sameKey } from './kanban-move';
import type { Ask, CardAt } from './kanban-move';
import { layoutSignature } from './kanban-structure';
import type { Board } from './kanban-structure';
import type { KanbanLabels } from './labels';
import type { KanbanCanMove, KanbanCardMove, KanbanKey } from './types';

export interface KanbanDragOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  /** The empty `div.flg-kanban-drag[popover="manual"]` of the board, for the floating card. */
  popoverRef: RefObject<HTMLDivElement | null>;
  /** This render's; read through a ref. */
  board: Board;
  /** Read through a ref when a drag starts. */
  canMove: KanbanCanMove | undefined;
  labels: KanbanLabels;
  /** The board's `perform(…, 'drop')`. */
  onDrop: (move: KanbanCardMove, at: CardAt) => void;
}

export interface KanbanDrag {
  /** A card is being dragged; it changes when a drag starts and when it ends, never between. */
  dragging: boolean;
  /** The press on the board, after the app's own and the move menu's. */
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

/** The attribute of `<html>` that gives the whole page the cursor of a drag. */
const CURSOR = 'data-flg-kanban-cursor';
const SHIFT = '--flg-kanban-shift';
const HEAD_HEIGHT = '--flg-kanban-head-height';
/**
 * What the copy of a card keeps of no element: no id, no stop for Tab, nothing it names, and no
 * `name` or `form` of a control, so that no radio of the copy joins a group of the page (a checked
 * one put on the page would uncheck the card's own).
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
];

/** The board as one measure read it (spec §3.4 "Đo"). */
interface Measure {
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
  /** The columns that refuse the card, with the reason (`''` for none of the app's). */
  refused: Map<number, string>;
  refusing: ReadonlySet<number>;
}

/** A drag from the threshold to its end. */
interface Session extends Measure {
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
}

/** The `<li>` of the card at `at` on `board`, or nothing when its column does not draw it. */
function drawnItem(root: HTMLElement, board: Board, at: CardAt): HTMLElement | undefined {
  const column = board.columns[at.column];
  return column && !column.collapsed && !column.loading ? itemAt(root, at) : undefined;
}

/** Whether the card with the key `key` can be dragged on `board`, and where it is. */
function placeToDrag(root: HTMLElement, board: Board, key: KanbanKey): CardAt | null {
  const at = board.movable ? placeOfCard(board, key) : null;
  const card = at && board.columns[at.column]!.cards[at.card]!;
  return at && card?.movable && drawnItem(root, board, at) ? at : null;
}

/**
 * Reads the board of `root`, rendered from `board`, with the card at `at` dragged and held at
 * `grab`. Each column but the card's own says whether it takes the card: from `answers` when it
 * was asked before, else from `ask` (once, kept in `answers`); a duplicate column never takes it
 * and is never asked. The only layout reads of a drag but the box of the root after a scroll.
 */
function measure(
  root: HTMLElement,
  board: Board,
  at: CardAt,
  grab: { x: number; y: number },
  answers: Map<KanbanKey, true | string>,
  ask: Ask,
): Measure | null {
  const source = drawnItem(root, board, at);
  const scroller = scrollerOf(root);
  if (!source || !scroller) return null;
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
    refused,
    refusing: new Set(refused.keys()),
  };
}

/** The copy of a card that floats under the pointer (Claude chốt 10). */
function copyOf(item: HTMLElement, width: number): HTMLElement {
  const clone = item.cloneNode(true) as HTMLElement;
  for (const element of [clone, ...Array.from(clone.querySelectorAll('*'))]) {
    for (const name of STRIPPED) element.removeAttribute(name);
  }
  clone.style.removeProperty(SHIFT);
  clone.setAttribute('data-floating', '');
  clone.style.width = `${width}px`;
  return clone;
}

function show(popover: HTMLElement): void {
  if (typeof popover.showPopover !== 'function') return;
  try {
    popover.showPopover();
  } catch {
    // Not connected, or open already: it is a plain box on the page then.
  }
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
function label(s: Session, labels: KanbanLabels): void {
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

/** Works out the target at the pointer's last place, and draws it when it changed. */
function aim(s: Session): void {
  const target = targetAt(s.board, s.layout, s.scroll, s.x, s.y, s.target, s.refusing);
  if (s.drawn && sameTarget(target, s.target)) return;
  s.target = target;
  s.drawn = true;
  draw(s, target);
}

/**
 * Takes off everything a drag set: the shifts, the slot, the lit column, the reasons, the source's
 * mark, the cursor of the page, the scroll listener, a measure that waits, the floating card. The
 * card flies back to its place in Task 12; until then the floating card goes at once.
 */
function teardown(s: Session): void {
  if (s.frame !== null) cancelAnimationFrame(s.frame);
  s.frame = null;
  s.doc.removeEventListener('scroll', s.onScroll, true);
  for (const item of s.shifted.keys()) item.style.removeProperty(SHIFT);
  s.shifted.clear();
  if (s.slot) clearSlot(s.slot);
  s.slot = null;
  s.lit?.removeAttribute('data-drop');
  s.lit = null;
  unlabel(s);
  s.source.removeAttribute('data-dragging-source');
  s.doc.documentElement.removeAttribute(CURSOR);
  s.popover.replaceChildren();
  hide(s.popover);
}

/**
 * The drag of a card with a pointer (spec §3.4): one `usePointerDrag` for the whole board. A mouse
 * or a pen drags a card from anywhere on it but a control of the app's, a finger from its handle
 * only; a locked card, a duplicate one and a card of a read-only board never move. Past 4px the
 * board is measured once (`measureBoard`); after that a move of the pointer reads no layout and
 * writes to the DOM alone: the place of the floating card, and when the target changes the shifts,
 * the slot, the lit column and the cursor (§3.12). React renders when it starts and when it ends,
 * through `dragging`, never between.
 *
 * A scroll anywhere (the row, a column, the page or a box around the board) reads the scroll of the
 * row and the columns and the box of the root again, and looks again at the pointer's last place.
 * A commit that changes the layout measures again at the next frame: the card is found again by its
 * key, the grab is the first one, and `canMove`'s answers are kept by column. A drop before that
 * frame measures again at once. A card that leaves the data, or stops being drawn or movable, and a
 * board that stops moving cards, end the drag quietly.
 *
 * A release over a target that moves the card asks `onDrop` once, with the latest board; anything
 * else (no target, a refusal, the old place, Esc, `pointercancel`, a lost capture) moves nothing.
 * Every end, the board going included, takes off all that the drag wrote.
 */
export function useKanbanDrag(options: KanbanDragOptions): KanbanDrag {
  const latest = useRef(options);
  useWriteOnCommit(() => {
    latest.current = options;
  });
  const [dragging, setDragging] = useState(false);
  const session = useRef<Session | null>(null);
  // The card the last press qualified on, by its key.
  const pressed = useRef<{ key: KanbanKey } | null>(null);

  const finish = useCallback((s: Session) => {
    if (session.current === s) session.current = null;
    teardown(s);
    setDragging(false);
  }, []);

  /** Measures again from the latest board; `false` when the card cannot be dragged any more. */
  const remeasure = (s: Session): boolean => {
    const { board, canMove, labels } = latest.current;
    const at = placeToDrag(s.root, board, s.key);
    const next = at && measure(s.root, board, at, s.grab, s.answers, askOf(canMove, devWarn));
    if (!next) return false;
    if (next.source !== s.source) {
      s.source.removeAttribute('data-dragging-source');
      next.source.setAttribute('data-dragging-source', '');
    }
    Object.assign(s, next);
    s.target = null;
    s.drawn = false;
    label(s, labels);
    return true;
  };

  const start = (info: PointerDragInfo) => {
    const press = pressed.current;
    pressed.current = null;
    const { rootRef, popoverRef, board, canMove, labels } = latest.current;
    const root = rootRef.current;
    const popover = popoverRef.current;
    const at = root && press ? placeToDrag(root, board, press.key) : null;
    const item = root && at ? itemAt(root, at) : undefined;
    if (!root || !popover || !at || !item) return;
    const corner = item.getBoundingClientRect();
    const grab = { x: info.startX - corner.left, y: info.startY - corner.top };
    const answers = new Map<KanbanKey, true | string>();
    const measured = measure(root, board, at, grab, answers, askOf(canMove, devWarn));
    if (!measured) return;
    const doc = root.ownerDocument;
    const s: Session = {
      ...measured,
      key: board.columns[at.column]!.cards[at.card]!.key,
      root,
      doc,
      popover,
      clone: copyOf(item, measured.layout.from.width),
      grab,
      answers,
      x: info.x,
      y: info.y,
      target: null,
      drawn: false,
      shifted: new Map(),
      slot: null,
      lit: null,
      labelled: [],
      frame: null,
      onScroll: () => {
        const box = root.getBoundingClientRect();
        s.scroll = {
          scrollLeft: s.scroller.scrollLeft,
          scrollTops: s.bodies.map((body) => body?.scrollTop ?? 0),
          dx: box.left - s.origin.left,
          dy: box.top - s.origin.top,
        };
        aim(s);
      },
    };
    label(s, labels);
    item.setAttribute('data-dragging-source', '');
    popover.replaceChildren(s.clone);
    show(popover);
    doc.documentElement.setAttribute(CURSOR, 'grabbing');
    // Any scroll moves what is under the pointer: the row, a column, the page, a box around.
    doc.addEventListener('scroll', s.onScroll, { capture: true, passive: true });
    session.current = s;
    setDragging(true);
  };

  const end = (info: PointerDragInfo) => {
    const s = session.current;
    if (!s) return;
    s.x = info.x;
    s.y = info.y;
    const { board, onDrop } = latest.current;
    let move: KanbanCardMove | null = null;
    // The target from the latest board at the pointer's last place; a layout that changed since
    // the measure (no frame came between) is measured again first.
    if (layoutSignature(board) === s.layout.signature || remeasure(s)) {
      const card = board.columns[s.at.column]?.cards[s.at.card];
      if (board.movable && card?.movable && sameKey(card.key, s.key)) {
        const target = targetAt(board, s.layout, s.scroll, s.x, s.y, s.target, s.refusing);
        move = targetMove(board, s.at, target);
      }
    }
    const { at } = s;
    finish(s);
    if (move) onDrop(move, at);
  };

  const drag = usePointerDrag({
    cancelOnEscape: true,
    onStart: start,
    onMove: (info) => {
      const s = session.current;
      if (!s) return;
      s.x = info.x;
      s.y = info.y;
      s.clone.style.setProperty('translate', `${info.x - s.grab.x}px ${info.y - s.grab.y}px`);
      aim(s);
    },
    onEnd: end,
    onCancel: () => {
      const s = session.current;
      if (s) finish(s);
    },
  });

  // Every commit: a board that stopped moving cards, or a card that left the data, stopped being
  // drawn (its column collapsed or started loading) or became one that cannot move, ends the drag
  // quietly. Another layout is measured again at the next frame, once. A drag whose session the
  // cleanup below took (a hidden Activity, a Fast Refresh) is over when the board shows again.
  useIsoLayoutEffect(() => {
    const s = session.current;
    if (!s) {
      if (dragging) setDragging(false);
      return;
    }
    const { board } = options;
    if (placeToDrag(s.root, board, s.key) === null) {
      finish(s);
      return;
    }
    if (s.frame !== null || layoutSignature(board) === s.layout.signature) return;
    s.frame = requestAnimationFrame(() => {
      s.frame = null;
      if (session.current !== s) return;
      if (remeasure(s)) aim(s);
      else finish(s);
    });
  });

  // The board going takes the drag with it, with nothing called.
  useIsoLayoutEffect(
    () => () => {
      const s = session.current;
      session.current = null;
      if (s) teardown(s);
    },
    [],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const { rootRef, board } = latest.current;
    const root = rootRef.current;
    const { target } = event;
    if (!board.movable || !root || event.button !== 0 || !(target instanceof Element)) return;
    const at = cardOf(root, target);
    const card = at ? board.columns[at.column]?.cards[at.card] : undefined;
    const item = at && card?.movable ? drawnItem(root, board, at) : undefined;
    if (!card || !item) return;
    if (event.pointerType === 'touch') {
      // A finger drags by the handle alone: on the card it scrolls the board (spec §3.4). It sends
      // no `mousedown` first, so the card takes the focus here.
      if (!handleOf(item)?.contains(target) || event.isPrimary === false) return;
      focusPointOf(item)?.focus({ preventScroll: true });
    } else if (appControlAt(item, target)) {
      return;
    }
    pressed.current = { key: card.key };
    drag.onPointerDown(event);
  };

  return { dragging, onPointerDown };
}
