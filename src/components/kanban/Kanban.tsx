'use client';

import { clsx } from 'clsx';
import { forwardRef, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react';
import { markPart } from '../../internal/collect-children';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { mergeRefs } from '../../internal/merge-refs';
import { isMenuKey } from '../../internal/menu-key';
import { isApplePlatform, useApplePlatform } from '../../internal/platform';
import { useAnnounce } from '../../internal/use-announce';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import {
  appControlAt,
  cardItems,
  cardOf,
  columnSections,
  elementAt,
  focusPointOf,
  handleAt,
  handleOf,
  moveMenuOf,
  pointOf,
  stripButtonOf,
} from './kanban-dom';
import {
  askOf,
  menuState,
  moveSideways,
  moveToColumn,
  moveWithin,
  sameKey,
  sentenceOf,
} from './kanban-move';
import type { CardAt, MenuState, MoveResult } from './kanban-move';
import { cardAbove, cardBelow, edgeCard, sideTarget } from './kanban-nav';
import type { NavPoint } from './kanban-nav';
import { readBoard } from './kanban-structure';
import type { Board, BoardColumn } from './kanban-structure';
import { defaultKanbanLabels } from './labels';
import { ColumnView } from './parts/Column';
import { MoveMenu } from './parts/MoveMenu';
import type { MoveChoice } from './parts/MoveMenu';
import { StripView } from './parts/Strip';
import type { KanbanCardProps, KanbanColumnProps, KanbanKey, KanbanProps } from './types';
import { useCardFocus } from './use-card-focus';
import { useScrollEdges } from './use-scroll-edges';

export type {
  KanbanCanMove,
  KanbanCardLinkProps,
  KanbanCardMove,
  KanbanCardProps,
  KanbanColumnProps,
  KanbanKey,
  KanbanOrder,
  KanbanProps,
  KanbanTone,
} from './types';
export type { KanbanLabels } from './labels';

const LEVELS: readonly unknown[] = [2, 3, 4, 5, 6];
const ARROWS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** How long a card that the keys or the menu moved stays marked as just moved (spec §3.7). */
export const MOVED_MS = 1000;

const W_MOVES_WITHOUT_HANDLER =
  '<Kanban> canMove or order is set without onCardMove; it has no effect, and the board stays read-only.';
const W_ORDER = "<Kanban> order is 'manual' or 'sorted'; 'manual' is used.";

/** The width a `columnWidth` gives, or `null` when it is not a usable length. */
function widthOf(columnWidth: unknown): string | null {
  if (typeof columnWidth === 'number') {
    return Number.isFinite(columnWidth) && columnWidth > 0 ? `${columnWidth}px` : null;
  }
  if (typeof columnWidth === 'string') {
    const text = columnWidth.trim();
    // A number with no unit ("300") is no CSS length: the columns would fall back to the width of
    // their content without a word, so it is refused as a bad number is.
    return text === '' || !Number.isNaN(Number(text)) ? null : columnWidth;
  }
  return null;
}

/** The move menu of a card, open or not: a closed one keeps its card, for the focus it gives back. */
interface MenuOf {
  open: boolean;
  key: KanbanKey;
  /** The column of the card when it opened. */
  column: KanbanKey;
  /** Whether each column takes the card, by the column's key: asked once, when it opened. */
  answers: Map<KanbanKey, boolean>;
}

/** The place of the first card of `board` with the key `key`. */
function placeOfCard(board: Board, key: KanbanKey): CardAt | null {
  for (let column = 0; column < board.columns.length; column += 1) {
    const cards = board.columns[column]!.cards;
    const card = cards.findIndex((candidate) => sameKey(candidate.key, key));
    if (card >= 0) return { column, card };
  }
  return null;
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
 * Measures the vertical middles of the board's places for ←/→ (spec §3.5): the middle of a card's
 * `<li>`, or of a strip's button, read when the key is pressed. The places of one press are looked
 * up once.
 */
function centres(root: HTMLElement): (point: NavPoint) => number {
  const sections = columnSections(root);
  const items = new Map<number, HTMLElement[]>();
  return (point) => {
    const section = sections[point.column];
    if (!section) return 0;
    let box: HTMLElement | null | undefined;
    if (point.card === null) {
      box = stripButtonOf(section);
    } else {
      let cards = items.get(point.column);
      if (!cards) {
        cards = cardItems(section);
        items.set(point.column, cards);
      }
      box = cards[point.card];
    }
    if (!box) return 0;
    const { top, height } = box.getBoundingClientRect();
    return top + height / 2;
  };
}

/**
 * A board of columns of cards. It moves cards (with the keys and a move menu) when `onCardMove` is
 * given, and is read-only without it. The columns and cards are read from `children` without
 * rendering them, so write them in the component that renders the Kanban.
 */
export const Kanban = forwardRef<HTMLDivElement, KanbanProps>(function Kanban(
  {
    children,
    columnWidth,
    headingLevel: levelProp = 3,
    renderLink,
    locale = 'en-US',
    labels,
    onCardMove,
    canMove,
    order,
    className,
    style,
    onKeyDown,
    onMouseDown,
    onPointerDown,
    onClick,
    onContextMenu,
    ...props
  },
  ref,
) {
  const words = withDefaults(defaultKanbanLabels, labels);
  const [toggled, setToggled] = useState<ReadonlyMap<KanbanKey, boolean>>(() => new Map());
  const movable = typeof onCardMove === 'function';
  if ((canMove !== undefined || order !== undefined) && !movable) devWarn(W_MOVES_WITHOUT_HANDLER);
  let sorted = order === 'sorted';
  if (order !== undefined && order !== 'manual' && order !== 'sorted') {
    devWarn(W_ORDER);
    sorted = false;
  }
  const board = readBoard(children, devWarn, toggled, { movable, sorted });
  const id = useId();
  const helpId = `${id}-help`;
  const menuId = `${id}-menu`;
  // The server and the first client render say "Control"; an Apple system is known after mount.
  const modifier = useApplePlatform() === true ? 'Command' : 'Control';
  const { region, announce } = useAnnounce();
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, rootRef), [ref]);
  // The card that the keys or the menu just moved, marked through every render of the app until
  // its time is up; a later move takes the mark over (spec §3.7).
  const [moved, setMoved] = useState<{ key: KanbanKey } | null>(null);
  const movedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onFollowed = useCallback((key: KanbanKey) => {
    clearTimeout(movedTimer.current);
    setMoved({ key });
    movedTimer.current = setTimeout(() => setMoved(null), MOVED_MS);
  }, []);
  useEffect(() => () => clearTimeout(movedTimer.current), []);

  // The move menu (spec §3.6): the card it is about, and the answers `canMove` gave when it opened.
  const [menu, setMenu] = useState<MenuOf | null>(null);
  const reopen = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reopen.current), []);
  // The focus point a menu key was pressed on, until the `contextmenu` that the browser sends for
  // that key, another key or a press (spec §3.5).
  const menuKeyTarget = useRef<EventTarget | null>(null);
  // Whose menu was open when the last press began; `undefined` with no press to go by.
  const openAtPress = useRef<{ key: KanbanKey } | null | undefined>(undefined);
  const closeMenu = useCallback(
    () => setMenu((now) => (now?.open ? { ...now, open: false } : now)),
    [],
  );
  // Where its card stands in this render. A menu that cannot stay open closes for good: the card
  // coming back, or the board moving cards again, does not open it again.
  const menuAt = menu?.open ? menuPlace(board, menu) : null;
  if (menu?.open && menuAt === null) setMenu({ ...menu, open: false });
  // What it lists, read again on every render from the answers it was given, so it follows its card
  // through a change of the layout. A column added while it is open is asked once, so `canMove`
  // may run during a render, by design.
  let menuView: MenuState | null = null;
  if (menu !== null && menuAt !== null) {
    const { answers } = menu;
    const ask = askOf(canMove, devWarn);
    menuView = menuState(board, menuAt, (card, from, to) => {
      let takes = answers.get(to.key);
      if (takes === undefined) {
        takes = ask(card, from, to) === true;
        answers.set(to.key, takes);
      }
      return takes ? true : '';
    });
  }
  const menuShown = menu !== null && menuView !== null ? { key: menu.key, id: menuId } : null;
  // The focus in the open menu stands for its card (see `menuHome`).
  const { focusAfterToggle, release, followMove } = useCardFocus(
    rootRef,
    board,
    onFollowed,
    menuShown,
  );

  // The card of the menu as it is drawn now, found by its key: read after the commit, so a card that
  // the app moved in the same commit is found at its new place.
  const drawnMenuCard = () => {
    const root = rootRef.current;
    const at = root && menu ? placeOfCard(board, menu.key) : null;
    const section = root && at ? columnSections(root)[at.column] : undefined;
    if (!at || !section) return null;
    const column = board.columns[at.column]!;
    const item = column.collapsed || column.loading ? undefined : cardItems(section)[at.card];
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
  // A row of columns that overflows with nothing inside for Tab (every column a plain one that
  // fits) is a stop of its own, named as the board is (spec §3.5).
  useScrollEdges(scrollerRef, scrollerRef, {
    axis: 'x',
    name: { 'aria-labelledby': props['aria-labelledby'], 'aria-label': props['aria-label'] },
  });

  let headingLevel = levelProp;
  if (!LEVELS.includes(levelProp)) {
    devWarn('<Kanban> headingLevel is 2, 3, 4, 5 or 6; 3 is used.');
    headingLevel = 3;
  }
  let width: string | null = null;
  if (columnWidth !== undefined) {
    width = widthOf(columnWidth);
    if (width === null) {
      devWarn('<Kanban> columnWidth is a number of pixels above 0 or a CSS length; 300px is used.');
    }
  }

  // `pressed` is the button that was pressed: the focus follows to the strip, or to the collapse
  // button of the column that opened, only when it was on that button (spec §3.7).
  const toggle = (column: BoardColumn, next: boolean, pressed: HTMLElement) => {
    if (column.props.collapsed === undefined) {
      setToggled((previous) => new Map(previous).set(column.key, next));
    }
    if (pressed.ownerDocument.activeElement === pressed) focusAfterToggle(column.key, next);
    else release(pressed);
    column.props.onCollapsedChange?.(next);
  };

  // One move of the card at `at`, whichever way it came (spec §3.3, §3.8): the app is told once,
  // the sentence is said at once, before the app answers, and the focus follows the card once the
  // app has moved it. The focus is asked first, so an answer the app commits at once finds it. A
  // held key says that a card is locked, or that the board is sorted, once.
  const perform = (
    result: MoveResult | null,
    at: CardAt,
    repeat: boolean,
    kind: 'keys' | 'drop',
  ): void => {
    const card = board.columns[at.column]?.cards[at.card];
    if (result === null || card === undefined) return;
    switch (result.kind) {
      case 'move':
        followMove(result.move, kind);
        onCardMove?.(result.move);
        announce(sentenceOf(board, result.move, words));
        break;
      case 'refused':
        announce(
          words.cannotMove(card.name, result.column.name, result.reason || words.cannotDrop),
        );
        break;
      case 'locked':
        if (!repeat) announce(words.cardLocked(card.name));
        break;
      case 'sorted':
        if (!repeat) announce(words.orderSorted);
        break;
    }
  };

  // Opens the move menu of the card at `at`; `canMove` is asked now, once for each other column.
  // Asked while a menu is open, it closes that one and opens afresh a task later: a press that asks
  // has light-dismissed the open one already, and the browser says so a task later.
  const openMenu = (at: CardAt) => {
    const card = board.columns[at.column]!.cards[at.card]!;
    const answers = new Map<KanbanKey, boolean>();
    const ask = askOf(canMove, devWarn);
    menuState(board, at, (moving, from, to) => {
      const answer = ask(moving, from, to);
      answers.set(to.key, answer === true);
      return answer;
    });
    const next: MenuOf = {
      open: true,
      key: card.key,
      column: board.columns[at.column]!.key,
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

  // A choice in the menu moves its card as the keys do; its own column only closes the menu.
  const chooseMove = (choice: MoveChoice) => {
    if (menuAt === null) return;
    if ('column' in choice) {
      const move = moveToColumn(board, menuAt, choice.column);
      if (move !== null) perform({ kind: 'move', move }, menuAt, false, 'keys');
    } else {
      perform(moveWithin(board, menuAt, choice.step), menuAt, false, 'keys');
    }
  };

  // The arrow keys of spec §3.5, caught at the root on their way up from a card's focus point or a
  // strip's button. A key the board handles is cancelled even where it goes nowhere (an edge), so
  // the column and the page do not scroll instead. `board` is the one of the last commit.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const menuKey = isMenuKey(event);
    // Any other key ends the wait for the `contextmenu` of a menu key.
    if (!menuKey) menuKeyTarget.current = null;
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    // Shift+F10 and the ContextMenu key on the focus point of a card open its move menu, or say
    // that a locked card is locked. Either way the key is cancelled, and so is the `contextmenu`
    // that the browser may still send for it. A held key does it once. A duplicate card says
    // nothing, as with the move keys.
    if (movable && menuKey) {
      const root = rootRef.current;
      const point = root ? pointOf(root, event.target) : null;
      const at =
        point !== null && point.card !== null ? { column: point.column, card: point.card } : null;
      const card = at ? board.columns[at.column]?.cards[at.card] : undefined;
      if (at && card && !card.duplicate && (card.movable || card.props.locked === true)) {
        event.preventDefault();
        menuKeyTarget.current = event.target;
        if (event.repeat) return;
        if (card.movable) openMenu(at);
        else announce(words.cardLocked(card.name));
        return;
      }
    }
    // The move keys: the modifier of the platform (⌘ on Apple systems, else Control) and Shift
    // with an arrow, on a card of a movable board, with no other modifier.
    if (movable && event.shiftKey && !event.altKey && ARROWS.includes(event.key)) {
      const apple = isApplePlatform();
      const modifier = apple ? event.metaKey : event.ctrlKey;
      const other = apple ? event.ctrlKey : event.metaKey;
      const root = rootRef.current;
      const point = modifier && !other && root ? pointOf(root, event.target) : null;
      if (point !== null && point.card !== null) {
        event.preventDefault();
        const at: CardAt = { column: point.column, card: point.card };
        const result =
          event.key === 'ArrowUp' || event.key === 'ArrowDown'
            ? moveWithin(board, at, event.key === 'ArrowUp' ? -1 : 1)
            : moveSideways(board, at, event.key === 'ArrowLeft' ? -1 : 1, askOf(canMove, devWarn));
        perform(result, at, event.repeat, 'keys');
        return;
      }
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const root = rootRef.current;
    if (!root) return;
    const at = pointOf(root, event.target);
    if (at === null) return;
    let target: NavPoint | null;
    if (at.card !== null) {
      const here = { column: at.column, card: at.card };
      const inColumn = (card: number | null) =>
        card === null ? null : { column: at.column, card };
      switch (event.key) {
        case 'ArrowUp':
          target = inColumn(cardAbove(board, here));
          break;
        case 'ArrowDown':
          target = inColumn(cardBelow(board, here));
          break;
        case 'Home':
          target = inColumn(edgeCard(board, at.column, 'first'));
          break;
        case 'End':
          target = inColumn(edgeCard(board, at.column, 'last'));
          break;
        case 'ArrowLeft':
          target = sideTarget(board, at, -1, centres(root));
          break;
        case 'ArrowRight':
          target = sideTarget(board, at, 1, centres(root));
          break;
        default:
          return;
      }
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      target = sideTarget(board, at, event.key === 'ArrowLeft' ? -1 : 1, centres(root));
    } else {
      return; // A strip's button takes no other key of the board's.
    }
    event.preventDefault();
    // Not `preventScroll`: the browser scrolls the card or the column into view, and at narrow
    // widths the row snaps to the column that has the focus.
    if (target !== null) elementAt(root, target)?.focus();
  };

  // A press on a card is not a press on text: the browser would select it, or focus the nearest
  // ancestor that takes focus (the column body). The press is cancelled and the card's focus point
  // takes the focus, unless it fell on a control of the app's inside the card (spec §3.4).
  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (!movable || event.button !== 0) return;
    const root = rootRef.current;
    const at = root ? cardOf(root, event.target) : null;
    if (!root || at === null || !(event.target instanceof Element)) return;
    const section = columnSections(root)[at.column];
    const item = section ? cardItems(section)[at.card] : undefined;
    if (!item || appControlAt(item, event.target)) return;
    event.preventDefault();
    focusPointOf(item)?.focus({ preventScroll: true });
  };

  // A press ends the wait for the `contextmenu` of a menu key, so a right press keeps the browser's
  // menu. It notes whose move menu is open as it begins: it light-dismisses that menu before the
  // click on a handle comes.
  const handlePointerDown = () => {
    menuKeyTarget.current = null;
    openAtPress.current = menu?.open ? { key: menu.key } : null;
  };

  // A click on a card's handle, from a press, a tap, or Enter and Space (a screen reader's cursor):
  // it closes the menu of that card, and opens it for any other. One from a press goes by the menu
  // open when the press began; one from the keyboard or from code (`detail` 0), by the menu open now.
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const pressed = openAtPress.current;
    openAtPress.current = undefined;
    const root = rootRef.current;
    const at = movable && root ? handleAt(root, event.target) : null;
    const card = at ? board.columns[at.column]?.cards[at.card] : undefined;
    if (!at || !card?.movable) return;
    const now = menu?.open ? { key: menu.key } : null;
    const open = event.detail !== 0 && pressed !== undefined ? pressed : now;
    if (open !== null && sameKey(open.key, card.key)) closeMenu();
    else openMenu(at);
  };

  // The `contextmenu` that the browser sends for a menu key goes to the focus point it was pressed
  // on, or to the item of the menu that the key opened, which has the focus by then: it is
  // cancelled, once. A right press has no key before it (spec §3.5).
  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const waiting = menuKeyTarget.current;
    menuKeyTarget.current = null;
    const root = rootRef.current;
    if (waiting === null || !root) return;
    const { target } = event;
    const inMenu = target instanceof Node && (moveMenuOf(root)?.contains(target) ?? false);
    if (target === waiting || inMenu) event.preventDefault();
  };

  const named = props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined;
  const rootStyle: CSSProperties | undefined =
    width === null ? style : ({ '--flg-kanban-column-width': width, ...style } as CSSProperties);
  return (
    <div
      ref={mergedRef}
      role={named ? 'group' : undefined}
      {...props}
      className={clsx('flg-kanban', className)}
      style={rootStyle}
      data-movable={movable ? '' : undefined}
      data-order={movable ? (sorted ? 'sorted' : 'manual') : undefined}
      onKeyDown={composeEventHandlers(onKeyDown, handleKeyDown)}
      onMouseDown={composeEventHandlers(onMouseDown, handleMouseDown)}
      onPointerDown={composeEventHandlers(onPointerDown, handlePointerDown)}
      onClick={composeEventHandlers(onClick, handleClick)}
      onContextMenu={composeEventHandlers(onContextMenu, handleContextMenu)}
    >
      <div ref={scrollerRef} className="flg-kanban-scroller">
        {board.columns.map((column) =>
          column.collapsed ? (
            <StripView
              key={column.reactKey}
              column={column}
              headingLevel={headingLevel}
              labels={words}
              locale={locale}
              onToggle={toggle}
            />
          ) : (
            <ColumnView
              key={column.reactKey}
              column={column}
              headingLevel={headingLevel}
              labels={words}
              locale={locale}
              renderLink={renderLink}
              helpId={movable ? helpId : undefined}
              moved={moved}
              menu={menuShown}
              onToggle={toggle}
            />
          ),
        )}
      </div>
      {movable ? (
        <>
          <p className="flg-visually-hidden" id={helpId}>
            {words.keyHelp(modifier, board.sorted)}
          </p>
          {region}
          <MoveMenu
            id={menuId}
            reference={menuHandle}
            restoreFocusTo={menuHome}
            open={menuView !== null}
            name={menuAt === null ? '' : board.columns[menuAt.column]!.cards[menuAt.card]!.name}
            state={menuView}
            labels={words}
            onChoose={chooseMove}
            onClose={closeMenu}
          />
        </>
      ) : null}
    </div>
  );
});

/**
 * A column of a Kanban. It renders nothing itself: the Kanban reads its props. Write it as a
 * child of the Kanban.
 */
export const KanbanColumn = markPart(function KanbanColumn(props: KanbanColumnProps): null {
  void props;
  devWarn(
    '<KanbanColumn> rendered outside <Kanban>. Write the columns as children of the Kanban: a component of your own that renders a KanbanColumn is not read.',
  );
  return null;
}, 'kanban-column');

/**
 * A card of a column. It renders nothing itself: the Kanban reads its props. Write it as a child
 * of a KanbanColumn.
 */
export const KanbanCard = markPart(function KanbanCard(props: KanbanCardProps): null {
  void props;
  devWarn(
    '<KanbanCard> rendered outside <Kanban>. Write the cards as children of a KanbanColumn: a component of your own that renders a KanbanCard is not read.',
  );
  return null;
}, 'kanban-card');
