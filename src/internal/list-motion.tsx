// How the rows of a list close the gap that one leaves, or make room for one that comes (spec phase
// 10 §3.6). Right before React changes the DOM, `noteRows` writes down where each row is drawn. After
// that, `slideRows` lets each row that is elsewhere slide there from where it was, uncovers the new
// ones, and puts those that are gone back beside the list for as long as they fade. `<ListMotion>`
// does so around the DOM of a list. Toasts keep a rhythm of their own, since they wait for the one
// that leaves: that is `placesOf` and `glide`.
import { Component } from 'react';
import type { ReactNode } from 'react';
import { zoomOf } from './layout-scale';
import { pictureOf, strip } from './leaving';
import { ended, msOf, play } from './motion';

/** The rows of a longer list do not move: to measure them all would hold the page up. */
const MOST_ROWS = 200;

/** More rows that come or go at once are another view of the data, as after a filter. */
const MOST_CHANGES = 8;

/** No more rows than this move at once. */
const MOST_MOVING = 60;

/** Set on what scrolls the list while its rows slide (leaving.css). */
const SLIDING = 'data-flg-sliding';

/** What `noteRows` writes down. All but `list` is for this file alone. */
export interface NotedRows {
  list: HTMLElement;
  /** Where the list was, and each of its rows as it was drawn, in the window. */
  box: DOMRect;
  places: Map<HTMLElement, DOMRect>;
  /** What each row was in, and each group around it, up to the list. */
  parents: Map<HTMLElement, HTMLElement>;
  /** How far down all that is around the list was scrolled. */
  scrolled: number;
  /** Whether a row was on its way already. */
  moving: boolean;
}

export interface SlideOptions {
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
  if (duration === 0) return null;
  const exit = 1.3 * msOf(read('--flg-duration-exit'));
  const slide: Timing = { duration, easing: read('--flg-ease-spring'), fill: 'backwards' };
  const fade: Timing = { duration: exit, easing: read('--flg-ease-exit'), fill: 'forwards' };
  try {
    // What `animate` would throw for, as a curve that the engine cannot read, asked before the first
    // row moves: the change then shows without moving.
    for (const timing of [slide, fade]) new KeyframeEffect(null, null, timing);
  } catch {
    return null;
  }
  return { slide, fade, stagger: msOf(read('--flg-stagger')) };
}

/** How far down all that is around `list` is scrolled, in the pixels of the window. */
function scrolledBy(list: HTMLElement): number {
  let sum = 0;
  for (let node = list.parentElement; node; node = node.parentElement) {
    const { scrollTop } = node;
    // What scrolls counts in the pixels of its own zoom, but for the page, whatever its zoom is.
    if (scrollTop !== 0) sum += scrollTop * (node.parentElement ? zoomOf(node) : 1);
  }
  return sum;
}

function rectsOf(rows: readonly HTMLElement[]): Map<HTMLElement, DOMRect> {
  return new Map(rows.map((row) => [row, row.getBoundingClientRect()]));
}

/** The last move of each row. */
const moves = new WeakMap<HTMLElement, Animation>();

/** A row has one move at a time: one that waits can end after this one, and the row would jump back. */
function setMove(row: HTMLElement, move: Animation | null): void {
  moves.get(row)?.cancel();
  if (move) moves.set(row, move);
}

/**
 * Writes down where the rows of `list` are drawn, right before they change. Null when nothing will
 * move: at 0ms, without Web Animations, in a page that is hidden, or with more than 200 rows.
 */
export function noteRows(list: HTMLElement, rows: readonly HTMLElement[]): NotedRows | null {
  if (rows.length > MOST_ROWS || !themeOf(list)) return null;
  const parents = new Map<HTMLElement, HTMLElement>();
  for (const row of rows) {
    for (let node = row; node !== list && !parents.has(node); node = parents.get(node)!) {
      parents.set(node, node.parentElement!);
    }
  }
  return {
    list,
    box: list.getBoundingClientRect(),
    places: rectsOf(rows),
    parents,
    scrolled: scrolledBy(list),
    moving: rows.some((row) => moves.get(row)?.playState === 'running'),
  };
}

function isSame(was: readonly HTMLElement[], now: readonly HTMLElement[]): boolean {
  return was.length === now.length && was.every((row, at) => row === now[at]);
}

/** Whether other rows, or the same ones in another order, are there now. Reads no layout. */
export function rowsChanged({ places }: NotedRows, rows: readonly HTMLElement[]): boolean {
  return !isSame([...places.keys()], rows);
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
  const at = was.findIndex((row, index) => row !== now[index]);
  if (at === -1) return [];
  // Either the one that was here has gone from here, or the one that is here now has come.
  const one = [was[at]!, now[at]!].find((row) => {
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

function edgesOf({ top, right, bottom, left }: DOMRect): Edges {
  return [top, -right, -bottom, left];
}

/** The window of a list. */
interface View {
  /** What is seen of the list, and of what is beside it, is between these. */
  edges: Edges;
  /** The innermost element that cuts off what is outside of it. */
  cutter: HTMLElement | undefined;
  /** What scrolls the list up and down, unless that is the page. */
  scroller: HTMLElement | undefined;
  /** Whether it has nothing to scroll. */
  fits: boolean;
}

/** What is left of the window between the edges of all that cuts `list`, which was `height` high. */
function viewOf(list: HTMLElement, height: number): View {
  const { body, defaultView } = list.ownerDocument;
  const { innerWidth, innerHeight } = defaultView!;
  const view: View = {
    edges: [0, -innerWidth, -innerHeight, 0],
    cutter: undefined,
    scroller: undefined,
    fits: false,
  };
  for (let node: HTMLElement | null = list; node && node !== body; node = node.parentElement) {
    const { overflowY, position } = getComputedStyle(node);
    if (overflowY !== 'visible') {
      view.cutter ??= node;
      const box = node.getBoundingClientRect();
      // A list that scrolls itself may be no higher than its rows. The one that leaves from its end
      // is then seen where the list was.
      if (node === list) box.height = Math.max(box.height, height);
      view.edges = edgesOf(box).map((edge, side) => Math.max(edge, view.edges[side]!));
    }
    const held = node.getAttribute(SLIDING);
    if (!view.scroller && (held !== null || /auto|scroll/.test(overflowY))) {
      view.scroller = node;
      // Rows that slide in it already make it longer than it is, and it may be `hidden` while it is
      // held. So one that did fit still does, unless the list alone is too long for it by now.
      const { scrollHeight } = held === null ? node : list;
      view.fits = /auto|fits/.test(held ?? overflowY) && scrollHeight <= node.clientHeight;
    }
    // A dialog or a popover: what is around it does not cut it.
    if (position === 'fixed') break;
  }
  return view;
}

function isSeen(place: DOMRect | undefined, { edges }: View): boolean {
  // One that is not drawn has no width. Each edge of one that is seen is past the one across.
  return !!place?.width && edgesOf(place).every((edge, side) => edge < -edges[(side + 2) % 4]!);
}

/** What each scroller that is held waits for. */
const holds = new WeakMap<HTMLElement, Promise<void>>();

/**
 * Holds what scrolls the list while `running` is (leaving.css). When something above it changes, the
 * browser would scroll to keep what is read where it is, which the slides do themselves. And a row
 * that starts below its place would show a scrollbar for a moment where the whole list fits.
 */
function hold({ scroller, fits }: View, running: Animation[]): void {
  if (!scroller) return;
  scroller.setAttribute(SLIDING, fits ? 'fits' : '');
  const over: Promise<void> = Promise.all([holds.get(scroller), ended(running)]).then(() => {
    // Rows that have begun to slide in it since then hold it too, and let go of it.
    if (holds.get(scroller) === over) scroller.removeAttribute(SLIDING);
  });
  holds.set(scroller, over);
}

/**
 * Puts rows that are gone in empty copies of the list and of what they were in: there the CSS of the
 * list still reaches them, while the list itself counts only the rows that it has. What makes the
 * copies draw nothing and take no room is in leaving.css.
 */
function shellOf({ list, parents }: NotedRows, rows: HTMLElement[]): HTMLElement {
  const copies = new Map<HTMLElement, HTMLElement>();
  const copyOf = (element: HTMLElement): HTMLElement => {
    let copy = copies.get(element);
    if (!copy) {
      copy = element.cloneNode() as HTMLElement;
      strip(copy);
      copy.removeAttribute(SLIDING);
      copy.setAttribute('data-flg-shell', '');
      copies.set(element, copy);
      if (element !== list) copyOf(parents.get(element)!).append(copy);
    }
    return copy;
  };
  for (const row of rows) copyOf(parents.get(row)!).append(row);
  const shell = copyOf(list);
  shell.setAttribute('data-flg-leaving', '');
  shell.setAttribute('aria-hidden', 'true');
  shell.setAttribute('inert', '');
  return shell;
}

/**
 * Puts the shell after the list, or before it where the page gives a margin to all but the last of
 * its kind, as `space-y` of Tailwind does. False, with nothing put anywhere, when either would move
 * the list or what it is in.
 */
function insert(shell: HTMLElement, list: HTMLElement): boolean {
  const layout = () =>
    JSON.stringify([list, list.parentElement ?? list].map((el) => el.getBoundingClientRect()));
  const before = layout();
  for (const where of ['after', 'before'] as const) {
    list[where](shell);
    if (layout() === before) return true;
  }
  shell.remove();
  return false;
}

/** What is measured right after a change, in the window. */
interface Drawn {
  /** Where the list is now. */
  box: DOMRect;
  view: View;
  /** Where the rows were drawn, and where they are now. */
  before: Map<HTMLElement, DOMRect>;
  after: Map<HTMLElement, DOMRect>;
  /** The same length in a style, which counts in the pixels of a page that may be zoomed. */
  px: (length: number) => string;
}

/** Measures `rows`, and moves the places in `noted` along: they are read once. */
function measure(noted: NotedRows, rows: readonly HTMLElement[]): Drawn {
  const { list, box: was, places: before, scrolled } = noted;
  const box = list.getBoundingClientRect();
  // The rows are where they were in the list, wherever that has gone on the page. But when what is
  // around it has scrolled in this change, as back from its end when a row has gone, they start from
  // where they were in the window.
  const y = box.y - was.y - (scrolled - scrolledBy(list));
  for (const place of before.values()) {
    place.x += box.x - was.x;
    place.y += y;
  }
  const zoom = zoomOf(list);
  return {
    box,
    view: viewOf(list, was.height),
    before,
    after: rectsOf(rows),
    px: (length) => `${length / zoom}px`,
  };
}

/**
 * Puts rows that are gone back on the page, each where it was drawn, over what is beside the list.
 * Null when that would move something there.
 */
function putBack(
  noted: NotedRows,
  rows: HTMLElement[],
  { box, view, before, px }: Drawn,
): HTMLElement | null {
  const shell = shellOf(noted, rows);
  const lay = (el: HTMLElement, x: number, y: number, width: number, height = 0) => {
    el.style.cssText += `;left:${px(x)};top:${px(y)};width:${px(width)};height:${px(height)}`;
  };
  lay(shell, 0, 0, box.width);
  for (const row of rows) {
    const { x, y, width, height } = before.get(row)!;
    lay(row, x - box.x, y - box.y, width, height);
  }
  if (!insert(shell, noted.list)) return null;
  // What the app brings a row in with starts again now that the row is back, and its last slide goes
  // on. Only what has no end is left alone, as a spinner that turns. (jsdom has no animations.)
  for (const one of shell.getAnimations?.({ subtree: true }) ?? []) {
    if (one.effect?.getComputedTiming().endTime !== Infinity) one.finish();
  }
  // What it is placed in may not begin where the list does.
  const at = shell.getBoundingClientRect();
  lay(shell, box.x - at.x, box.y - at.y, box.width);
  // A scroller does not cut what has a position when it has none itself. Not where it does: a glass
  // row inside a `clip-path` blurs nothing of the page in Chromium.
  if (view.cutter && !view.cutter.contains(shell.offsetParent)) {
    // The shell lies along the top of the list, with no height.
    const own = edgesOf(new DOMRect(box.x, box.y, box.width));
    const cut = own.map((edge, side) => px(view.edges[side]! - edge));
    shell.style.clipPath = `inset(${cut.join(' ')})`;
  }
  return shell;
}

/** What shows nothing of a row. The sides stay open for the shadow of a card. */
const COVERED = 'inset(-24px -24px 100%)';

/**
 * Fades a row that is gone, to the side. Meanwhile the row under it moves up over it, and it is cut
 * off right where that one begins: the words of two rows are never on top of each other. When the row
 * under it is gone too, both go along with the next one that stays, or with the end of the list.
 */
function fade(row: HTMLElement, { before, after, px }: Drawn, theme: Theme): Animation[] {
  const { top, bottom } = before.get(row)!;
  const was = [...before.keys()];
  const under = was.slice(was.indexOf(row) + 1);
  const next = under.find((other) => after.has(other));
  const end = next ? after.get(next)!.top : ([...after.values()].at(-1)?.bottom ?? top);
  // The shadow of a card falls on the gap under it.
  const gap = under[0] ? px(Math.min(0, bottom - before.get(under[0])!.top)) : '-24px';
  return [
    row.animate(
      [
        { clipPath: `inset(-24px -24px ${gap})` },
        { clipPath: COVERED, transform: `translateY(${px(end - top)})` },
      ],
      { ...theme.slide, fill: 'forwards' },
    ),
    row.animate([{ opacity: 0, translate: 'calc(2 * var(--flg-motion-shift)) 0' }], theme.fade),
  ];
}

const always = () => true;

/**
 * Lets the rows of a list slide from where `noteRows` found them to where they are now. A new row is
 * uncovered from its top, and one that is gone fades where it was. Nothing moves when none of the rows
 * that changed is seen, or when this is another list than before: more than 8 rows came or went, or
 * not one has stayed. `restRows` comes before it. What was noted is used up.
 */
export function slideRows(
  noted: NotedRows,
  rows: readonly HTMLElement[],
  { leaves = always, enters = always, fades = always, order }: SlideOptions = {},
): void {
  const { list, places } = noted;
  const was = [...places.keys()];
  const gone = was.filter((row) => !rows.includes(row));
  const come = rows.filter((row) => !places.has(row));
  const stayed = rows.filter((row) => places.has(row));
  const theme = themeOf(list);
  if (!theme || !list.isConnected || rows.length > MOST_ROWS) return;
  if (gone.length > MOST_CHANGES || come.length > MOST_CHANGES) return;
  // Another list, as the next page of a table is.
  if (gone[0] && come[0] && !stayed[0]) return;
  const kept = was.filter((row) => rows.includes(row));
  const moved = movedRows(kept, stayed);
  if (order === 'one' && moved.length > 1) return;

  // Everything is read before the first row moves: a rectangle that is read after `animate` makes the
  // browser work the whole list out again.
  const drawn = measure(noted, rows);
  const { before, after, view, px } = drawn;
  const isShown = (row: HTMLElement) =>
    isSeen(before.get(row), view) || isSeen(after.get(row), view);
  // A change that nobody sees moves nothing, but stops no row half way either.
  if (!noted.moving && ![...gone, ...come, ...moved].some(isShown)) return;
  const fading = gone.filter((row) => leaves(row) && isShown(row) && pictureOf(row));
  const uncovered = come.filter((row) => enters(row) && isShown(row));
  const shell = fading.length > 0 ? putBack(noted, fading, drawn) : null;

  const running: Animation[] = [];
  for (const row of stayed) {
    const from = before.get(row)!;
    const to = after.get(row)!;
    const x = from.x - to.x;
    const y = from.y - to.y;
    if (Math.hypot(x, y) < 0.5) continue;
    // One that was not drawn, or is not now, comes from nowhere.
    if (!from.width || !to.width || !isShown(row)) continue;
    const frames = [{ translate: `${px(x)} ${px(y)}` }, { translate: '0 0' }];
    const slide = row.animate(frames, theme.slide);
    moves.set(row, slide);
    if (running.push(slide) === MOST_MOVING) break;
  }
  for (const [index, row] of uncovered.entries()) {
    const covered = { clipPath: COVERED, ...(fades(row) && { opacity: 0 }) };
    const timing = { ...theme.slide, delay: index * theme.stagger };
    running.push(row.animate([covered, { clipPath: 'inset(-24px)' }], timing));
  }
  if (shell) {
    const leaving = fading.flatMap((row) => fade(row, drawn, theme));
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
  const view = viewOf(list, 0);
  const seen = rows.filter((row) => isSeen(row.getBoundingClientRect(), view));
  const running = seen.slice(0, MOST_MOVING).map((row, index) => {
    const frames = [{ opacity: 0, translate: '0 var(--flg-motion-shift)' }, { translate: '0 0' }];
    // A long list is there soon enough: those further down come together.
    const delay = Math.min(index, 8) * theme.stagger;
    const move = row.animate(frames, { ...theme.slide, delay });
    setMove(row, move);
    return move;
  });
  hold(view, running);
}

interface ListMotionProps {
  /** The rows can only have changed when this is another value. */
  when: unknown;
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
    if (list && when !== this.props.when) this.noted ??= noteRows(list, this.rowsOf(list));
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
    const rows = this.rowsOf(noted.list);
    if (!rowsChanged(noted, rows)) {
      this.noted = null;
      return;
    }
    restRows(rows);
    queueMicrotask(() => {
      if (this.noted !== noted) return;
      this.noted = null;
      slideRows(noted, this.rowsOf(noted.list), this.props.options);
    });
  }

  /** Without the copy of a menu that closed as its row went, which fades at the end of the list. */
  private rowsOf(list: HTMLElement): HTMLElement[] {
    return this.props.rowsOf(list).filter((row) => !row.hasAttribute('data-flg-leaving'));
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
