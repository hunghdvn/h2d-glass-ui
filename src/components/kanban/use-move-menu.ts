import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, RefObject } from 'react';
import { isMenuKey } from '../../internal/menu-key';
import { devWarn } from '../../internal/warn';
import {
  columnSections,
  focusPointOf,
  handleAt,
  handleOf,
  itemAt,
  moveMenuOf,
  pointOf,
  stripButtonOf,
} from './kanban-dom';
import { askOf, menuState, placeOfCard, sameKey } from './kanban-move';
import type { CardAt, MenuState } from './kanban-move';
import type { Board } from './kanban-structure';
import type { KanbanLabels } from './labels';
import type { MoveMenuProps } from './parts/MoveMenu';
import type { KanbanCanMove, KanbanKey } from './types';

export interface MoveMenuOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  board: Board;
  canMove: KanbanCanMove | undefined;
  /** The id of the menu's content: `${useId()}-menu`. */
  id: string;
  labels: KanbanLabels;
  /** The board's live region: a locked card's menu key says `cardLocked`. */
  announce: (message: string) => void;
  /** A card is being dragged: the menu closes for good (spec §3.6). */
  dragging?: boolean;
}

export interface MoveMenuControls {
  /** The card of the open menu, for `CardView` and `useCardFocus` (RF2); `null` while closed. */
  shown: { key: KanbanKey; id: string } | null;
  /** Where that card stands in this render. */
  at: CardAt | null;
  /** Everything `<MoveMenu>` takes but `onChoose`, which stays in Kanban (it calls `perform`). */
  props: Omit<MoveMenuProps, 'onChoose'>;
  open(at: CardAt): void;
  close(): void;
  /** The menu keys of spec §3.5; `true` when it handled the key. */
  onKeyDown(event: KeyboardEvent<HTMLDivElement>): boolean;
  onPointerDown(): void;
  onClick(event: MouseEvent<HTMLDivElement>): void;
  onContextMenu(event: MouseEvent<HTMLDivElement>): void;
}

/**
 * The move menu of a card, open or not: a closed one keeps its card, for the focus it gives back.
 */
interface MenuOf {
  open: boolean;
  key: KanbanKey;
  /** The column of the card when it opened. */
  column: KanbanKey;
  /** Whether each column takes the card, by the column's key: asked once, when it opened. */
  answers: Map<KanbanKey, boolean>;
}

/**
 * Where the card of an open move menu stands on `board`, or `null` when the menu cannot stay open:
 * the card is gone, is in another column than the one it opened in (the app moved it: the menu
 * would list the wrong columns, under a handle that has gone), cannot move (the board stopped
 * moving cards, or it is locked), or is not drawn (its column is collapsed or loading), so it has
 * no handle to open under.
 */
function menuPlace(board: Board, menu: MenuOf): CardAt | null {
  const at = placeOfCard(board, menu.key);
  const column = at ? board.columns[at.column]! : null;
  if (at === null || column === null || !sameKey(column.key, menu.column)) return null;
  if (column.collapsed || column.loading) return null;
  return column.cards[at.card]!.movable ? at : null;
}

/**
 * The one move menu of a board (spec §3.6): the card it is about, the answers `canMove` gave when
 * it opened, the menu keys, the handles and the `contextmenu` of a menu key. Its open card goes to
 * `useCardFocus`, so the menu and the keys share one order of the focus (spec §3.7).
 */
export function useMoveMenu({
  rootRef,
  board,
  canMove,
  id,
  labels,
  announce,
  dragging = false,
}: MoveMenuOptions): MoveMenuControls {
  const [menu, setMenu] = useState<MenuOf | null>(null);
  const reopen = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reopen.current), []);
  // The focus point a menu key was pressed on, until the `contextmenu` that the browser sends for
  // that key, another key or a press (spec §3.5).
  const menuKeyTarget = useRef<EventTarget | null>(null);
  // Whose menu was open when the last press began; `undefined` with no press to go by.
  const openAtPress = useRef<{ key: KanbanKey } | null | undefined>(undefined);
  const close = useCallback(
    () => setMenu((now) => (now?.open ? { ...now, open: false } : now)),
    [],
  );
  // Where its card stands in this render. A menu that cannot stay open, or that a drag starts
  // under, closes for good: the card coming back, the board moving cards again, or the drag
  // ending, does not open it again.
  const at = menu?.open && !dragging ? menuPlace(board, menu) : null;
  if (menu?.open && at === null) setMenu({ ...menu, open: false });
  // What it lists, read again on every render from the answers it was given, so it follows its card
  // through a change of the layout. A column added while it is open is asked once, so `canMove`
  // may run during a render, by design.
  let view: MenuState | null = null;
  if (menu !== null && at !== null) {
    const { answers } = menu;
    const ask = askOf(canMove, devWarn);
    view = menuState(board, at, (card, from, to) => {
      let takes = answers.get(to.key);
      if (takes === undefined) {
        takes = ask(card, from, to) === true;
        answers.set(to.key, takes);
      }
      return takes ? true : '';
    });
  }
  const shown = menu !== null && view !== null ? { key: menu.key, id } : null;

  // The card of the menu as it is drawn now, found by its key: read after the commit, so a card
  // that the app moved in the same commit is found at its new place.
  const drawnMenuCard = () => {
    const root = rootRef.current;
    const place = root && menu ? placeOfCard(board, menu.key) : null;
    const section = root && place ? columnSections(root)[place.column] : undefined;
    if (!root || !place || !section) return null;
    const column = board.columns[place.column]!;
    const item = column.collapsed || column.loading ? undefined : itemAt(root, place);
    return { column, section, item };
  };
  // The menu opens under the handle of its card.
  const menuHandle = (): HTMLElement | null => {
    const item = drawnMenuCard()?.item;
    return item ? handleOf(item) : null;
  };
  // A menu that closes gives the focus to its card, wherever it stands after the commit: its focus
  // point, or the strip of its column when that is collapsed; never the handle (spec §3.6). A card
  // that is not drawn (in a loading column) or has gone gives nothing here, and a menu that the
  // board takes out (it stopped moving cards) asks nothing: the "focus lost" step of `useCardFocus`
  // takes the focus on from where the card stood, as after the same move by the keys. That step
  // may focus a column, which this cannot: it is read on every press while the menu is open, so it
  // must not change the DOM.
  const menuHome = (): HTMLElement | null => {
    const drawn = drawnMenuCard();
    if (!drawn) return null;
    return drawn.column.collapsed ? stripButtonOf(drawn.section) : focusPointOf(drawn.item);
  };

  // Opens the move menu of the card at `place`; `canMove` is asked now, once for each other column.
  // Asked while a menu is open, it closes that one and opens afresh a task later: a press that asks
  // has light-dismissed the open one already, and the browser says so a task later.
  const open = (place: CardAt) => {
    const card = board.columns[place.column]!.cards[place.card]!;
    const answers = new Map<KanbanKey, boolean>();
    const ask = askOf(canMove, devWarn);
    menuState(board, place, (moving, from, to) => {
      const answer = ask(moving, from, to);
      answers.set(to.key, answer === true);
      return answer;
    });
    const next: MenuOf = {
      open: true,
      key: card.key,
      column: board.columns[place.column]!.key,
      answers,
    };
    clearTimeout(reopen.current);
    if (menu?.open) {
      setMenu({ ...menu, open: false });
      reopen.current = setTimeout(() => setMenu(next), 0);
    } else {
      setMenu(next);
    }
  };

  // Shift+F10 and the ContextMenu key on the focus point of a card open its move menu, or say that
  // a locked card is locked. Either way the key is cancelled, and so is the `contextmenu` that the
  // browser may still send for it. A held key does it once. A duplicate card says nothing, as with
  // the move keys. In the open menu (a held key repeats into the menu it opened) the key is
  // cancelled too, with its `contextmenu`, and the menu stays.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    const menuKey = isMenuKey(event);
    // Any other key ends the wait for the `contextmenu` of a menu key.
    if (!menuKey) menuKeyTarget.current = null;
    if (!menuKey || !board.movable) return false;
    if (event.defaultPrevented || event.nativeEvent.isComposing) return false;
    const root = rootRef.current;
    const { target } = event;
    const content = view !== null && root ? moveMenuOf(root) : null;
    if (content && target instanceof Node && content.contains(target)) {
      event.preventDefault();
      menuKeyTarget.current = target;
      return true;
    }
    const point = root ? pointOf(root, target) : null;
    const place =
      point !== null && point.card !== null ? { column: point.column, card: point.card } : null;
    const card = place ? board.columns[place.column]?.cards[place.card] : undefined;
    if (!place || !card || card.duplicate || !(card.movable || card.props.locked === true)) {
      return false;
    }
    event.preventDefault();
    menuKeyTarget.current = event.target;
    if (event.repeat) return true;
    if (card.movable) open(place);
    else announce(labels.cardLocked(card.name));
    return true;
  };

  // A press ends the wait for the `contextmenu` of a menu key, so a right press keeps the browser's
  // menu. It notes whose move menu is open as it begins: it light-dismisses that menu before the
  // click on a handle comes.
  const onPointerDown = () => {
    menuKeyTarget.current = null;
    openAtPress.current = menu?.open ? { key: menu.key } : null;
  };

  // A click on a card's handle, from a press, a tap, or Enter and Space (a screen reader's cursor):
  // it closes the menu of that card, and opens it for any other. One from a press goes by the menu
  // open when the press began; one from the keyboard or from code (`detail` 0), by the menu open
  // now.
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const pressed = openAtPress.current;
    openAtPress.current = undefined;
    const root = rootRef.current;
    const place = board.movable && root ? handleAt(root, event.target) : null;
    const card = place ? board.columns[place.column]?.cards[place.card] : undefined;
    if (!place || !card?.movable) return;
    const now = menu?.open ? { key: menu.key } : null;
    const opened = event.detail !== 0 && pressed !== undefined ? pressed : now;
    if (opened !== null && sameKey(opened.key, card.key)) close();
    else open(place);
  };

  // The `contextmenu` that the browser sends for a menu key goes to the focus point it was pressed
  // on, or to the item of the menu that the key opened, which has the focus by then: it is
  // cancelled, once. A right press has no key before it (spec §3.5).
  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const waiting = menuKeyTarget.current;
    menuKeyTarget.current = null;
    const root = rootRef.current;
    if (waiting === null || !root) return;
    const { target } = event;
    const inMenu = target instanceof Node && (moveMenuOf(root)?.contains(target) ?? false);
    if (target === waiting || inMenu) event.preventDefault();
  };

  const card = at === null ? undefined : board.columns[at.column]!.cards[at.card];
  return {
    shown,
    at,
    props: {
      id,
      reference: menuHandle,
      restoreFocusTo: menuHome,
      open: view !== null,
      name: card === undefined ? '' : card.name,
      state: view,
      labels,
      onClose: close,
    },
    open,
    close,
    onKeyDown,
    onPointerDown,
    onClick,
    onContextMenu,
  };
}
