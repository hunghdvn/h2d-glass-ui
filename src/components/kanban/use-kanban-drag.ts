import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { usePointerDrag } from '../../internal/use-pointer-drag';
import type { PointerDragInfo } from '../../internal/use-pointer-drag';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useWriteOnCommit } from '../../internal/use-write-on-commit';
import { devWarn } from '../../internal/warn';
import { appControlAt, cardOf, focusPointOf, handleOf, itemAt } from './kanban-dom';
import { targetAt, targetMove } from './kanban-drop';
import {
  CURSOR,
  aim,
  copyOf,
  drawnItem,
  label,
  measure,
  placeToDrag,
  show,
  teardown,
} from './kanban-drag-dom';
import type { Session } from './kanban-drag-dom';
import { askOf, sameKey } from './kanban-move';
import type { CardAt } from './kanban-move';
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
