'use client';

import { clsx } from 'clsx';
import { forwardRef, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { markPart } from '../../internal/collect-children';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { mergeRefs } from '../../internal/merge-refs';
import { isApplePlatform, useApplePlatform } from '../../internal/platform';
import { useAnnounce } from '../../internal/use-announce';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import { BoardMotion } from './board-motion';
import {
  appControlAt,
  cardItems,
  cardOf,
  columnSections,
  elementAt,
  focusPointOf,
  itemAt,
  pointOf,
  stripButtonOf,
} from './kanban-dom';
import { askOf, moveSideways, moveToColumn, moveWithin, sentenceOf } from './kanban-move';
import type { CardAt, MoveResult } from './kanban-move';
import { cardAbove, cardBelow, edgeCard, sideTarget } from './kanban-nav';
import type { NavPoint } from './kanban-nav';
import { layoutSignature, readBoard } from './kanban-structure';
import type { BoardColumn } from './kanban-structure';
import { defaultKanbanLabels } from './labels';
import { ColumnView } from './parts/Column';
import { MoveMenu } from './parts/MoveMenu';
import type { MoveChoice } from './parts/MoveMenu';
import { StripView } from './parts/Strip';
import type { KanbanCardProps, KanbanColumnProps, KanbanKey, KanbanProps } from './types';
import { useCardFocus } from './use-card-focus';
import { useKanbanDrag } from './use-kanban-drag';
import { useMoveMenu } from './use-move-menu';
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
const NAV_KEYS: readonly string[] = [...ARROWS, 'Home', 'End'];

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
    onKeyUp,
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
  const popoverRef = useRef<HTMLDivElement>(null);
  const motionRef = useRef<BoardMotion>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, rootRef), [ref]);
  // The card that the keys or the menu just moved, marked through every render of the app until
  // its time is up; a later move takes the mark over (spec §3.7). The timer belongs to the mark: an
  // Activity shown again or a Fast Refresh sets it again, so the mark never sticks.
  const [moved, setMoved] = useState<{ key: KanbanKey } | null>(null);
  const onFollowed = useCallback((key: KanbanKey) => setMoved({ key }), []);
  useEffect(() => {
    if (moved === null) return undefined;
    const timer = setTimeout(() => setMoved(null), MOVED_MS);
    return () => clearTimeout(timer);
  }, [moved]);

  // The drag of a card (spec §3.4): a drop is a move like any other, made by `perform` below, of
  // the render that is current when the pointer is let go.
  const drag = useKanbanDrag({
    rootRef,
    popoverRef,
    board,
    canMove,
    labels: words,
    onLift: () => motionRef.current?.rest(),
    onDrop: (move, at) => perform({ kind: 'move', move }, at, false, 'drop'),
  });
  // The floating card is never a place for the focus or a screen reader. Set as a property: React
  // 18 warns about `inert={true}`.
  useIsoLayoutEffect(() => {
    if (popoverRef.current) popoverRef.current.inert = true;
  }, [movable]);

  // The move menu (spec §3.6). The focus in the open menu stands for its card. A drag closes it.
  const menu = useMoveMenu({
    rootRef,
    board,
    canMove,
    id: menuId,
    labels: words,
    announce,
    dragging: drag.dragging,
  });
  const { focusAfterToggle, release, followMove } = useCardFocus(
    rootRef,
    board,
    onFollowed,
    menu.shown,
  );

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

  // A choice in the menu moves its card as the keys do; its own column only closes the menu.
  const chooseMove = (choice: MoveChoice) => {
    const at = menu.at;
    if (at === null) return;
    if ('column' in choice) {
      const move = moveToColumn(board, at, choice.column);
      if (move !== null) perform({ kind: 'move', move }, at, false, 'keys');
    } else {
      perform(moveWithin(board, at, choice.step), at, false, 'keys');
    }
  };

  // The arrow keys of spec §3.5, caught at the root on their way up from a card's focus point or a
  // strip's button. A key the board handles is cancelled even where it goes nowhere (an edge), so
  // the column and the page do not scroll instead. `board` is the one of the last commit. The
  // menu keys go to the move menu first. While a card is dragged no key does anything here (spec
  // §3.4): Esc is the drag's own. Enter and Space are cancelled then, since the focus is on the
  // dragged card, which they would open (its link, its `onSelect`). A button takes Space when it
  // is let go in Chromium and WebKit, so a Space pressed during a drag stays cancelled after the
  // drop too, its repeats and its release, until a new press of it.
  const spaceInDrag = useRef(false);
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (drag.dragging) {
      if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
      if (event.key === ' ') spaceInDrag.current = true;
      return;
    }
    if (event.key === ' ' && spaceInDrag.current) {
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      spaceInDrag.current = false;
    }
    // From wherever it is on the board, the browser takes the focus on with it, and scrolls to
    // where it finds that drawn: the cards that are still on their way are put in their places
    // first.
    if (event.key === 'Tab') motionRef.current?.rest();
    if (menu.onKeyDown(event)) return;
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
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
    // What is beside a card, and where the browser scrolls to for the focus, goes by where the
    // cards are drawn, as for Tab.
    if (NAV_KEYS.includes(event.key)) motionRef.current?.rest();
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
    const item = itemAt(root, at);
    if (!item || appControlAt(item, event.target)) return;
    event.preventDefault();
    focusPointOf(item)?.focus({ preventScroll: true });
  };

  const press = composeEventHandlers<PointerEvent<HTMLDivElement>>(onPointerDown, (event) => {
    menu.onPointerDown();
    drag.onPointerDown(event);
  });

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
      data-dragging={drag.dragging ? '' : undefined}
      onKeyDown={composeEventHandlers(onKeyDown, handleKeyDown)}
      onKeyUp={composeEventHandlers(onKeyUp, (event) => {
        if (event.key !== ' ' || !spaceInDrag.current) return;
        spaceInDrag.current = false;
        event.preventDefault();
      })}
      onMouseDown={composeEventHandlers(onMouseDown, handleMouseDown)}
      onPointerDown={(event) => {
        // Before anything else, what the app does with the press included: none of it finds a card
        // in the air.
        motionRef.current?.end();
        press(event);
      }}
      onClick={composeEventHandlers(onClick, menu.onClick)}
      onContextMenu={composeEventHandlers(onContextMenu, menu.onContextMenu)}
    >
      <BoardMotion
        ref={motionRef}
        board={board}
        when={layoutSignature(board)}
        root={() => rootRef.current}
        busy={drag.busy}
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
                movable={movable}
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
                menu={menu.shown}
                onToggle={toggle}
              />
            ),
          )}
        </div>
      </BoardMotion>
      {movable ? (
        <>
          <p className="flg-visually-hidden" id={helpId}>
            {words.keyHelp(modifier, board.sorted)}
          </p>
          {region}
          <MoveMenu {...menu.props} onChoose={chooseMove} />
          {/* The floating card of a drag (Claude chốt 10): out of the boxes that scroll, in the
              top layer while it shows. The drag puts a copy of the card in it. */}
          <div ref={popoverRef} className="flg-kanban-drag" popover="manual" aria-hidden="true" />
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
