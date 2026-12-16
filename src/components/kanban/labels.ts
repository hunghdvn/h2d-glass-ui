import { numberFormat } from '../../internal/intl';

/** The words a Kanban says; translate them here. Numbers arrive already formatted as text. */
export interface KanbanLabels {
  /** "4 cards": the count of a column, for a screen reader. */
  cardCount(count: number, text: string): string;
  /** "limit 3". */
  limit(text: string): string;
  /** "over the limit of 3". */
  overLimit(text: string): string;
  loading: string;
  emptyColumn: string;
  /** The name of the collapse button. */
  collapseColumn(column: string): string;
  /** The name of a collapsed column's strip; `count` is the `cardCount` text, or `loading`. */
  collapsedColumn(column: string, count: string): string;
  locked: string;
  /** The name of the card's move menu: "Move Gia hạn". */
  moveCard(card: string): string;
  /** The hidden description of a card; `modifier` is "Control" or "Command". */
  keyHelp(modifier: string, sorted: boolean): string;
  /** The label of the column choice in the move menu. */
  moveTo: string;
  /** The word beside a column that does not take the card. */
  refused: string;
  moveUp: string;
  moveDown: string;
  moveToTop: string;
  moveToBottom: string;
  /** The reason shown when a column refuses without giving one. */
  cannotDrop: string;
  /** Read after a move inside the cards the board sees: "A moved to Won, position 1 of 3". */
  cardMoved(card: string, column: string, position: number, count: number): string;
  cardMovedToColumn(card: string, column: string): string;
  cardMovedCollapsed(card: string, column: string): string;
  /** `reason` is the string of `canMove`, or `cannotDrop`. */
  cannotMove(card: string, column: string, reason: string): string;
  cardLocked(card: string): string;
  orderSorted: string;
}

export const defaultKanbanLabels: KanbanLabels = {
  cardCount: (count, text) => `${text} ${count === 1 ? 'card' : 'cards'}`,
  limit: (text) => `limit ${text}`,
  overLimit: (text) => `over the limit of ${text}`,
  loading: 'Loading',
  emptyColumn: 'No cards',
  collapseColumn: (column) => `Collapse ${column}`,
  collapsedColumn: (column, count) => `${column}, ${count}`,
  locked: 'Locked',
  moveCard: (card) => `Move ${card}`,
  keyHelp: (modifier, sorted) =>
    sorted
      ? `Press ${modifier}+Shift with the left or right arrow key to move this card to another column, or Shift+F10 for the move menu.`
      : `Press ${modifier}+Shift with an arrow key to move this card, or Shift+F10 for the move menu.`,
  moveTo: 'Move to',
  refused: 'Not allowed',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveToTop: 'Move to top',
  moveToBottom: 'Move to bottom',
  cannotDrop: "Doesn't accept this card",
  cardMoved: (card, column, position, count) =>
    `${card} moved to ${column}, position ${position} of ${count}`,
  cardMovedToColumn: (card, column) => `${card} moved to ${column}`,
  cardMovedCollapsed: (card, column) => `${card} moved to the top of ${column}, which is collapsed`,
  cannotMove: (card, column, reason) => `${card} can't move to ${column}: ${reason}`,
  cardLocked: (card) => `${card} is locked and can't be moved`,
  orderSorted: 'This board keeps its cards sorted, so a card can only move to another column.',
};

/**
 * The count of a column in two forms: `visible` for the eye (`3` or `3 / 5`) and `hidden` for a
 * screen reader. Both go through the number format of the locale. `over` is true only when the
 * count is above the limit.
 */
export function countWords(
  labels: KanbanLabels,
  locale: string,
  count: number,
  limit: number | undefined,
): { visible: string; hidden: string; over: boolean } {
  const format = numberFormat(locale);
  const text = format.format(count);
  const words = labels.cardCount(count, text);
  if (limit === undefined) return { visible: text, hidden: words, over: false };
  const limitText = format.format(limit);
  const over = count > limit;
  return {
    visible: `${text} / ${limitText}`,
    hidden: `${words}, ${over ? labels.overLimit(limitText) : labels.limit(limitText)}`,
    over,
  };
}
