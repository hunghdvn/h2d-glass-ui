import { useRef } from 'react';
import type { ComponentProps, RefObject } from 'react';
import { enterRows, restRows } from '../../../internal/list-motion';
import type { ListMotion, SlideOptions } from '../../../internal/list-motion';
import { useIsoLayoutEffect } from '../../../internal/use-iso-layout-effect';
import type { FlatRow } from '../engine/flatten';
import type { RowsView } from '../engine/pipeline';
import { sameList } from '../engine/selection';

interface RowMotionInput {
  bodyRef: RefObject<HTMLTableSectionElement | null>;
  /** The rows of the list: another value whenever they may have changed. */
  rows: readonly FlatRow<unknown>[];
  /**
   * What they are asked for with. `null` in a virtual grid, whose rows come and go with the
   * scrolling, and where something stands in the place of the rows.
   */
  view: RowsView | null;
  /** Whether that is the skeleton. */
  isLoading: boolean;
}

/**
 * Every row under the heading: a group row, one of data, a detail, the form of a row. The totals go
 * along with them: a grid with no height has nothing behind them, and the last row would be read
 * through them.
 */
const rowsOf = ({ tBodies, tFoot }: HTMLTableElement): HTMLElement[] => [
  ...tBodies[0]!.rows,
  ...(tFoot?.rows ?? []),
];

/** The rows of the data, by their keys, whatever is open of them. */
const keysOf = (rows: readonly FlatRow<unknown>[]) =>
  rows.filter(({ kind }) => kind !== 'detail').map(({ key }) => key);

type Starts = Parameters<NonNullable<SlideOptions['starts']>>;

/**
 * The `cut` of a row that is uncovered (`list-motion.tsx`), by the part of it that is not seen yet.
 */
const cutOff = (part: number) => `inset(-24px -24px ${100 * part}%)`;

/**
 * Where some rows come from that are not simply new or moved.
 *
 * New rows that stand where others stood, between the same two, are there at once: the form of a
 * row in the place of the row, the row again as the form closes, and a row that was added once its
 * key is the one of the server. Those that are gone would otherwise leave a hole for a moment. What
 * had no room there is uncovered.
 *
 * A row that was `dropped` opens as a new one does, where the line was that the drag drew. It has
 * been seen to go there in the hand, and would otherwise go the whole way a second time, from far
 * off when the drag has scrolled.
 */
function correctStarts(was: Starts[0], now: Starts[1], dropped: HTMLElement | null): void {
  const before = [...was.keys()];
  const rows = [...now.keys()];
  let above: HTMLElement | undefined;
  /** Those that are gone from between `above`, which stayed, and the next one that did. */
  let gone: HTMLElement[] | null = null;
  let down = 0;
  for (const [row, place] of now) {
    if (before.includes(row)) {
      if (row === dropped) {
        const under = was.get(rows[rows.indexOf(row) + 1]!);
        const line = under ? under.top : was.get(before.at(-1)!)!.bottom;
        const start = new DOMRect(place.x, line, place.width, place.height);
        was.set(row, Object.assign(start, { opacity: '1', cut: cutOff(1) }));
      }
      above = row;
      gone = null;
      continue;
    }
    if (!gone) {
      const after = before.slice(before.indexOf(above!) + 1);
      const end = after.findIndex((one) => now.has(one));
      gone = end < 0 ? after : after.slice(0, end);
      if (gone[0]) down = was.get(gone[0])!.top - place.top;
    }
    if (!gone[0]) continue;
    // Not under where they ended: the next row begins there, and passes over what starts lower.
    const end = was.get(gone.at(-1)!)!.bottom;
    const top = Math.min(place.y + down, end);
    const start = new DOMRect(place.x, top, place.width, place.height);
    const over = (start.bottom - end) / start.height;
    const cut = over > 0 && cutOff(Math.min(over, 1));
    was.set(row, Object.assign(start, { opacity: '1', cut }));
  }
  // A new last row opens at the bottom of the last one that was there, which is the last in `was`.
  const last = before.at(-1);
  const end = last && was.get(last);
  if (end) {
    was.delete(last);
    was.set(last, end);
  }
}

/**
 * How the rows of the body move (spec phase 10 §3.6): what `<ListMotion>` around it is given. They
 * slide as a few of them come or go and as one changes places, when the data changes or what is open
 * in it: with another view they are others at once. In the place of the skeleton they come in one
 * after another.
 */
export function useRowMotion({
  bodyRef,
  rows,
  view,
  isLoading,
}: RowMotionInput): Omit<ComponentProps<typeof ListMotion>, 'children'> {
  // What was there before this commit. `list` is asked for before the effect runs.
  const last = useRef({ view, rows, isLoading });
  useIsoLayoutEffect(() => {
    const before = last.current;
    // The rows of a server come later than the view that asks for them. Until there are others, which
    // show at once, those that are there are of the view before.
    const isWaiting = view?.remote && before.view && sameList(keysOf(rows), keysOf(before.rows));
    const shown = isWaiting ? before.view : view;
    last.current = { view: shown, rows, isLoading };
    const body = bodyRef.current;
    if (!body) return;
    // Those of them that still slide from the change before would be drawn beside their places.
    if (shown !== before.view) restRows(rowsOf(body.parentElement as HTMLTableElement));
    if (!before.isLoading || !view) return;
    // What the grid or the app scrolls to in this commit is measured first, where it stays.
    queueMicrotask(() => enterRows(body, [...body.rows]));
  }, [bodyRef, rows, view, isLoading]);

  // The row that was in the hand right before a commit, and the rows that came with that commit: it
  // was dropped there when they are the ones that slide and it is in the hand no more.
  const dragged = useRef<{ row: HTMLElement; rows: unknown } | null>(null);
  return {
    when: rows,
    list: () => {
      const body = bodyRef.current;
      if (!body || !view || view !== last.current.view) return null;
      const row = body.querySelector<HTMLElement>(':scope > [data-drag-source]');
      if (row) dragged.current = { row, rows };
      // The table, which the totals are in too.
      return body.parentElement;
    },
    rowsOf: (table) => rowsOf(table as HTMLTableElement),
    options: {
      starts: (was, now) => {
        const drag = dragged.current;
        const isDropped = drag?.rows === rows && !drag.row.hasAttribute('data-drag-source');
        correctStarts(was, now, isDropped ? drag.row : null);
      },
      // A row that goes is gone at once: beside the table it would have none of the widths of its
      // columns.
      leaves: () => false,
      // What is in a detail fades in by itself (`Body`).
      fades: (row) => !row.matches('.flg-data-grid-detail-row'),
      order: 'one',
    },
  };
}
