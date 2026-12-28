// How the rows of a list close the gap that one leaves, or make room for one that comes (spec phase
// 10 §3.6). Right before React changes the DOM, `placesOf` writes down where each row is drawn.
// After that, `glide` lets each row that is elsewhere slide there from where it was.
import { zoomOf } from './layout-scale';
import { msOf, play } from './motion';

/** Where rows were drawn: the middle of each, in the window. */
export type Places = Map<HTMLElement, { x: number; y: number }>;

/** The middle and not a corner: a row that still grows into its place keeps it. */
function middleOf(row: HTMLElement): { x: number; y: number } {
  const { left, top, width, height } = row.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/**
 * The middle of each row as it is drawn now, in the window. A row whose `--flg-duration-normal` is
 * 0ms (reduced motion) will not move, so it is not measured, and is not among them.
 */
export function placesOf(rows: Iterable<HTMLElement>): Places {
  const places: Places = new Map();
  for (const row of rows) {
    const duration = getComputedStyle(row).getPropertyValue('--flg-duration-normal');
    if (msOf(duration) > 0) places.set(row, middleOf(row));
  }
  return places;
}

/** The last move of each row. */
const moves = new WeakMap<HTMLElement, Animation>();

/**
 * Slides each row that is elsewhere now from where it was drawn; under half a pixel it stays. With
 * a `delay`, in milliseconds, it waits there first: a press on it still finds it where it is seen.
 */
export function glide(places: Places, delay = 0): void {
  // Every row is measured before the first one moves: a rectangle that is read after `animate`
  // makes the browser work the whole list out again, and a list can have hundreds of rows.
  const starts = new Map<HTMLElement, string>();
  for (const [row, was] of places) {
    const now = middleOf(row);
    const x = was.x - now.x;
    const y = was.y - now.y;
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
    // A row may be moving already, or wait to: a toast that still slides in, or closes the gap
    // before this one. This animation starts with that `translate`, since it takes its place.
    const [byX = 0, byY = 0] = getComputedStyle(row)
      .translate.split(' ')
      .map((length) => Number.parseFloat(length) || 0);
    // A rectangle is measured in the window, a length of a style in the pixels of a zoomed page.
    const zoom = zoomOf(row);
    starts.set(row, `${x / zoom + byX}px ${y / zoom + byY}px`);
  }
  for (const [row, from] of starts) {
    const move = play(row, [{ translate: from }, { translate: '0 0' }], {
      easing: 'spring',
      delay,
    });
    // One that waited can end after this one, and the row would jump back to where that one is.
    moves.get(row)?.cancel();
    if (move) moves.set(row, move);
  }
}
