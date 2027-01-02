import { useCallback, useMemo, useReducer, useRef } from 'react';
import type { RefObject } from 'react';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useWriteOnCommit } from '../../internal/use-write-on-commit';
import { focusMenuEdge } from '../menu/menu-context';
import {
  cardItems,
  cardOf,
  collapseButtonOf,
  columnSections,
  focusPointOf,
  moveMenuOf,
  stripButtonOf,
  toggleOf,
} from './kanban-dom';
import { sameKey } from './kanban-move';
import { layoutSignature } from './kanban-structure';
import type { Board, BoardColumn } from './kanban-structure';
import type { KanbanCardMove, KanbanKey } from './types';

/**
 * The element of a card that has the focus (its focus point, or a control of the app's in it), and
 * where that card was at the last commit. Or the element of the card's open move menu that has the
 * focus: the menu stands for its card.
 */
interface HeldCard {
  kind: 'card';
  element: HTMLElement;
  card: KanbanKey;
  column: KanbanKey;
  index: number;
  /** The element is in the move menu of the card, not in the card. */
  inMenu: boolean;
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

/** A move of the board's whose card the focus follows once the app has moved it (spec §3.7). */
interface Follow {
  card: KanbanKey;
  from: { column: KanbanKey; index: number };
  /** The target column. */
  column: KanbanKey;
  /**
   * The place in it for a move within its column: there the place is the only sign that the app
   * has answered. `null` for another column, where the card is followed wherever the app put it
   * (it took the card in, maybe at another place, as when it keeps the column sorted itself), and
   * where the board cannot know the place (sorted, collapsed or loading).
   */
  index: number | null;
  /** The layout the move was asked on, or the last one the card was still at `from` in. */
  signature: string;
  kind: 'keys' | 'drop';
}

/** The card whose move menu is open, if any. */
type OpenMenu = { key: KanbanKey } | null;

const columnIndex = (board: Board, key: KanbanKey) =>
  board.columns.findIndex((column) => sameKey(column.key, key));

/**
 * What of `board` `element` is, read from the DOM: in a card (and where the card is), in the open
 * move menu of a card (and where that card is), or the collapse button or the strip of a column;
 * null for anything else.
 */
function heldAt(
  root: HTMLElement,
  board: Board,
  element: HTMLElement,
  menu: OpenMenu,
): Held | null {
  if (moveMenuOf(root)?.contains(element)) {
    if (menu === null) return null;
    for (const column of board.columns) {
      const index = column.cards.findIndex((card) => sameKey(card.key, menu.key));
      if (index >= 0) {
        return { kind: 'card', element, card: menu.key, column: column.key, index, inMenu: true };
      }
    }
    return null;
  }
  const at = cardOf(root, element);
  if (at === null) {
    const toggle = toggleOf(root, element);
    const owner = toggle && board.columns[toggle.column];
    return toggle && owner ? { kind: toggle.kind, element, column: owner.key } : null;
  }
  const column: BoardColumn | undefined = board.columns[at.column];
  const card = column?.cards[at.card];
  return column && card
    ? { kind: 'card', element, card: card.key, column: column.key, index: at.card, inMenu: false }
    : null;
}

/**
 * Focuses `element` and scrolls it into view the least it takes, with its whole card, or as much of
 * that as there is room for, when it is the focus point of one. `focus()` itself does not do it:
 * WebKit would scroll some milliseconds later, when the cards of this commit are on their way
 * already. It would measure them where they slide past, and a card would fly to where its place was
 * before the scroll. And no browser scrolls for an element that has the focus already. `quiet`: a
 * drop leaves the page where the user put it, so nothing scrolls. Returns whether `element` has the
 * focus.
 */
function focusOn(element: HTMLElement, quiet = false): boolean {
  element.focus({ preventScroll: true });
  // In a shadow root, the page says that its host has the focus.
  if ((element.getRootNode() as Document | ShadowRoot).activeElement !== element) return false;
  // jsdom has no scrollIntoView.
  if (!quiet && typeof element.scrollIntoView === 'function') {
    // At once, also where the app asks for smooth scrolling: what is measured next, for the second
    // scroll and for the cards that set off, has to be where it stays.
    const how: ScrollIntoViewOptions = { block: 'nearest', inline: 'nearest', behavior: 'instant' };
    // The card around a button may be the card of another board, which this one is drawn in.
    const item = element.closest<HTMLElement>('li.flg-kanban-card');
    if (item && item !== element && focusPointOf(item) === element) item.scrollIntoView(how);
    // After its card: one that is taller than its column comes into view from below with its end,
    // and the title is at its start.
    element.scrollIntoView(how);
  }
  return true;
}

/**
 * Gives a column's section the focus for this once: it takes a `tabindex` of -1, which goes when
 * the focus leaves it (or at once, when it cannot take the focus).
 */
function focusSection(section: HTMLElement, quiet = false): void {
  const release = (event?: FocusEvent) => {
    if (event && event.target !== section) return;
    section.removeAttribute('tabindex');
    section.removeEventListener('focusout', release);
  };
  section.setAttribute('tabindex', '-1');
  section.addEventListener('focusout', release);
  if (!focusOn(section, quiet)) release();
}

/**
 * Gives the focus to the button of a column as it is drawn now: the strip of a collapsed column,
 * else the collapse button, else (a column collapsed without `collapsible`, W12, has none once
 * open) its section.
 */
function focusToggle(section: HTMLElement, collapsed: boolean): void {
  const button = collapsed ? stripButtonOf(section) : collapseButtonOf(section);
  if (button) focusOn(button);
  else if (!collapsed) focusSection(section);
}

/**
 * The focus of a card whose element that had the focus (its focus point, a control of the app's
 * in it, or its move menu) a commit of the board took out of the DOM, in this order: (a)
 * the card is still on the board in a collapsed column → that column's strip; (b) the card is
 * still on the board with a focus point → that one; (c) its old column is collapsed → the
 * strip; (d) its old column has a card that takes the focus → the card at its place (clamped
 * to the last), else the nearest that does, the one below first; (e) none, and the column has
 * a collapse button → that; (f) the old column is still there → its section; (g) it is gone →
 * nothing. A loading column draws no card, so it has none. `quiet`: the card is one a drop moved,
 * and nothing scrolls.
 */
function refocus(root: HTMLElement, board: Board, lost: HeldCard, quiet: boolean): void {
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
      focusOn(target, quiet); // (a), (b)
      return;
    }
    break; // On the board, but nothing of it takes the focus: on to its old column.
  }
  const c = columnIndex(board, lost.column);
  const column = board.columns[c];
  const section = sections[c];
  if (!column || !section) return; // (g)
  if (column.collapsed) {
    const strip = stripButtonOf(section);
    if (strip) focusOn(strip, quiet); // (c)
    return;
  }
  const points = (column.loading ? [] : cardItems(section)).map(focusPointOf);
  if (points.some((point) => point !== null)) {
    const at = Math.min(lost.index, points.length - 1);
    for (let d = 0; d < points.length; d += 1) {
      for (const i of d === 0 ? [at] : [at + d, at - d]) {
        const point = points[i];
        if (point) {
          focusOn(point, quiet); // (d)
          return;
        }
      }
    }
  }
  const collapse = collapseButtonOf(section);
  if (collapse)
    focusOn(collapse, quiet); // (e)
  else focusSection(section, quiet); // (f)
}

/**
 * Whether `element` is the `<li>` of a card of the board of `root` that is no longer its focus
 * point: a plain card when the board stops moving cards, or a card that took a link or a button.
 */
function itemLeftTabOrder(root: HTMLElement, element: HTMLElement): boolean {
  if (!element.matches('li.flg-kanban-card')) return false;
  const at = cardOf(root, element);
  const section = at === null ? undefined : columnSections(root)[at.column];
  return (
    at !== null &&
    section !== undefined &&
    cardItems(section)[at.card] === element &&
    focusPointOf(element) !== element
  );
}

/**
 * The "focus lost" step of a commit: the held element that the commit took out, with the focus
 * dropped to the page, hands the focus to the nearest place on the board. The element that takes
 * it is held from its `focusin`. The move menu of a card that the commit closed counts as taken
 * out with the focus still in it, too: its items go, but the menu itself, where a pointer that
 * leaves it puts the focus, stays hidden in the DOM. So does the `<li>` of a card that the commit
 * took out of the tab order: the browser takes the focus off it, at once or a little later. An item
 * of a menu that stays open hands the focus to the first item of the menu that is on. `quiet`: the
 * held card is one a drop moved, whose focus goes on with no scroll (spec §3.7).
 */
function keepFocus(
  root: HTMLElement,
  board: Board,
  held: { current: Held | null },
  menu: OpenMenu,
  quiet: boolean,
): void {
  const now = held.current;
  if (now === null) return;
  const closed = now.kind === 'card' && now.inMenu && menu === null;
  const unstopped = now.kind === 'card' && !now.inMenu && itemLeftTabOrder(root, now.element);
  if (now.element.isConnected && !closed && !unstopped) {
    // Still there. Without the focus (a press on the page while the commit waited, whose `focusout`
    // let nothing go), it is let go, so a removal later does not pull the focus back. Else note
    // where it is now, so a removal later starts from its latest place.
    if (root.ownerDocument.activeElement !== now.element) {
      held.current = null;
      return;
    }
    held.current = heldAt(root, board, now.element, menu) ?? now;
    return;
  }
  held.current = null;
  const active = root.ownerDocument.activeElement;
  const inMenu = closed && active !== null && (moveMenuOf(root)?.contains(active) ?? false);
  const stillOn = unstopped && active === now.element;
  if (active !== null && active !== root.ownerDocument.body && !inMenu && !stillOn) return;
  if (now.kind === 'card' && now.inMenu && menu !== null) {
    // An item of the menu that stays open went (a column the app took out, a board that turned
    // sorted): the first item of the menu that is on takes the focus, not the card.
    const content = moveMenuOf(root);
    if (content) focusMenuEdge(content, 'Home');
    return;
  }
  if (now.kind === 'card') {
    refocus(root, board, now, quiet);
    return;
  }
  // A collapse button or a strip that this commit took out with the focus: the app changed the
  // column later than a press (an `onCollapsedChange` that waits). The column's button as it is
  // drawn now takes the focus; a column that went takes nothing.
  const c = columnIndex(board, now.column);
  const section = columnSections(root)[c];
  if (board.columns[c] && section) focusToggle(section, board.columns[c].collapsed);
}

/**
 * The place of the card `card` in the column `column`, at `index` when that is not `null`, or
 * `null` when it is not there.
 */
function placeOf(
  board: Board,
  column: KanbanKey,
  index: number | null,
  card: KanbanKey,
): { column: number; card: number } | null {
  const c = columnIndex(board, column);
  const cards = c < 0 ? [] : board.columns[c]!.cards;
  const k = index ?? cards.findIndex((candidate) => sameKey(candidate.key, card));
  const found = cards[k];
  return found !== undefined && sameKey(found.key, card) ? { column: c, card: k } : null;
}

/**
 * The step of a commit that follows a moved card (spec §3.7). It looks only at a commit whose
 * layout is not the one it last saw. The card at its new place: the focus follows when it is still
 * on the card (in its `<li>`, or on the strip of the target column, where the "focus lost" step
 * may have just put it) or nowhere (the page); someone who went elsewhere keeps their focus, with
 * no flash. The request goes either way. The card still at its old place (the app has not
 * answered yet): the request waits for the next layout. Anywhere else, or gone: the request goes.
 * Returns the request to keep.
 */
function follow(
  root: HTMLElement,
  board: Board,
  request: Follow,
  onFollowed: ((card: KanbanKey) => void) | undefined,
): Follow | null {
  const signature = layoutSignature(board);
  if (signature === request.signature) return request;
  const place = placeOf(board, request.column, request.index, request.card);
  if (place === null) {
    const waiting = placeOf(board, request.from.column, request.from.index, request.card);
    return waiting === null ? null : { ...request, signature };
  }
  const column = board.columns[place.column]!;
  const section = columnSections(root)[place.column];
  if (!section) return null;
  const strip = column.collapsed ? stripButtonOf(section) : null;
  const item = column.collapsed || column.loading ? undefined : cardItems(section)[place.card];
  const active = root.ownerDocument.activeElement;
  const onCard =
    active === null ||
    active === root.ownerDocument.body ||
    (strip !== null && active === strip) ||
    (item !== undefined && item.contains(active));
  if (!onCard) return null;
  if (column.collapsed) {
    if (strip) followTo(strip, request.kind);
    return null;
  }
  const point = focusPointOf(item);
  if (point) {
    const followed = request.kind === 'keys' ? () => onFollowed?.(request.card) : undefined;
    followTo(point, request.kind, followed);
  }
  return null;
}

/**
 * Gives the focus to `point`, the focus point of a moved card or the strip it went into, and shows
 * the card or the strip (spec §3.7), unless a drop moved it. It is shown when `point` has the focus
 * already, too: React gives the focus back to an element it moved within its parent and puts back
 * the scroll of every ancestor, and the menu gives it back without scrolling. `followed` runs once
 * `point` has the focus.
 *
 * A page that is inert at this commit takes no focus: a modal `Dialog` that the same update closes,
 * drawn after the board, closes in a layout effect of its own, which runs after this one. Then it
 * tries once more when the commit is over, if the focus is still nowhere, or on `point`: the
 * `Dialog` gives the focus back, without scrolling, to a card that stayed in its column.
 */
function followTo(point: HTMLElement, kind: 'keys' | 'drop', followed?: () => void): void {
  const isQuiet = kind === 'drop';
  if (focusOn(point, isQuiet)) {
    followed?.();
    return;
  }
  queueMicrotask(() => {
    const doc = point.ownerDocument;
    const now = doc.activeElement;
    if (!point.isConnected || (now !== null && now !== doc.body && now !== point)) return;
    if (focusOn(point, isQuiet)) followed?.();
  });
}

/**
 * Keeps the keyboard focus on a board (spec §3.7). When a commit of the board takes out the element
 * of a card that has the focus (its focus point, or a control of the app's in it), or takes the
 * `<li>` that has it out of the tab order, and the focus drops to the page, it goes to the nearest
 * place on the board (Claude chốt 9). After a press of a collapse button or a strip that had the
 * focus, the focus goes to the strip, or to the collapse button of the column that opened, if the
 * very next commit draws the column that way; otherwise the request is dropped (Claude chốt 10).
 * A collapse button or a strip that has the focus and leaves the DOM at a later commit (the app
 * changed the column itself) hands the focus to its column's button as it is drawn then: the
 * strip, else the collapse button, else the column's section.
 *
 * The board moves the focus only when its own commit took the held element out. One that leaves
 * outside a commit of the board (a control of the app's that its own render took out of a card) is
 * let go, and the focus stays where the page put it. The cost: a removal by the app followed in the
 * same task by a commit of the board (before the microtask) counts as the board's. A commit that
 * React runs as a view transition may change the DOM and run its layout effects up to 500 ms later
 * (a font or an image to wait for); the held element is kept until then, and let go then if it
 * lost the focus meanwhile (a press on the page). The cost: within that wait, a control of the
 * app's that its own render took out of a card counts as the board's too.
 *
 * `menu` is the card whose move menu is open. The focus in that menu stands for the card: a commit
 * that closes the menu with the focus still in it (the menu has nothing to give it back to, as when
 * its card went into a loading column or left the data, or the board stopped moving cards and took
 * the menu out) hands the focus on from where the card stood when the menu last saw it, as for a
 * focus point that the commit took out. A commit that takes out the item that has the focus while
 * the menu stays open (a column that went, a board that turned sorted) gives the focus to the first
 * item of the menu that is on.
 *
 * `followMove` asks the focus to follow a card the board asked the app to move: at the first
 * commit with another layout that shows the card at its new place (anywhere in another target
 * column, at the asked index within its own), after the "focus lost" step.
 * A move by the keys or the menu that the focus follows into an open column calls `onFollowed`,
 * once the focus is on the card.
 */
export function useCardFocus(
  rootRef: RefObject<HTMLDivElement | null>,
  board: Board,
  onFollowed?: (card: KanbanKey) => void,
  menu: OpenMenu = null,
): {
  focusAfterToggle(column: KanbanKey, collapsed: boolean): void;
  release(element: HTMLElement): void;
  followMove(move: KanbanCardMove, kind: 'keys' | 'drop'): void;
} {
  /** The board of the commit that changed the DOM last. */
  const latest = useRef(board);
  const held = useRef<Held | null>(null);
  const pending = useRef<Pending | null>(null);
  const following = useRef<Follow | null>(null);
  // A press asks for a commit of its own, so the request is judged at the commit of the press
  // even when a controlled column's app leaves its state as it was.
  const [, commit] = useReducer((n: number) => n + 1, 0);
  // Set once a commit of the board has changed the DOM (this runs after the changes of the whole
  // board, before any microtask), cleared when its layout effects run. React can wait up to 500 ms
  // between the two when the commit is a view transition that waits for a font or an image; until
  // the effect below has judged the held element, nothing else lets go of it.
  const inCommit = useRef(false);
  // The card of the open move menu, as the commit shows it.
  const openMenu = useRef<OpenMenu>(null);
  // The board and the menu are written before the layout effects of the commit, in which the menu
  // that opens takes the focus, and the one that closes gives it to its card, maybe at a new place:
  // `focusin` reads that place on the board of this commit, not of the last one.
  useWriteOnCommit(() => {
    inCommit.current = true;
    latest.current = board;
    openMenu.current = menu;
  });

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      held.current =
        target instanceof HTMLElement
          ? heldAt(root, latest.current, target, openMenu.current)
          : null;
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
        if (inCommit.current || held.current !== record || !element.isConnected) return;
        if (element.ownerDocument.activeElement !== element) held.current = null;
      });
    };
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    // A held element that left the DOM outside a commit of the board (a control of the app's that
    // its own render took out of a card) is let go. A commit's DOM changes and its layout effects
    // mostly run in one task, so the effect below has judged a removal of the board's own before
    // this runs, in a microtask; when React waits between the two, `inCommit` says so.
    const observer =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (inCommit.current) return;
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

  // Every commit. Nothing returns before the flag is cleared, nor between the two steps at the end.
  useIsoLayoutEffect(() => {
    inCommit.current = false;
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
    // A card that a drop moved keeps the page where it is: its `<li>` mounted again in another
    // column, or its column collapsed, and the focus goes on to it with no scroll.
    const now = held.current;
    const drop = following.current;
    const quiet =
      drop !== null && drop.kind === 'drop' && now?.kind === 'card' && sameKey(drop.card, now.card);
    keepFocus(root, board, held, openMenu.current, quiet);
    if (following.current !== null) {
      following.current = follow(root, board, following.current, onFollowed);
    }
  });

  const focusAfterToggle = useCallback((column: KanbanKey, collapsed: boolean) => {
    pending.current = { column, collapsed };
    commit();
  }, []);
  // Asked before the app hears of the move, so an answer the app commits at once finds it. The
  // place is the board's to check only where it knows it.
  const followMove = useCallback((move: KanbanCardMove, kind: 'keys' | 'drop') => {
    const now = latest.current;
    const target = now.columns[columnIndex(now, move.to.column)];
    const placed = !now.sorted && target !== undefined && !target.collapsed && !target.loading;
    following.current = {
      card: move.card,
      from: { column: move.from.column, index: move.from.index },
      column: move.to.column,
      index: placed && sameKey(move.to.column, move.from.column) ? move.to.index : null,
      signature: layoutSignature(now),
      kind,
    };
  }, []);
  // A button pressed without the focus (a click in Safari, or after the focus left it in the same
  // task, before the hook let it go) is not where the focus is: it is not held.
  const release = useCallback((element: HTMLElement) => {
    if (held.current?.element === element) held.current = null;
  }, []);
  return useMemo(
    () => ({ focusAfterToggle, release, followMove }),
    [focusAfterToggle, release, followMove],
  );
}
