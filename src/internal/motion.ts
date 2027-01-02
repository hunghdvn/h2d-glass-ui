// Motion that CSS cannot start by itself, because it answers an event: it runs on Web Animations.
// The durations and curves are the theme's, read off the element, so the level of motion around it
// and reduced motion decide here as they do in the CSS.
import { isOverRestingBox } from './layout-scale';

/** A duration of the theme in milliseconds: `ms` or `s`; 0 for anything else. */
export function msOf(value: string): number {
  const text = value.trim();
  const amount = Number.parseFloat(text);
  // `NaN` is not more than 0 either.
  if (!(amount > 0)) return 0;
  if (text.endsWith('ms')) return amount;
  return text.endsWith('s') ? amount * 1000 : 0;
}

/**
 * Runs `frames` on `el`, or on a pseudo-element of it, over `--flg-duration-normal` of `el`. Null, and
 * nothing runs, when that is 0ms (reduced motion), or when the engine has no Web Animations or cannot
 * read the easing.
 */
export function play(
  el: Element,
  frames: Keyframe[],
  options: {
    easing: 'spring' | 'ease' | 'ease-out' | 'linear';
    delay?: number;
    pseudoElement?: string;
  },
): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const theme = getComputedStyle(el);
  const duration = msOf(theme.getPropertyValue('--flg-duration-normal'));
  if (duration === 0) return null;
  // Two of them are the theme's: the spring, and the curve of what must not go past its place.
  const curve = options.easing;
  const easing =
    curve === 'spring' || curve === 'ease'
      ? theme.getPropertyValue(curve === 'spring' ? '--flg-ease-spring' : '--flg-ease').trim()
      : curve;
  try {
    return el.animate(frames, {
      duration,
      delay: options.delay ?? 0,
      easing,
      fill: 'backwards',
      pseudoElement: options.pseudoElement,
    });
  } catch {
    // An engine that does not read `linear()` throws here: the change shows without moving.
    return null;
  }
}

/**
 * The frames of what fades in as it slides from `from`, a `translate`: the `spring` passes its end,
 * and an `opacity` may not (spec phase 10 §3.1), so that has the curve `fade`. Two frames may lie
 * at one moment, each with its own curve, and what plays them is `linear`. They have no end: that
 * is the element's own place and opacity, as a disabled item is dimmed.
 */
export const enterFrames = (from: string, spring: string, fade: string): Keyframe[] => [
  { offset: 0, opacity: 0, easing: fade },
  { offset: 0, translate: from, easing: spring },
];

/** Fades `el` in as it slides from `from`, a `translate`, to its place. Null as for `play`. */
export function enterFrom(el: Element, from: string, delay = 0): Animation | null {
  const read = (name: string) => getComputedStyle(el).getPropertyValue(name);
  const frames = enterFrames(from, read('--flg-ease-spring'), read('--flg-ease-spring-fade'));
  return play(el, frames, { easing: 'linear', delay });
}

/** A mark the user has just made (a check, a star) swells once, or a pseudo-element of it does. */
export function pop(el: Element | null, pseudoElement?: string): void {
  if (!el) return;
  // Five times what a press takes off, so the two levels of motion swell by their own amounts.
  const swollen = 'calc(1 + 5 * (1 - var(--flg-press-scale)))';
  play(el, [{ scale: '1' }, { scale: swollen }, { scale: '1' }], {
    easing: 'ease-out',
    pseudoElement,
  });
}

/** What has just become the current one of its kind grows from the size of a pressed button. */
export function growIn(el: Element | null): void {
  if (!el) return;
  play(el, [{ scale: 'var(--flg-press-scale)' }, { scale: '1' }], { easing: 'spring' });
}

/** How many items follow one another, at most: the rest of a longer list is there at once. */
const STAGGERED = 8;
/** The animations of the last opening of each panel. */
const staggered = new WeakMap<Element, Animation[]>();

/** Once each of them has ended. A cancelled one counts as ended. */
export const ended = (animations: Animation[]) =>
  Promise.allSettled(animations.map((one) => one.finished));

/** Where an item is in its panel, past any positioned wrapper between them. Layout, not paint. */
function topWithin(item: HTMLElement, panel: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = item;
  while (node && node !== panel) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

/**
 * The first items that show in a menu or listbox that has just been placed, and scrolled to where
 * it opens, follow one another into their places (spec phase 10 §3.3). Call it once an opening.
 */
export function staggerIn(panel: HTMLElement | null): void {
  if (!panel) return;
  // Those of an opening that was closed and opened again at once would still be running, and their
  // items, moved down, would make this panel look as if it scrolls.
  staggered.get(panel)?.forEach((animation) => animation.cancel());
  staggered.delete(panel);
  panel.removeAttribute('data-staggering');
  const stagger = msOf(getComputedStyle(panel).getPropertyValue('--flg-stagger'));
  if (stagger === 0) return;
  // The items start below their places, which makes the panel longer for a while and would flash a
  // scrollbar on one that does not scroll (menu.css). Asked before they move.
  const fits = panel.scrollHeight <= panel.clientHeight;
  const bottom = panel.scrollTop + panel.clientHeight;
  // The layout of every item is read before the first one moves: a layout read after `animate` makes
  // the browser work the list out again, and a list can hold a thousand options. Only these reads are
  // kept apart: `play` still reads the style of each item before it animates it.
  const items: HTMLElement[] = [];
  // Measured by the layout and not by rectangles: the panel is still scaled down.
  for (const item of panel.querySelectorAll<HTMLElement>('.flg-menu-item')) {
    // The items of a submenu are in this panel in the DOM, and follow when it opens itself.
    if (item.closest('.flg-menu') !== panel) continue;
    const top = topWithin(item, panel);
    if (top >= bottom) break;
    if (top + item.offsetHeight <= panel.scrollTop) continue;
    if (items.push(item) === STAGGERED) break;
  }
  const running: Animation[] = [];
  for (const item of items) {
    const animation = enterFrom(item, '0 var(--flg-motion-shift)', running.length * 0.7 * stagger);
    if (!animation) break;
    running.push(animation);
  }
  if (running.length === 0) return;
  staggered.set(panel, running);
  if (fits) panel.setAttribute('data-staggering', '');
  // A key may scroll the list to an item (the arrows, Home, typeahead), and the browser measures an
  // item where it is drawn: one still on its way would end up partly out of view. So a key ends the
  // motion, caught on the document before the component reads it. Focus is not always in the panel.
  const doc = panel.ownerDocument;
  // The pointer is aimed by habit at where a row always is, while the panel and its items are still
  // drawn elsewhere, one row off at times: a press would run the wrong command, and a move would light
  // the wrong row. So a press ends the motion as well, the panel's own included, and goes to the item
  // that is under it then; and the last move is told again to the item under it once all are in
  // place. An event made by a script (`click()`, a test) names its item itself.
  const isIn = (event: Event) => {
    const [at] = event.composedPath();
    return event.isTrusted && at instanceof Element && at.closest('.flg-menu') === panel;
  };
  let moved: PointerEvent | undefined;
  const move = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    moved = event;
    // The panel reaches past its place for a moment, over a pointer beside it, and draws back: the
    // item drawn there is not to be lit by a hand that trembles, since nothing would put it out.
    if (isIn(event) && !isOverRestingBox(panel, event)) event.stopPropagation();
  };
  const itemAt = ({ clientX, clientY }: MouseEvent) => {
    // A document or a shadow root; the panel itself, which has no such method, once it is taken out.
    const root = panel.getRootNode() as Partial<Document>;
    const item = root.elementFromPoint?.(clientX, clientY)?.closest('.flg-menu-item');
    return item?.closest('.flg-menu') === panel ? item : undefined;
  };
  const end = () => {
    moved = undefined;
    running.forEach((animation) => animation.finish());
  };
  // The panel grows on after a key, so a press is still passed on: Ctrl may be held for it. What an
  // app runs on the panel without an end is left alone, since finishing that throws.
  const own = (typeof panel.getAnimations === 'function' ? panel.getAnimations() : []).filter(
    (animation) => animation.effect?.getComputedTiming().endTime !== Infinity,
  );
  // Where a press began and where it was lifted. The `click` that follows does not tell: for a tap,
  // the browser moves its point onto the item that is drawn nearby. One without a press before it
  // comes from a screen reader, which names its item as well.
  let began: PointerEvent | undefined;
  let lifted: PointerEvent | undefined;
  let over = false;
  const motion = new AbortController();
  const presses = new AbortController();
  const start = (event: PointerEvent) => {
    if (over) presses.abort();
    began = event.type === 'pointerdown' && isIn(event) ? event : undefined;
  };
  const lift = (event: PointerEvent) => {
    lifted = event;
  };
  const press = (event: MouseEvent) => {
    if (!event.isTrusted) return;
    const from = began;
    began = undefined;
    if (over) presses.abort();
    if (!from || !lifted || !isIn(event)) return;
    end();
    own.forEach((animation) => animation.finish());
    const item = itemAt(lifted);
    const pressed = event.composedPath()[0] as Element;
    if (item === (pressed.closest('.flg-menu-item') ?? undefined)) return;
    event.preventDefault();
    event.stopPropagation();
    // Slid from one item to another, it chooses neither, as ever.
    if (!item || item !== itemAt(from)) return;
    // The event is its own init: the keys held with it and its `detail` go along.
    item.dispatchEvent(new PointerEvent('pointermove', event));
    item.dispatchEvent(new MouseEvent('click', event));
  };
  const whileMoving = { capture: true, signal: motion.signal };
  doc.addEventListener('keydown', end, whileMoving);
  doc.addEventListener('pointermove', move, whileMoving);
  const whilePressed = { capture: true, signal: presses.signal };
  doc.addEventListener('pointerdown', start, whilePressed);
  doc.addEventListener('pointercancel', start, whilePressed);
  doc.addEventListener('pointerup', lift, whilePressed);
  doc.addEventListener('click', press, whilePressed);
  void ended([...running, ...own]).then(() => {
    motion.abort();
    // A press held until now went down on an item on its way and comes up on the one that belongs
    // there, so the browser gives its `click` to the panel: it is heard to its end.
    over = true;
    if (!began) presses.abort();
    if (moved) itemAt(moved)?.dispatchEvent(new PointerEvent('pointermove', moved));
  });
  // A later opening has its own animations and its own attribute.
  void ended(running).then(() => {
    if (staggered.get(panel) === running) panel.removeAttribute('data-staggering');
  });
}
