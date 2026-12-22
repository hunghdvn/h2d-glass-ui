import type { ReactNode } from 'react';
import { childKeys } from '../../internal/child-keys';
import { collectChildren } from '../../internal/collect-children';
import type { KanbanCardProps, KanbanColumnProps, KanbanKey, KanbanTone } from './types';

export type Warn = (message: string) => void;

export interface BoardCard {
  key: KanbanKey;
  props: KanbanCardProps;
  /** The name read aloud. */
  name: string;
  /** The place among the cards that were read, from 0. */
  index: number;
  /** Has an `href` or an `onSelect`. */
  pressable: boolean;
  /** Takes the focus: every card of a movable board, else a card that can be pressed. */
  stop: boolean;
  /** Can be moved: on a movable board, not locked, not a duplicate, in a column that is not one. */
  movable: boolean;
  /** Another card of the board has the same value, and came first. */
  duplicate: boolean;
  reactKey: string;
}

export interface BoardColumn {
  key: KanbanKey;
  props: KanbanColumnProps;
  name: string;
  tone: KanbanTone;
  count: number;
  limit: number | undefined;
  collapsed: boolean;
  loading: boolean;
  /** Another column has the same value, and came first. */
  duplicate: boolean;
  cards: BoardCard[];
  reactKey: string;
}

export interface BoardMoves {
  /** The app gave `onCardMove`. */
  movable: boolean;
  /** `order` is `'sorted'`; counts on a movable board only. */
  sorted: boolean;
}

export interface Board {
  columns: BoardColumn[];
  /** Cards can be moved (the app gave `onCardMove`). */
  movable: boolean;
  /** A movable board that keeps its cards sorted: cards only move between columns. */
  sorted: boolean;
}

const TONES: readonly string[] = ['neutral', 'accent', 'success', 'warning', 'danger'];

const W_COLUMN_UNKNOWN =
  '<Kanban> has a child that is not a <KanbanColumn>; it is left out. Map your data to KanbanColumn elements: a component of your own that renders one is not read.';
const W_COLUMN_DUPLICATE =
  '<Kanban> has two columns with the same value; the later one is drawn, but no card moves to it or out of it. Give each column a value of its own.';
const W_CARD_DUPLICATE =
  '<Kanban> has two cards with the same value; the later one is drawn, but it never moves. Give each card a value of its own.';
const W_CARD_UNKNOWN =
  '<KanbanColumn> has a child that is not a <KanbanCard>; it is left out. Map your data to KanbanCard elements: a component of your own that renders one is not read.';
const W_COLUMN_TITLE =
  '<KanbanColumn> title is not text; pass textValue. Until then the column is named by its value.';
const W_TONE =
  "<KanbanColumn> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used.";
const W_COUNT =
  '<KanbanColumn> count is not a whole number of 0 or more; the number of cards given is shown.';
const W_LIMIT = '<KanbanColumn> limit is not a whole number of 0 or more; the column has no limit.';
const W_COLLAPSED_NOT_COLLAPSIBLE =
  '<KanbanColumn> collapsed or defaultCollapsed is set without collapsible; the column is collapsed all the same, but once open it has no button to collapse it.';
const W_COLLAPSED_UNCONTROLLED =
  '<KanbanColumn> collapsed is set without onCollapsedChange, so the column stays as it is. Use defaultCollapsed for a column the user opens and closes.';
const W_CARD_TITLE =
  '<KanbanCard> title is not text; pass textValue. Until then the card is named by its value.';
const W_HREF_AND_SELECT =
  '<KanbanCard> has both href and onSelect; the href wins and onSelect is ignored.';
const W_LINK_WITHOUT_HREF = '<KanbanCard> renderLink has no effect without href.';

/**
 * The name a column or a card is read by: `textValue`, else a `title` that is text or a number;
 * `null` when neither says anything (the board then uses `String(value)` and warns).
 */
export function nameOf(props: { title?: ReactNode; textValue?: string }): string | null {
  const { textValue, title } = props;
  if (typeof textValue === 'string' && textValue.trim() !== '') return textValue.trim();
  if (typeof title === 'string' && title.trim() !== '') return title.trim();
  if (typeof title === 'number') return String(title);
  return null;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/**
 * Reads the columns and their cards out of the children of a Kanban, without rendering them, so
 * the board is known on the server's first render. What is not a column (or, in a column, not a
 * card) is left out with a warning. `toggled` holds what the user has opened or closed. Never
 * throws.
 */
export function readBoard(
  children: ReactNode,
  warn: Warn,
  toggled?: ReadonlyMap<KanbanKey, boolean>,
  moves: BoardMoves = { movable: false, sorted: false },
): Board {
  const parts = collectChildren(children, {
    parts: ['kanban-column'],
    onUnknown: () => warn(W_COLUMN_UNKNOWN),
  });
  const columnKeys = new Set<KanbanKey>();
  const cardKeys = new Set<KanbanKey>();
  const columnReactKeys = childKeys(parts.map((part) => part.props.value as KanbanKey));
  const columns = parts.map((part, columnIndex): BoardColumn => {
    const props = part.props as unknown as KanbanColumnProps;
    const duplicate = columnKeys.has(props.value);
    if (duplicate) warn(W_COLUMN_DUPLICATE);
    columnKeys.add(props.value);

    let name = nameOf(props);
    if (name === null) {
      warn(W_COLUMN_TITLE);
      name = String(props.value);
    }
    let tone: KanbanTone = 'neutral';
    if (props.tone !== undefined) {
      if (TONES.includes(props.tone)) tone = props.tone;
      else warn(W_TONE);
    }

    const cardParts = collectChildren(props.children, {
      parts: ['kanban-card'],
      onUnknown: () => warn(W_CARD_UNKNOWN),
    });
    const cardReactKeys = childKeys(cardParts.map((card) => card.props.value as KanbanKey));
    const cards = cardParts.map((card, index): BoardCard => {
      const cardProps = card.props as unknown as KanbanCardProps;
      const cardDuplicate = cardKeys.has(cardProps.value);
      if (cardDuplicate) warn(W_CARD_DUPLICATE);
      cardKeys.add(cardProps.value);
      let cardName = nameOf(cardProps);
      if (cardName === null) {
        warn(W_CARD_TITLE);
        cardName = String(cardProps.value);
      }
      const hasHref = typeof cardProps.href === 'string';
      const hasSelect = typeof cardProps.onSelect === 'function';
      if (hasHref && hasSelect) warn(W_HREF_AND_SELECT);
      if (cardProps.renderLink !== undefined && !hasHref) warn(W_LINK_WITHOUT_HREF);
      const pressable = hasHref || hasSelect;
      return {
        key: cardProps.value,
        props: cardProps,
        name: cardName,
        index,
        pressable,
        stop: moves.movable || pressable,
        movable: moves.movable && cardProps.locked !== true && !cardDuplicate && !duplicate,
        duplicate: cardDuplicate,
        reactKey: cardReactKeys[index] as string,
      };
    });

    let count = cards.length;
    if (props.count !== undefined) {
      if (isCount(props.count)) count = props.count;
      else warn(W_COUNT);
    }
    let limit: number | undefined;
    if (props.limit !== undefined) {
      if (isCount(props.limit)) limit = props.limit;
      else warn(W_LIMIT);
    }

    if ((props.collapsed === true || props.defaultCollapsed === true) && props.collapsible !== true)
      warn(W_COLLAPSED_NOT_COLLAPSIBLE);
    if (props.collapsed !== undefined && typeof props.onCollapsedChange !== 'function')
      warn(W_COLLAPSED_UNCONTROLLED);
    const collapsed =
      props.collapsed ?? toggled?.get(props.value) ?? props.defaultCollapsed ?? false;

    return {
      key: props.value,
      props,
      name,
      tone,
      count,
      limit,
      collapsed,
      loading: props.loading === true,
      duplicate,
      cards,
      reactKey: columnReactKeys[columnIndex] as string,
    };
  });
  return { columns, movable: moves.movable, sorted: moves.movable && moves.sorted };
}

/**
 * A string that changes when a card moves, the order changes, or a column collapses or starts
 * loading, and not when only the content of a card changes.
 */
export function layoutSignature(board: Board): string {
  // Keys keep their type (1 is not "1"), and JSON quotes and escapes every string.
  return JSON.stringify(
    board.columns.map((column) => [
      column.key,
      column.collapsed,
      column.loading,
      column.cards.map((card) => card.key),
    ]),
  );
}
