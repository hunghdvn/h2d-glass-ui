import { useCallback, useMemo, useReducer, useRef } from 'react';
import type { RefObject } from 'react';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import {
  cardItems,
  cardOf,
  collapseButtonOf,
  columnSections,
  focusPointOf,
  stripButtonOf,
  toggleOf,
} from './kanban-dom';
import type { Board, BoardColumn } from './kanban-structure';
import type { KanbanKey } from './types';

/**
 * The element of a card that has the focus (its focus point, or a control of the app's in it), and
 * where that card was at the last commit.
 */
interface HeldCard {
  kind: 'card';
  element: HTMLElement;
  card: KanbanKey;
  column: KanbanKey;
  index: number;
}

/** The collapse button or the strip that has the focus, and its column. */
interface HeldToggle {
  kind: 'collapse' | 'strip';
  element: HTMLElement;
  column: KanbanKey;
}

type Held = HeldCard | HeldToggle;

/** Where the focus goes at the commit after a press of a collapse button or a strip. */
interface Pending {
  column: KanbanKey;
  collapsed: boolean;
}

/** Keys compare as a Set does (SameValueZero), as the board's duplicate check does. */
const sameKey = (a: KanbanKey, b: KanbanKey) => a === b || (Number.isNaN(a) && Number.isNaN(b));

const columnIndex = (board: Board, key: KanbanKey) =>
  board.columns.findIndex((column) => sameKey(column.key, key));

/**
 * What of `board` `element` is, read from the DOM: in a card (and where the card is), or the
 * collapse button or the strip of a column; null for anything else.
 */
function heldAt(root: HTMLElement, board: Board, element: HTMLElement): Held | null {
  const at = cardOf(root, element);
  if (at === null) {
    const toggle = toggleOf(root, element);
    const owner = toggle && board.columns[toggle.column];
    return toggle && owner ? { kind: toggle.kind, element, column: owner.key } : null;
  }
  const column: BoardColumn | undefined = board.columns[at.column];
  const card = column?.cards[at.card];
  return column && card
    ? { kind: 'card', element, card: card.key, column: column.key, index: at.card }
    : null;
}

/**
 * Gives a column's section the focus for this once: it takes a `tabindex` of -1, which goes when
 * the focus leaves it (or at once, when it cannot take the focus).
 */
function focusSection(section: HTMLElement): void {
  const release = (event?: FocusEvent) => {
    if (event && event.target !== section) return;
    section.removeAttribute('tabindex');
    section.removeEventListener('focusout', release);
  };
  section.setAttribute('tabindex', '-1');
  section.addEventListener('focusout', release);
  section.focus();
  if (section.ownerDocument.activeElement !== section) release();
}

/**
 * Gives the focus to the button of a column as it is drawn now: the strip of a collapsed column,
 * else the collapse button, else (a column collapsed without `collapsible`, W12, has none once
 * open) its section.
 */
function focusToggle(section: HTMLElement, collapsed: boolean): void {
  const collapse = collapsed ? null : collapseButtonOf(section);
  if (collapsed) stripButtonOf(section)?.focus();
  else if (collapse) collapse.focus();
  else focusSection(section);
}

/**
 * The focus of a card whose element that had the focus (its focus point, or a control of the
 * app's in it) a commit of the board took out of the DOM, in the order of Claude chốt 9: (a) the
 * card is still on the board in a collapsed column → that column's strip; (b) the card is still on
 * the board with a focus point → that one; (c) its old column is collapsed → the strip; (d) its old
 * column has a card that takes the focus → the card at its place (clamped to the last), else the
 * nearest that does, the one below first; (e) none, and the column has a collapse button → that;
 * (f) the old column is still there → its section; (g) it is gone → nothing. A loading column draws
 * no card, so it has none.
 */
function refocus(root: HTMLElement, board: Board, lost: HeldCard): void {
  const sections = columnSections(root);
  for (let c = 0; c < board.columns.length; c += 1) {
    const column = board.columns[c]!;
    const k = column.cards.findIndex((card) => sameKey(card.key, lost.card));
    if (k < 0) continue;
    const section = sections[c];
    if (!section) break;
    const target = column.collapsed
      ? stripButtonOf(section)
      : column.loading
        ? null
        : focusPointOf(cardItems(section)[k]);
    if (target) {
      target.focus(); // (a), (b)
      return;
    }
    break; // On the board, but nothing of it takes the focus: on to its old column.
  }
  const c = columnIndex(board, lost.column);
  const column = board.columns[c];
  const section = sections[c];
  if (!column || !section) return; // (g)
  if (column.collapsed) {
    stripButtonOf(section)?.focus(); // (c)
    return;
  }
  const points = (column.loading ? [] : cardItems(section)).map(focusPointOf);
  if (points.some((point) => point !== null)) {
    const at = Math.min(lost.index, points.length - 1);
    for (let d = 0; d < points.length; d += 1) {
      for (const i of d === 0 ? [at] : [at + d, at - d]) {
        const point = points[i];
        if (point) {
          point.focus(); // (d)
          return;
        }
      }
    }
  }
  const collapse = collapseButtonOf(section);
  if (collapse)
    collapse.focus(); // (e)
  else focusSection(section); // (f)
}

/**
 * Keeps the keyboard focus on a board (spec §3.7). When a commit of the board takes out the element
 * of a card that has the focus (its focus point, or a control of the app's in it) and the focus
 * drops to the page, it goes to the nearest place on the board (Claude chốt 9). After a press of a
 * collapse button or a strip that had the focus, the focus goes to the strip, or to the collapse
 * button of the column that opened, if the very next commit draws the column that way; otherwise
 * the request is dropped (Claude chốt 10). A collapse button or a strip that has the focus and
 * leaves the DOM at a later commit (the app changed the column itself) hands the focus to its
 * column's button as it is drawn then: the strip, else the collapse button, else the column's
 * section.
 *
 * The board moves the focus only when its own commit took the held element out. One that leaves
 * outside a commit of the board (a control of the app's that its own render took out of a card) is
 * let go, and the focus stays where the page put it. The cost: a removal by the app followed in the
 * same task by a commit of the board (before the microtask) counts as the board's.
 *
 * Plan B adds the requests that follow a move to the same layout effect, after `pending`.
 */
export function useCardFocus(
  rootRef: RefObject<HTMLDivElement | null>,
  board: Board,
): {
  focusAfterToggle(column: KanbanKey, collapsed: boolean): void;
  release(element: HTMLElement): void;
} {
  /** The board of the last commit. */
  const latest = useRef(board);
  const held = useRef<Held | null>(null);
  const pending = useRef<Pending | null>(null);
  // A press asks for a commit of its own, so the request is judged at the commit of the press
  // even when a controlled column's app leaves its state as it was.
  const [, commit] = useReducer((n: number) => n + 1, 0);

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      held.current = target instanceof HTMLElement ? heldAt(root, latest.current, target) : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && root.contains(next)) return; // focusin says where it went
      if (next !== null) {
        held.current = null;
        return;
      }
      // No relatedTarget: the element may have left the DOM (some engines blur it), or the window
      // lost the focus. The window keeps `held`; an element that left is the commit's to judge,
      // or the observer below lets go of it when no commit of the board took it out. A press on
      // the page outside any control has no relatedTarget either, and must not keep it, or a later
      // removal would pull the focus back from the page: once this event is done, an element
      // still in the DOM that is not the active one lets go.
      const record = held.current;
      if (record === null) return;
      queueMicrotask(() => {
        const { element } = record;
        if (held.current !== record || !element.isConnected) return;
        if (element.ownerDocument.activeElement !== element) held.current = null;
      });
    };
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    // A held element that left the DOM outside a commit of the board (a control of the app's that
    // its own render took out of a card) is let go. A commit's DOM changes and its layout effects
    // run in one task, so the effect below has judged a removal of the board's own before this
    // runs, in a microtask.
    const observer =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (held.current !== null && !held.current.element.isConnected) held.current = null;
          });
    observer?.observe(root, { childList: true, subtree: true });
    return () => {
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      observer?.disconnect();
      held.current = null;
    };
  }, [rootRef]);

  // Every commit.
  useIsoLayoutEffect(() => {
    latest.current = board;
    const root = rootRef.current;
    const request = pending.current;
    pending.current = null;
    if (!root) return;
    if (request) {
      const c = columnIndex(board, request.column);
      const column = board.columns[c];
      const section = columnSections(root)[c];
      if (column && section && column.collapsed === request.collapsed) {
        focusToggle(section, request.collapsed);
      }
    }
    const now = held.current;
    if (now === null) return;
    if (now.element.isConnected) {
      // Still there: note where it is now, so a removal later starts from its latest place.
      held.current = heldAt(root, board, now.element) ?? now;
      return;
    }
    held.current = null;
    const active = root.ownerDocument.activeElement;
    if (active !== null && active !== root.ownerDocument.body) return;
    if (now.kind === 'card') {
      refocus(root, board, now);
      return;
    }
    // A collapse button or a strip that this commit took out with the focus: the app changed the
    // column later than a press (an `onCollapsedChange` that waits). The column's button as it is
    // drawn now takes the focus; a column that went takes nothing.
    const c = columnIndex(board, now.column);
    const section = columnSections(root)[c];
    if (board.columns[c] && section) focusToggle(section, board.columns[c].collapsed);
  });

  const focusAfterToggle = useCallback((column: KanbanKey, collapsed: boolean) => {
    pending.current = { column, collapsed };
    commit();
  }, []);
  // A button pressed without the focus (a click in Safari, or after the focus left it in the same
  // task, before the hook let it go) is not where the focus is: it is not held.
  const release = useCallback((element: HTMLElement) => {
    if (held.current?.element === element) held.current = null;
  }, []);
  return useMemo(() => ({ focusAfterToggle, release }), [focusAfterToggle, release]);
}
