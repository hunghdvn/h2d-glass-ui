import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { flushSync } from 'react-dom';
import { createAutoScroll } from '../../internal/auto-scroll';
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
  endFlight,
  label,
  launch,
  measure,
  onCourse,
  pageOf,
  placeToDrag,
  rowArea,
  scrolledPage,
  scrolledRow,
  show,
  STILL,
  teardown,
  turn,
  unsteer,
  watchLists,
} from './kanban-drag-dom';
import type { Flight, Session } from './kanban-drag-dom';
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
  /** Puts every card that still moves in its place, before a drag measures the board. */
  onLift: () => void;
  /** The board's `perform(…, 'drop')`. */
  onDrop: (move: KanbanCardMove, at: CardAt) => void;
}

export interface KanbanDrag {
  /** A card is being dragged; it changes when a drag starts and when it ends, never between. */
  dragging: boolean;
  /**
   * Whether the drag has the board for itself: from its start until the card that was dropped has
   * flown home. It says what is so at this moment, which is ahead of the last render.
   */
  busy: () => boolean;
  /** The press on the board, after the app's own and the move menu's. */
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

/**
 * The drag of a card with a pointer (spec §3.4): one `usePointerDrag` for the whole board. A mouse
 * drags a card from anywhere on it but a control of the app's, a finger or a pen from its handle
 * only; a locked card, a duplicate one and a card of a read-only board never move. Past 4px the
 * other columns that can hold a slot get room for the card at their end, and the board is
 * measured once (`measure`); after that a move of the pointer reads no layout and writes to the
 * DOM alone: the place of the floating card, and when the target changes the shifts, the slot, the
 * lit column and the cursor (§3.12). React renders when it starts and when it ends, through
 * `dragging`, never between.
 *
 * A scroll anywhere (the row, a column, the page or a box around the board) reads the scroll of the
 * row and the columns and the box of the root again, and looks again at the pointer's last place.
 * A commit that changes the layout, and a list of a measured column that changes size (a card that
 * grows or shrinks, with or without a commit), measure again at the next frame: the card is found
 * again by its key, the grab is the first one, and `canMove`'s answers are kept by column. A drop
 * before that frame measures again at once. A card that leaves the data, or stops being drawn or movable, and a
 * board that stops moving cards, end the drag quietly.
 *
 * Near a side of the row of columns the row scrolls sideways; near the top or the bottom of the
 * body of the target column, when it overflows, that body scrolls, else near an edge of the
 * nearest box around the board that scrolls (found at the start) or of the viewport, that box or
 * the page (`createAutoScroll`: 40px zones, 20px a frame). Every zone is a box from the measure,
 * moved by what scrolled since, so no scroller reads layout either.
 *
 * A release over a target that moves the card asks `onDrop` once, with the latest board; anything
 * else (no target, a refusal, the old place, Esc, `pointercancel`, a lost capture) moves nothing.
 * Every end, the board going included, takes off all that the drag wrote. Those that the user made
 * land: the floating card flies to the card's place in the commit that ended the drag, and on to
 * its new place from where it is when a later commit draws it elsewhere (an answer that came late);
 * a new press on the board ends the flight at once. The quiet ends take the floating card off at
 * once.
 */
export function useKanbanDrag(options: KanbanDragOptions): KanbanDrag {
  const latest = useRef(options);
  useWriteOnCommit(() => {
    latest.current = options;
  });
  const [dragging, setDragging] = useState(false);
  // Counts the drags that land, so that the commit that starts their flight always comes: a drag
  // let go before its start rendered leaves `dragging` as it was.
  const [, setLandings] = useState(0);
  const session = useRef<Session | null>(null);
  // The card the last press qualified on, by its key.
  const pressed = useRef<{ key: KanbanKey } | null>(null);
  const flight = useRef<Flight | null>(null);

  /** Ends the flight there is, at once. */
  const ground = useCallback(() => {
    const f = flight.current;
    flight.current = null;
    if (f) endFlight(f);
  }, []);

  /** Ends a drag; one that `lands` keeps its floating card for the flight. */
  const finish = useCallback((s: Session, lands: boolean) => {
    if (session.current === s) session.current = null;
    teardown(s, lands);
    if (lands) {
      flight.current = {
        root: s.root,
        popover: s.popover,
        clone: s.clone,
        key: s.key,
        from: s.translate,
        rotate: null,
        waiting: true,
        item: null,
        at: null,
        animation: null,
      };
      setLandings((count) => count + 1);
    }
    setDragging(false);
  }, []);

  /** Measures again from the latest board; `false` when the card cannot be dragged any more. */
  const remeasure = (s: Session): boolean => {
    const { board, canMove, labels } = latest.current;
    const at = placeToDrag(s.root, board, s.key);
    const next =
      at && measure(s.root, board, at, s.grab, s.answers, askOf(canMove, devWarn), s.room);
    if (!next) return false;
    if (next.source !== s.source) {
      s.source.removeAttribute('data-dragging-source');
      next.source.setAttribute('data-dragging-source', '');
    }
    Object.assign(s, next);
    s.target = null;
    s.drawn = false;
    unsteer(s);
    label(s, labels);
    watchLists(s, () => again(s));
    return true;
  };

  /** Measures again at the next frame, once, and looks again at the pointer's last place. */
  const again = (s: Session) => {
    if (s.frame !== null) return;
    s.frame = requestAnimationFrame(() => {
      s.frame = null;
      if (session.current !== s) return;
      if (remeasure(s)) aim(s);
      else finish(s, false);
    });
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
    // After the corner is read: the card is held where it was drawn, also half way to its place.
    latest.current.onLift();
    const answers = new Map<KanbanKey, true | string>();
    const measured = measure(root, board, at, grab, answers, askOf(canMove, devWarn));
    if (!measured) return;
    const doc = root.ownerDocument;
    const around = pageOf(root);
    const page = around.element
      ? createAutoScroll(around.element, {
          axis: 'y',
          area: () => around.area,
          onScroll: (_dx, dy) => scrolledPage(s, dy),
        })
      : STILL;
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
      translate: `${info.x - grab.x}px ${info.y - grab.y}px`,
      row: createAutoScroll(measured.scroller, {
        axis: 'x',
        area: () => rowArea(s),
        onScroll: (dx) => scrolledRow(s, dx),
      }),
      page,
      visible: around.area,
      vertical: { column: null, scroll: page },
      target: null,
      drawn: false,
      shifted: new Map(),
      slot: null,
      lit: null,
      labelled: [],
      frame: null,
      watch: null,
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
    watchLists(s, () => again(s));
    session.current = s;
    // Drawn in this move, not a task later: a narrow row stops snapping under `data-dragging`,
    // and a drag that starts in a zone scrolls it from the next frame, which may come before that
    // task. Snapping would take that step back, and the scroller would rest until the pointer
    // moved again.
    flushSync(() => setDragging(true));
  };

  const end = (info: PointerDragInfo) => {
    const s = session.current;
    if (!s) return;
    s.x = info.x;
    s.y = info.y;
    const { board, onDrop } = latest.current;
    let move: KanbanCardMove | null = null;
    let lands = false;
    // The target from the latest board at the pointer's last place; a layout that changed since
    // the measure, or a measure waiting for its frame (a list changed size), is measured first. A
    // card that cannot be dragged any more ends quietly.
    if ((s.frame === null && layoutSignature(board) === s.layout.signature) || remeasure(s)) {
      const card = board.columns[s.at.column]?.cards[s.at.card];
      if (board.movable && card?.movable && sameKey(card.key, s.key)) {
        const target = targetAt(board, s.layout, s.scroll, s.x, s.y, s.target, s.refusing);
        move = targetMove(board, s.at, target);
        lands = true;
      }
    }
    const { at } = s;
    finish(s, lands);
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
      s.translate = `${info.x - s.grab.x}px ${info.y - s.grab.y}px`;
      s.clone.style.setProperty('translate', s.translate);
      aim(s);
      s.row.update(s.x, s.y);
      s.vertical.scroll.update(s.x, s.y);
    },
    onEnd: end,
    // Esc, `pointercancel`, a lost capture: the card flies back to its place.
    onCancel: () => {
      const s = session.current;
      if (s) finish(s, true);
    },
  });

  // Every commit: the commit that ended a drag that lands starts its flight. A later one that
  // draws the card at another place (the app answered late), takes it away or stops moving cards
  // turns the flight, which flies on from where the copy is, or ends. During a drag, a board that
  // stopped moving cards, or a card that left the data, stopped being drawn (its column collapsed
  // or started loading) or became one that cannot move, ends the drag quietly. Another layout is
  // measured again at the next frame, once. A drag whose session the cleanup below took (a hidden
  // Activity, a Fast Refresh) is over when the board shows again.
  useIsoLayoutEffect(() => {
    const f = flight.current;
    if (f && !f.waiting && !onCourse(f, options.board)) turn(f);
    if (f?.waiting) {
      f.waiting = false;
      const animation = launch(f, options.board);
      if (animation === null) ground();
      else {
        animation.finished.then(
          () => {
            if (flight.current !== f) return;
            f.animation = null;
            ground();
          },
          // Cut short: `ground` has done it all.
          () => {},
        );
      }
    }
    const s = session.current;
    if (!s) {
      if (dragging) setDragging(false);
      return;
    }
    const { board } = options;
    if (placeToDrag(s.root, board, s.key) === null) {
      finish(s, false);
      return;
    }
    if (layoutSignature(board) !== s.layout.signature) again(s);
  });

  // The board going takes the drag and the flight with it, with nothing called.
  useIsoLayoutEffect(
    () => () => {
      const s = session.current;
      session.current = null;
      if (s) teardown(s, false);
      ground();
    },
    [ground],
  );

  const busy = useCallback(() => session.current !== null || flight.current !== null, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // A new press on the board ends a flight at once (spec §3.4 `landing`).
    ground();
    const { rootRef, board } = latest.current;
    const root = rootRef.current;
    const { target } = event;
    if (!board.movable || !root || event.button !== 0 || !(target instanceof Element)) return;
    const at = cardOf(root, target);
    const card = at ? board.columns[at.column]?.cards[at.card] : undefined;
    const item = at && card?.movable ? drawnItem(root, board, at) : undefined;
    if (!card || !item) return;
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      // A finger, and a pen, drag by the handle alone: on the card they scroll the board, as a
      // tablet pans under a pen too, and only the handle has `touch-action: none` (spec §3.4). A
      // finger sends no `mousedown` first, nor may a pen (Safari), so the card takes the focus here.
      if (!handleOf(item)?.contains(target) || event.isPrimary === false) return;
      focusPointOf(item)?.focus({ preventScroll: true });
    } else if (appControlAt(item, target)) {
      return;
    }
    pressed.current = { key: card.key };
    drag.onPointerDown(event);
  };

  return { dragging, busy, onPointerDown };
}
