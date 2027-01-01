// How the rows of a list close the gap that one leaves, or make room for one that comes (spec phase
// 10 §3.6). Right before React changes the DOM, `noteRows` writes down where each row is drawn. After
// that, `slideRows` lets each row that is elsewhere slide there from where it was, uncovers the new
// ones, and puts those that are gone back beside the list for as long as they fade. `<ListMotion>`
// does so around the DOM of a list. Toasts keep a rhythm of their own, since they wait for the one
// that leaves: that is `placesOf` and `glide`.
import { Component } from 'react';
import type { ReactNode } from 'react';
import { zoomOf } from './layout-scale';
import { pictureOf, putBeside, strip } from './leaving';
import { ended, enterFrames, msOf, play } from './motion';

/** The rows of a longer list do not move: to measure them all would hold the page up. */
const MOST_ROWS = 200;

/** More rows that come or go at once are another view of the data, as after a filter. */
const MOST_CHANGES = 8;

/** No more rows than this move at once. */
const MOST_MOVING = 60;

/** Set on all that scrolls the list while its rows slide (leaving.css). */
const SLIDING = 'data-flg-sliding';

/** A row as it is drawn: where it is in the window, and how much is seen of it. */
interface Seen extends DOMRect {
  opacity: string;
  /** Its own `translate`. Asked of rows at rest alone: of one that slides, it is that of the slide. */
  translate?: string;
  /** Its `clip-path` while it is uncovered. An app may have one of its own, which is not this. */
  cut: string | false;
}

type SeenRows = Map<HTMLElement, Seen>;

/** A list, or a box that it is in and goes along with. */
interface Frame {
  element: HTMLElement;
  /** Where it was in the window. */
  box: DOMRect;
  /** How far it was scrolled. */
  scrollTop: number;
}

/** What `noteRows` writes down. All but `list` and `places` is for this file alone. */
export interface NotedRows {
  list: HTMLElement;
  /**
   * The list with nothing in it. The change may give the list other attributes too, as when no row
   * needs a column any more, and those that go are still laid out by these.
   */
  bare: HTMLElement;
  /** Every row that it had, drawn or not. */
  was: readonly HTMLElement[];
  /** Where the list was, in the window. */
  box: DOMRect;
  /** Those that were drawn. A row starts to slide from here. */
  places: SeenRows;
  /** What each row was in, and each group around it, up to the list. */
  parents: Map<HTMLElement, HTMLElement>;
  /** The list and what it was in, as `framesOf` says. */
  frames: Frame[];
  /** Whether a row was on its way already. */
  moving: boolean;
}

export interface SlideOptions {
  /** Is told where each row was drawn, and where it is now: it may write another start for one. */
  starts?: (was: SeenRows, now: SeenRows) => void;
  /** Whether a row that was removed fades where it was. Every one does by default. */
  leaves?: (row: HTMLElement) => boolean;
  /** Whether a new row is uncovered. Every one is by default. */
  enters?: (row: HTMLElement) => boolean;
  /** Whether a new row fades in as well. Every one does by default. */
  fades?: (row: HTMLElement) => boolean;
  /** With `'one'`, nothing slides when more than one row has changed places: a table was sorted. */
  order?: 'any' | 'one';
}

type Timing = KeyframeAnimationOptions;

/** How the theme around a list moves things: what `animate` takes. */
interface Theme {
  slide: Timing;
  /** As `slide`, for the opacity of what comes, which may not pass its end. */
  appear: Timing;
  fade: Timing;
  /** Milliseconds between two rows that come. */
  stagger: number;
}

/** Null when nothing will move: 0ms (reduced motion), no Web Animations, or a page that is hidden. */
function themeOf(list: HTMLElement): Theme | null {
  if (list.ownerDocument.visibilityState === 'hidden') return null;
  const style = getComputedStyle(list);
  const read = (name: string) => style.getPropertyValue(name);
  const duration = msOf(read('--flg-duration-normal'));
  if (!duration) return null;
  const timing = (curve: string, fill: FillMode = 'backwards', time = duration): Timing => {
    const one: Timing = { duration: time, easing: read(curve), fill };
    // What `animate` would throw for, as a curve that the engine cannot read, asked before the first
    // row moves: the change then shows without moving.
    new KeyframeEffect(null, null, one);
    return one;
  };
  try {
    return {
      slide: timing('--flg-ease-spring'),
      appear: timing('--flg-ease-spring-fade'),
      fade: timing('--flg-ease-exit', 'forwards', 1.3 * msOf(read('--flg-duration-exit'))),
      stagger: msOf(read('--flg-stagger')),
    };
  } catch {
    return null;
  }
}

/**
 * How the rows are drawn. One that is not, as with `hidden`, has no place, and is not among them. Nor
 * is one that is out of the flow: the app places each row itself, as a virtual list does, and a row
 * that comes into view there while one scrolls is not new.
 */
function seenOf(rows: readonly HTMLElement[]): SeenRows {
  const seen: SeenRows = new Map();
  for (const row of rows) {
    const { clipPath, opacity, translate, position } = getComputedStyle(row);
    const box = row.getBoundingClientRect();
    if (box.width && !/fixed|absolute/.test(position)) {
      seen.set(
        row,
        Object.assign(box, {
          opacity,
          translate,
          cut: clipPath.startsWith('inset(-24px -24px ') && clipPath,
        }),
      );
    }
  }
  return seen;
}

/** The last move of each row: it slides, or is uncovered. */
const moves = new WeakMap<HTMLElement, Animation>();

/** A row has one move at a time: one that waits can end after this one, and the row would jump back. */
function setMove(row: HTMLElement, move: Animation | null): void {
  moves.get(row)?.cancel();
  if (move) moves.set(row, move);
}

/** Where a box is in the window. The page is seen through all of it, and so is never elsewhere. */
function boxOf(element: HTMLElement): DOMRect {
  const isPage = element.contains(element.ownerDocument.body);
  return isPage ? new DOMRect() : element.getBoundingClientRect();
}

/**
 * A list, which may scroll itself, and what it goes along with, from the inside out. A box that is
 * `fixed` or `sticky` is the last of them: the page behind a dialog or a stuck sidebar does not
 * move it. (A sticky box that is not stuck does move: its rows then go along with the page at once,
 * as they do without motion.)
 */
function framesOf(list: HTMLElement): Frame[] {
  const frames: Frame[] = [];
  for (let element: HTMLElement | null = list; element; element = element.parentElement) {
    frames.push({ element, box: boxOf(element), scrollTop: element.scrollTop });
    if (/fixed|sticky/.test(getComputedStyle(element).position)) break;
  }
  return frames;
}

/**
 * Writes down where the rows of `list` are drawn, right before they change. Null when nothing will
 * move: at 0ms, without Web Animations, in a page that is hidden, or with more than 200 rows.
 */
export function noteRows(list: HTMLElement, rows: readonly HTMLElement[]): NotedRows | null {
  if (rows.length > MOST_ROWS || !themeOf(list)) return null;
  const parents = new Map<HTMLElement, HTMLElement>();
  for (let node of rows) {
    for (; node !== list; node = node.parentElement!) parents.set(node, node.parentElement!);
  }
  return {
    list,
    bare: list.cloneNode() as HTMLElement,
    was: rows,
    box: list.getBoundingClientRect(),
    places: seenOf(rows),
    parents,
    frames: framesOf(list),
    moving: rows.some((row) => moves.get(row)?.playState === 'running'),
  };
}

function isSame(was: readonly HTMLElement[], now: readonly HTMLElement[]): boolean {
  return was.length === now.length && was.every((row, at) => row === now[at]);
}

/** Whether other rows, or the same ones in another order, are there now. Reads no layout. */
export function rowsChanged({ was }: NotedRows, rows: readonly HTMLElement[]): boolean {
  return !isSame(was, rows);
}

/** Ends the slides of these rows: what is measured or scrolled next finds them in their places. */
export function restRows(rows: readonly HTMLElement[]): void {
  for (const row of rows) moves.get(row)?.cancel();
}

/**
 * What has changed places among the rows that stayed: none, the one that another order comes down
 * to, or all of them.
 */
function movedRows(was: HTMLElement[], now: HTMLElement[]): HTMLElement[] {
  if (isSame(was, now)) return [];
  const one = was.find((row) => {
    const isOther = (other: HTMLElement) => other !== row;
    return isSame(was.filter(isOther), now.filter(isOther));
  });
  return one ? [one] : now;
}

/**
 * The edges of a box in the order of `inset()`: top, right, bottom, left. Those on the right and at
 * the bottom are counted backwards, so that of two edges the larger one is always further in.
 */
type Edges = number[];

function edgesOf({ left, top, right, bottom }: DOMRect): Edges {
  return [top, -right, -bottom, left];
}

/** The window of a list. */
interface View {
  /** What is seen of the list, and of what is beside it, is between these. */
  edges: Edges;
  /** All that can scroll the list up and down, from the inside out: the last one is the page. */
  scrollers: HTMLElement[];
  /** Whether the first of them has nothing to scroll. Of the page, nobody asks that. */
  fits?: boolean;
}

/** What cuts and what scrolls `list`, from the inside out. It was `height` high before the change. */
function viewOf(list: HTMLElement, height = 0): View {
  const { body, documentElement, defaultView } = list.ownerDocument;
  const view: View = {
    edges: [0, -defaultView!.innerWidth, -defaultView!.innerHeight, 0],
    scrollers: [],
  };
  for (let node: HTMLElement | null = list; node; node = node.parentElement) {
    const { overflowY, position } = getComputedStyle(node);
    const isPage = node.contains(body);
    const held = node.getAttribute(SLIDING);
    if (held || node === documentElement || /auto|scroll/.test(overflowY)) {
      if (!view.scrollers[0] && !isPage) {
        // Rows that slide in it already make it longer than it is, and it is `hidden` while it is held
        // as one that fits. So it still does, unless the list alone is too long for it by now.
        const { scrollHeight } = held ? list : node;
        view.fits = scrollHeight <= node.clientHeight && /auto|fits/.test(held || overflowY);
      }
      view.scrollers.push(node);
    }
    // The window is all that cuts the page.
    if (isPage) continue;
    if (overflowY !== 'visible') {
      const box = node.getBoundingClientRect();
      const zoom = zoomOf(node);
      // Its border and its scrollbars are around what is seen in it.
      box.x += node.clientLeft * zoom;
      box.y += node.clientTop * zoom;
      box.width -= (node.offsetWidth - node.clientWidth) * zoom;
      box.height -= (node.offsetHeight - node.clientHeight) * zoom;
      // A list that scrolls itself may be no higher than its rows. The one that leaves from its end
      // is then seen where the list was.
      if (node === list) box.height = Math.max(box.height, height);
      view.edges = edgesOf(box).map((edge, side) => Math.max(edge, view.edges[side]!));
    }
    // A dialog or a popover: what is around it neither cuts nor moves it.
    if (position === 'fixed') break;
  }
  return view;
}

function isSeen(place: DOMRect | undefined, { edges }: View): boolean {
  // Each edge of one that is seen is past the one across.
  return !!place && edgesOf(place).every((edge, side) => edge < -edges[(side + 2) % 4]!);
}

/** What each scroller that is held waits for. */
const holds = new WeakMap<HTMLElement, Promise<void>>();

/**
 * Holds what scrolls the list while `running` is (leaving.css). Firefox takes a slide for a change of
 * the layout, and would scroll after it to keep what is read where it is: any of the scrollers, and
 * the page. And in every browser, a row that starts below its place would show a scrollbar for a
 * moment where the whole list fits.
 */
function hold({ scrollers, fits }: View, running: Animation[]): void {
  for (const scroller of scrollers) {
    // Whether it fits is known of the first one alone. What another list has said of one further out
    // stays.
    scroller.setAttribute(
      SLIDING,
      (scroller !== scrollers[0] ? scroller.getAttribute(SLIDING) : fits && 'fits') || '',
    );
    const over: Promise<void> = Promise.all([holds.get(scroller), ended(running)]).then(() => {
      // Rows that have begun to slide in it since then hold it too, and let go of it.
      if (holds.get(scroller) === over) scroller.removeAttribute(SLIDING);
    });
    holds.set(scroller, over);
  }
}

/**
 * Puts rows that are gone back on the page, each where it was drawn, over what is beside the list:
 * in empty copies of the list and of what they were in. There the CSS of the list still reaches them,
 * while the list itself counts only the rows that it has. What makes the copies draw nothing and take
 * no room is in leaving.css. Null, with nothing put anywhere, when that would move something.
 *
 * A row is where it was among the others, which are empty in there: CSS may say how the first one
 * looks, or the last, or every other one.
 *
 * The copy of the list is as large as the list was and where it is: its CSS may go by that. The box
 * around it covers what is seen of the list, and cuts off what slides out of there, which a scroller
 * does not do that is `static`. The one around both is empty, for all that the page and a scroller
 * know: nothing in it is there to scroll to, and the page may get shorter while a row fades.
 */
function putBack(
  rows: HTMLElement[],
  { list, bare, was, box: old, parents, places }: NotedRows,
  box: DOMRect,
  { edges }: View,
  px: (length: number) => string,
): HTMLElement | null {
  const copies = new Map<HTMLElement, HTMLElement>();
  const copyOf = (element: HTMLElement): HTMLElement => {
    let copy = copies.get(element);
    if (!copy) {
      copy = element === list ? bare : (element.cloneNode() as HTMLElement);
      strip(copy);
      copy.setAttribute('data-flg-shell', '');
      copy.removeAttribute(SLIDING);
      copies.set(element, copy);
      if (element !== list) copyOf(parents.get(element)!).append(copy);
    }
    return copy;
  };
  const cutter = list.ownerDocument.createElement('div');
  cutter.setAttribute('data-flg-shell', '');
  const shell = cutter.cloneNode() as HTMLElement;
  cutter.append(copyOf(list));
  shell.append(cutter);
  shell.setAttribute('data-flg-leaving', '');
  shell.setAttribute('inert', '');
  shell.setAttribute('aria-hidden', 'true');
  const lay = (el: HTMLElement, x: number, y: number, width: number, height: number) => {
    Object.assign(el.style, {
      left: px(x),
      top: px(y),
      width: px(width),
      height: px(height),
      // What the app has shifted it by, as a row that was swiped to the side, is in its place already.
      // So is its `scale`, which leaving.css takes off: nothing here moves it by that.
      translate: 'none',
      transform: 'none',
    });
  };
  const [top, right, bottom, left] = edges as [number, number, number, number];
  lay(copyOf(list), box.x - left, box.y - top, old.width, old.height);
  for (const row of was) {
    const isGone = rows.includes(row);
    if (isGone) {
      const at = places.get(row)!;
      lay(row, at.x - box.x, at.y - box.y, at.width, at.height);
    }
    copyOf(parents.get(row)!).append(isGone ? row : cutter.cloneNode());
  }
  if (!putBeside(shell, list)) {
    shell.remove();
    return null;
  }
  // Over the list, which lies where the row is by now, and may have a glass surface. Of two with the
  // same `z-index`, the later one is on top.
  const { zIndex } = getComputedStyle(list);
  shell.style.zIndex = shell.nextSibling === list ? `${(+zIndex || 0) + 1}` : zIndex;
  // What the app brings a row in with starts again now that the row is back, and its last move goes
  // on: both end. Only what has no end is left alone, as a spinner that turns. (jsdom has no
  // animations.)
  for (const one of shell.getAnimations?.({ subtree: true }) ?? []) {
    if (one.effect!.getComputedTiming().endTime !== Infinity) one.finish();
  }
  // What it is placed in may not begin where the list does.
  const at = shell.getBoundingClientRect();
  lay(cutter, left - at.x, top - at.y, -right - left, -bottom - top);
  return shell;
}

/**
 * Lets the rows of a list slide from where `noteRows` found them to where they are now. A new row
 * opens from its top, always down to the row under it, which it pushes. One that is gone fades, and
 * the row under it closes over it. Nothing moves when none of the rows that changed is seen, or when
 * this is another list than before: more than 8 rows came or went, or not one has stayed. `restRows`
 * comes before it. What was noted is used up.
 */
export function slideRows(
  noted: NotedRows,
  rows: readonly HTMLElement[],
  { starts, leaves, enters, fades, order }: SlideOptions = {},
): void {
  const { list, was, places } = noted;
  const gone = was.filter((row) => !rows.includes(row));
  const come = rows.filter((row) => !was.includes(row));
  const stayed = rows.filter((row) => was.includes(row));
  const theme = themeOf(list);
  if (!theme || !list.isConnected || rows.length > MOST_ROWS) return;
  if (
    // One more than may change at once.
    gone[MOST_CHANGES] ||
    come[MOST_CHANGES] ||
    // Another list, as the next page of a table is.
    (gone[0] && come[0] && !stayed[0])
  ) {
    return;
  }
  const kept = was.filter((row) => rows.includes(row));
  const moved = movedRows(kept, stayed);
  if (order === 'one' && moved.length > 1) return;

  // Everything is read before the first row moves: a rectangle that is read after `animate` makes the
  // browser work the whole list out again.
  const box = list.getBoundingClientRect();
  const view = viewOf(list, noted.box.height);
  // The rows start from where they were seen in the innermost box that has scrolled in this change,
  // be it the list itself. The browser scrolls it by as much as what is above them in it has got
  // higher or lower, so that nobody sees them move, and back from its end when a row has gone. At
  // its end or its start it may do only a part of that, and the rows slide by what is left. When
  // nothing has scrolled, they go along with the top of the list.
  const frame = noted.frames.find((one) => one.element.scrollTop !== one.scrollTop);
  let down = box.y - noted.box.y;
  if (frame) {
    // The rows go along with the edge of the box that has moved less in the window. A message that
    // came up above the box has pushed it down: both edges moved alike, and rows that did not go
    // along would be cut off there. Or the box fills what the message leaves of a column, and is
    // resized: its top edge alone moved, and the rows at its end have stayed with the other one.
    const now = boxOf(frame.element);
    const top = now.top - frame.box.top;
    const bottom = now.bottom - frame.box.bottom;
    down = Math.abs(top) < Math.abs(bottom) ? top : bottom;
  }
  for (const place of places.values()) {
    place.x += box.x - noted.box.x;
    place.y += down;
  }
  const zoom = zoomOf(list);
  const after = seenOf(rows);
  starts?.(places, after);
  const px = (length: number) => length / zoom + 'px';
  const isShown = (row: HTMLElement) =>
    isSeen(places.get(row), view) || isSeen(after.get(row), view);
  // A change that nobody sees moves nothing, but stops no row half way either.
  if (!noted.moving && ![...gone, ...come, ...moved].some(isShown)) return;
  const fading = gone.filter((row) => leaves?.(row) !== false && isShown(row) && pictureOf(row));
  const shell = fading[0] ? putBack(fading, noted, box, view, px) : null;

  const running: Animation[] = [];
  const leaving: Animation[] = [];
  /** The last row so far that was there before, in the order of now. */
  let above: HTMLElement | undefined;
  let uncovered = 0;
  for (const row of [...rows, ...fading]) {
    const from = places.get(row);
    const to = after.get(row);
    if (from) above = row;
    // One that stays but was not drawn, or is not now, comes from nowhere.
    if (!isShown(row) || (!(from && to) && stayed.includes(row))) continue;
    const x = from && to ? from.x - to.x : 0;
    const { top, bottom, height } = (to ?? from)!;
    const column = to ? rows : was;
    // In a list that is laid out as a grid, those that follow are beside it first.
    const below = column
      .slice(column.indexOf(row) + 1)
      .find((one) => ((to ? after : places).get(one)?.top as number) > top);
    // A new row opens in the gap that the rows under it leave as they move down: where the one began
    // that was under the last row above. So several new ones open from one place, each pushing the
    // next. A row that is gone closes the other way, where the next one begins that stays. With none
    // under it, that is at the bottom of the last one.
    const next = was.slice(was.indexOf(above!) + 1).find((one) => (to ? places : after).has(one));
    /** The top of the row at the other end of its way: where it comes from, or where it goes. */
    const away =
      (from && to ? from : (to ? places : after).get(next!))?.top ??
      [...(to ? places : after).values()].at(-1)?.bottom ??
      top;
    // Both are cut off right where the row under them begins: the words of two rows are never on top
    // of each other. The sides stay open for the shadow of a card, and so does the gap between two
    // rows. Under the last one there is nothing, but for a row that is gone from the same place.
    const over =
      bottom - ((to ? after : places).get(below!)?.top ?? bottom + (next ? 0 : 24 * zoom));
    const open = { clipPath: `inset(-24px -24px ${px(Math.min(0, over))})` };
    // By `translate`, for a row may have a `transform` of its own: a virtual list that leaves its rows
    // in the flow shifts them all so, by what it leaves out above them.
    const start = { translate: `${px(x)} ${px(away - top)}` };
    const shut = { clipPath: 'inset(-24px -24px 100%)', ...start };
    // One that is not all uncovered yet goes on from there, whether it stays or goes.
    const cut = from?.cut && { clipPath: from.cut };
    if (!to) {
      row.style.opacity = from!.opacity;
      leaving.push(
        row.animate([cut || open, shut], { ...theme.slide, fill: 'forwards' }),
        // By `transform`, beside the way that it goes: it has none of its own any more.
        row.animate(
          [{ opacity: 0, transform: 'translate(calc(2 * var(--flg-motion-shift)))' }],
          theme.fade,
        ),
      );
      continue;
    }
    // A `translate` of the app's own stays, and this is added to it. Only there: what is added is work
    // for the main thread.
    const slide: Timing = /\d/.test(to.translate!)
      ? { ...theme.slide, composite: 'add' }
      : theme.slide;
    let move: Animation;
    if (from && !cut) {
      if (running.length >= MOST_MOVING || Math.hypot(away - top, x) < 0.5) continue;
      move = row.animate([start, { translate: '0 0' }], slide);
    } else {
      if (!from) {
        if (enters?.(row) === false) continue;
        // Only what fades waits for its turn. The rows under a new one do not wait to move down.
        const delay = uncovered++ * theme.stagger;
        if (fades?.(row) !== false) row.animate([{ opacity: 0 }, {}], { ...theme.appear, delay });
      }
      // A thousandth of the way back from `over` to how far apart the two edges were at the start: the
      // bottom of this row, and the top of the one under it, which opens in the gap if it is new. A
      // spring goes past its end, and is drawn there from the last two frames. Until the end, rows
      // that are gone may lie between this one and the next that stays, and give way to it. Past the
      // end there are none, and the next one may stand still. So the last two frames alone keep this
      // one off that one, wherever it is on its way.
      const nextAway = (places.get(below!) ?? places.get(next!))?.top ?? away;
      const late = (999 * over + height + away - nextAway) / 1000;
      move = row.animate(
        [{ ...shut, ...cut }, { offset: 0.999, clipPath: `inset(-24px -24px ${px(late)})` }, open],
        slide,
      );
    }
    moves.set(row, move);
    running.push(move);
  }
  if (shell) {
    running.push(...leaving);
    void ended(leaving).then(() => shell.remove());
  }
  hold(view, running);
}

/**
 * Brings in the rows that take the place of a skeleton: those that are seen fade in and rise, one
 * after another.
 */
export function enterRows(list: HTMLElement, rows: readonly HTMLElement[]): void {
  const theme = themeOf(list);
  if (!theme) return;
  const view = viewOf(list);
  const seen = rows.filter((row) => isSeen(row.getBoundingClientRect(), view));
  const running = seen.slice(0, MOST_MOVING).map((row, index) => {
    const frames = enterFrames(
      '0 var(--flg-motion-shift)',
      theme.slide.easing!,
      theme.appear.easing!,
    );
    // A long list is there soon enough: those further down come together.
    const delay = Math.min(index, 8) * theme.stagger;
    const move = row.animate(frames, { ...theme.slide, easing: 'linear', delay });
    setMove(row, move);
    return move;
  });
  hold(view, running);
}

interface ListMotionProps {
  /** The rows can only have changed when this is another value. */
  when: unknown;
  /** Asked for before each change. Null when nothing is to slide, whatever has changed so far. */
  list: () => HTMLElement | null;
  rowsOf: (list: HTMLElement) => HTMLElement[];
  options?: SlideOptions;
  children: ReactNode;
}

/**
 * Goes around a list, and slides its rows when they change. `getSnapshotBeforeUpdate` is the only
 * place where React says that it is about to change the DOM, and it has no hook: this is a class for
 * no other reason.
 */
export class ListMotion extends Component<ListMotionProps> {
  /** What was written down for a change that the rows have not slid for yet. */
  private noted: NotedRows | null = null;

  getSnapshotBeforeUpdate({ when }: ListMotionProps): null {
    const list = this.props.list();
    // A second change can come before the rows of the first one slide, as from the state that a
    // layout effect sets. They slide once, from where they were seen.
    if (!list) this.noted = null;
    else if (this.props.when !== when) this.noted ??= noteRows(list, this.props.rowsOf(list));
    return null;
  }

  /**
   * The rows are in their places at once, and slide a moment later, still before the page is drawn: a
   * component around this one may scroll to a row in this commit, or focus it, and must find it where
   * it stays.
   */
  componentDidUpdate(): void {
    const { noted } = this;
    if (!noted) return;
    const rows = this.props.rowsOf(noted.list);
    if (isSame(noted.was, rows)) this.noted = null;
    else restRows(rows);
    queueMicrotask(() => {
      if (this.noted !== noted) return;
      this.noted = null;
      slideRows(noted, this.props.rowsOf(noted.list), this.props.options);
    });
  }

  render(): ReactNode {
    return this.props.children;
  }
}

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
    setMove(row, move);
  }
}
