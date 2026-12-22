import type { Board, BoardCard } from './kanban-structure';

/** A place the focus can be on a board. `card: null` is the strip of a collapsed column. */
export interface NavPoint {
  column: number;
  card: number | null;
}

/**
 * Whether a card takes the focus: any card of a movable board, in a read-only board a card that
 * can be pressed.
 */
export function isStop(card: BoardCard): boolean {
  return card.stop;
}

/** The index of the stop above `at` in its column, or null at the top. No wrapping. */
export function cardAbove(board: Board, at: { column: number; card: number }): number | null {
  const cards = board.columns[at.column]?.cards ?? [];
  for (let i = at.card - 1; i >= 0; i -= 1) {
    if (isStop(cards[i]!)) return i;
  }
  return null;
}

/** The index of the stop below `at` in its column, or null at the bottom. No wrapping. */
export function cardBelow(board: Board, at: { column: number; card: number }): number | null {
  const cards = board.columns[at.column]?.cards ?? [];
  for (let i = at.card + 1; i < cards.length; i += 1) {
    if (isStop(cards[i]!)) return i;
  }
  return null;
}

/** The first or the last stop of a column, or null when it has none. */
export function edgeCard(board: Board, column: number, edge: 'first' | 'last'): number | null {
  const cards = board.columns[column]?.cards ?? [];
  if (edge === 'first') {
    for (let i = 0; i < cards.length; i += 1) {
      if (isStop(cards[i]!)) return i;
    }
  } else {
    for (let i = cards.length - 1; i >= 0; i -= 1) {
      if (isStop(cards[i]!)) return i;
    }
  }
  return null;
}

/**
 * Where ArrowLeft (-1) or ArrowRight (1) goes: onto the strip of the next collapsed column, else
 * onto the stop of the next usable column whose middle is nearest to the middle of `from`. Empty,
 * loading and all-plain columns are skipped. `centreOf` measures a point's vertical middle.
 */
export function sideTarget(
  board: Board,
  from: NavPoint,
  direction: -1 | 1,
  centreOf: (point: NavPoint) => number,
): NavPoint | null {
  for (let c = from.column + direction; c >= 0 && c < board.columns.length; c += direction) {
    const column = board.columns[c]!;
    if (column.collapsed) return { column: c, card: null };
    if (column.loading) continue;
    const stops = column.cards.filter(isStop);
    if (stops.length === 0) continue;
    const y = centreOf(from);
    let best = stops[0]!;
    let gap = Math.abs(centreOf({ column: c, card: best.index }) - y);
    for (const card of stops.slice(1)) {
      const next = Math.abs(centreOf({ column: c, card: card.index }) - y);
      if (next < gap) [best, gap] = [card, next]; // strictly nearer: a tie keeps the upper card
    }
    return { column: c, card: best.index };
  }
  return null;
}
