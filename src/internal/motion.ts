// Motion that CSS cannot start by itself, because it answers an event: it runs on Web Animations.
// The durations and curves are the theme's, read off the element, so the level of motion around it
// and reduced motion decide here as they do in the CSS.

/** A duration of the theme in milliseconds: `ms` or `s`; 0 for anything else. */
export function msOf(value: string): number {
  const text = value.trim();
  const amount = Number.parseFloat(text);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (text.endsWith('ms')) return amount;
  return text.endsWith('s') ? amount * 1000 : 0;
}

/**
 * Runs `frames` on `el` over `--flg-duration-normal` of `el`. Null, and nothing runs, when that is
 * 0ms (reduced motion), or when the engine has no Web Animations or cannot read the easing.
 */
export function play(
  el: Element,
  frames: Keyframe[],
  options: { easing: 'spring' | 'ease-out'; delay?: number },
): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const theme = getComputedStyle(el);
  const duration = msOf(theme.getPropertyValue('--flg-duration-normal'));
  if (duration === 0) return null;
  const easing =
    options.easing === 'spring'
      ? theme.getPropertyValue('--flg-ease-spring').trim()
      : options.easing;
  try {
    return el.animate(frames, {
      duration,
      delay: options.delay ?? 0,
      easing,
      fill: 'backwards',
    });
  } catch {
    // An engine that does not read `linear()` throws here: the change shows without moving.
    return null;
  }
}

/** A mark the user has just made (a check, a star) swells once. */
export function pop(el: Element | null): void {
  if (!el) return;
  // Five times what a press takes off, so the two levels of motion swell by their own amounts.
  const swollen = 'calc(1 + 5 * (1 - var(--flg-press-scale)))';
  play(el, [{ scale: '1' }, { scale: swollen }, { scale: '1' }], { easing: 'ease-out' });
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
  const heights: number[] = [];
  // Measured by the layout and not by rectangles: the panel is still scaled down.
  for (const item of panel.querySelectorAll<HTMLElement>('.flg-menu-item')) {
    // The items of a submenu are in this panel in the DOM, and follow when it opens itself.
    if (item.closest('.flg-menu') !== panel) continue;
    const top = topWithin(item, panel);
    if (top >= bottom) break;
    const height = item.offsetHeight;
    if (top + height <= panel.scrollTop) continue;
    heights.push(height);
    if (items.push(item) === STAGGERED) break;
  }
  const shift = Number.parseFloat(getComputedStyle(panel).getPropertyValue('--flg-motion-shift'));
  const running: Animation[] = [];
  for (const [at, item] of items.entries()) {
    const from: Keyframe = { opacity: 0, translate: '0 var(--flg-motion-shift)' };
    // Started more than half its height below its place, an item lies mostly over the next one's,
    // unseen until its turn: a press there, on what looks empty, would run its command. So it takes
    // no pointer until half way in (a discrete property flips there, and the backwards fill holds it
    // through the delay). Started nearer, most of it is on its own place, where an early press is
    // meant for it and must still find it.
    if (shift > heights[at]! / 2) from.pointerEvents = 'none';
    const animation = play(
      item,
      // No opacity at the end, so that it is the item's own: a disabled one is dimmed.
      [from, { translate: '0 0' }],
      { easing: 'spring', delay: running.length * 0.7 * stagger },
    );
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
  const end = () => running.forEach((animation) => animation.finish());
  doc.addEventListener('keydown', end, true);
  // A cancelled one counts as ended. A later opening has its own animations and its own attribute.
  void Promise.all(running.map((one) => one.finished.catch(() => undefined))).then(() => {
    doc.removeEventListener('keydown', end, true);
    if (staggered.get(panel) === running) panel.removeAttribute('data-staggering');
  });
}
