import type { Board, BoardCard, BoardColumn, Warn } from './kanban-structure';
import type { KanbanLabels } from './labels';
import type { KanbanCanMove, KanbanCardMove, KanbanKey } from './types';

/** Keys compare as a Set does (SameValueZero), as the board's duplicate check does. */
export const sameKey = (a: KanbanKey, b: KanbanKey): boolean =>
  a === b || (Number.isNaN(a) && Number.isNaN(b));

/** A card on the board, by place (keys can repeat; places cannot). */
export interface CardAt {
  column: number;
  card: number;
}

/** `true` takes the card; a string refuses it, `''` for no reason of the app's. */
export type Ask = (card: BoardCard, from: BoardColumn, to: BoardColumn) => true | string;

export type MoveResult =
  | { kind: 'move'; move: KanbanCardMove }
  | { kind: 'refused'; column: BoardColumn; reason: string }
  | { kind: 'locked' }
  | { kind: 'sorted' };

export interface MenuColumn {
  index: number;
  name: string;
  current: boolean;
  disabled: boolean;
  keys: 'mod+shift+left' | 'mod+shift+right' | null;
}

export interface MenuState {
  columns: MenuColumn[];
  /** Where the card stands in its column; `null` on a sorted board (it cannot move within). */
  within: { first: boolean; last: boolean } | null;
}

export const W_CAN_MOVE_VALUE =
  '<Kanban> canMove returned something that is neither a boolean nor a string; the column takes the card.';
export const W_CAN_MOVE_THROWS =
  '<Kanban> canMove threw; the column is taken as one that refuses the card.';

/**
 * Wraps the app's `canMove` as an `Ask`. No `canMove`: every column takes the card. `false` and
 * `''` refuse with no reason; a string is the reason. Anything else warns and takes the card; a
 * throw warns and refuses with no reason. Never throws.
 */
export function askOf(canMove: KanbanCanMove | undefined, warn: Warn): Ask {
  if (canMove === undefined) return () => true;
  return (card, from, to) => {
    let answer: unknown;
    try {
      answer = canMove(card.key, from.key, to.key);
    } catch {
      warn(W_CAN_MOVE_THROWS);
      return '';
    }
    if (answer === true) return true;
    if (answer === false) return '';
    if (typeof answer === 'string') return answer;
    warn(W_CAN_MOVE_VALUE);
    return true;
  };
}

/** The place of the first card of `board` with the key `key`. */
export function placeOfCard(board: Board, key: KanbanKey): CardAt | null {
  for (let column = 0; column < board.columns.length; column += 1) {
    const cards = board.columns[column]!.cards;
    const card = cards.findIndex((candidate) => sameKey(candidate.key, key));
    if (card >= 0) return { column, card };
  }
  return null;
}

/**
 * The move of the card at `at` to `index` of `column`, with the neighbours it would have. `index`
 * counts the target's cards once the card is out of it, and is clamped to them: a place past the
 * end is the end, one before the start the start. A sorted board, a collapsed column and a loading
 * column take the card at index 0 with no neighbours.
 */
export function moveTo(board: Board, at: CardAt, column: number, index: number): KanbanCardMove {
  const source = board.columns[at.column]!;
  const target = board.columns[column]!;
  const card = source.cards[at.card]!;
  const from = { column: source.key, index: at.card };
  if (board.sorted || target.collapsed || target.loading) {
    return {
      card: card.key,
      from,
      to: { column: target.key, index: 0, after: null, before: null },
    };
  }
  // The cards of the target as they stand once the card is out of them.
  const rest = column === at.column ? target.cards.filter((_, i) => i !== at.card) : target.cards;
  const place = Math.min(Math.max(index, 0), rest.length);
  return {
    card: card.key,
    from,
    to: {
      column: target.key,
      index: place,
      after: place > 0 ? rest[place - 1]!.key : null,
      before: place < rest.length ? rest[place]!.key : null,
    },
  };
}

/** What stops a card from moving at all: `null` it can, `undefined` it says nothing. */
function stopped(board: Board, at: CardAt): MoveResult | null | undefined {
  const card = board.columns[at.column]?.cards[at.card];
  if (card === undefined || card.duplicate) return null;
  if (card.props.locked === true) return { kind: 'locked' };
  if (!card.movable) return null;
  return undefined;
}

/** Up, down, to the top or to the bottom of its own column; `null` at the edge. */
export function moveWithin(
  board: Board,
  at: CardAt,
  step: -1 | 1 | 'top' | 'bottom',
): MoveResult | null {
  const blocked = stopped(board, at);
  if (blocked !== undefined) return blocked;
  if (board.sorted) return { kind: 'sorted' };
  const last = board.columns[at.column]!.cards.length - 1;
  let index: number;
  if (step === 'top') index = 0;
  else if (step === 'bottom') index = last;
  else index = at.card + step;
  if (index < 0 || index > last || index === at.card) return null;
  return { kind: 'move', move: moveTo(board, at, at.column, index) };
}

/**
 * To the next column in `direction` that takes the card, at the place it has now (clamped).
 * Duplicate columns are passed over silently. When no column takes it, the first refusal.
 */
export function moveSideways(
  board: Board,
  at: CardAt,
  direction: -1 | 1,
  ask: Ask,
): MoveResult | null {
  const blocked = stopped(board, at);
  if (blocked !== undefined) return blocked;
  const from = board.columns[at.column]!;
  const card = from.cards[at.card]!;
  let refusal: { column: BoardColumn; reason: string } | null = null;
  for (let i = at.column + direction; i >= 0 && i < board.columns.length; i += direction) {
    const to = board.columns[i]!;
    if (to.duplicate) continue;
    const answer = ask(card, from, to);
    if (answer === true) {
      const index = Math.min(at.card, to.cards.length);
      return { kind: 'move', move: moveTo(board, at, i, index) };
    }
    refusal ??= { column: to, reason: answer };
  }
  return refusal === null ? null : { kind: 'refused', ...refusal };
}

/**
 * The move for a choice in the menu: another column, at the place the card has now (clamped).
 * `null` for its own column, a duplicate column or a card that cannot move. The caller has
 * asked `canMove` already (the menu disables the columns that refuse).
 */
export function moveToColumn(board: Board, at: CardAt, column: number): KanbanCardMove | null {
  const card = board.columns[at.column]?.cards[at.card];
  const target = board.columns[column];
  if (card === undefined || !card.movable || target === undefined) return null;
  if (column === at.column || target.duplicate) return null;
  return moveTo(board, at, column, Math.min(at.card, target.cards.length));
}

/**
 * The columns of the move menu and where the card stands in its own. Asks `canMove` once for
 * each other column that is not a duplicate. `keys` marks the nearest column on each side that
 * takes the card, the ones Mod+Shift+Left and Mod+Shift+Right go to.
 */
export function menuState(board: Board, at: CardAt, ask: Ask): MenuState {
  const from = board.columns[at.column]!;
  const card = from.cards[at.card]!;
  const columns = board.columns.map((column, index): MenuColumn => ({
    index,
    name: column.name,
    current: index === at.column,
    disabled: index !== at.column && (column.duplicate || ask(card, from, column) !== true),
    keys: null,
  }));
  for (let i = at.column - 1; i >= 0; i -= 1) {
    if (!columns[i]!.disabled) {
      columns[i]!.keys = 'mod+shift+left';
      break;
    }
  }
  for (let i = at.column + 1; i < columns.length; i += 1) {
    if (!columns[i]!.disabled) {
      columns[i]!.keys = 'mod+shift+right';
      break;
    }
  }
  return {
    columns,
    within: board.sorted ? null : { first: at.card === 0, last: at.card === from.cards.length - 1 },
  };
}

/**
 * The sentence read after a move. `board` is the board as it was before the move, which has its
 * card and its target column; without them (a move the board did not make) it is `''`.
 */
export function sentenceOf(board: Board, move: KanbanCardMove, labels: KanbanLabels): string {
  const target = board.columns.find((column) => sameKey(column.key, move.to.column));
  const card = board.columns
    .flatMap((column) => column.cards)
    .find((candidate) => sameKey(candidate.key, move.card));
  if (target === undefined || card === undefined) return '';
  if (target.collapsed) return labels.cardMovedCollapsed(card.name, target.name);
  if (board.sorted) return labels.cardMovedToColumn(card.name, target.name);
  if (target.loading) return labels.cardMoved(card.name, target.name, 1, 1);
  const sameColumn = sameKey(target.key, move.from.column);
  return labels.cardMoved(
    card.name,
    target.name,
    move.to.index + 1,
    target.cards.length + (sameColumn ? 0 : 1),
  );
}
