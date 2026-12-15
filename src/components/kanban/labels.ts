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
