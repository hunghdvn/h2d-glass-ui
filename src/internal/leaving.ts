// How an overlay fades as it closes (spec phase 10 §3.3). The real one closes at once, as ever:
// React takes its content out in the same commit, and the browser hides a popover by itself. So its
// DOM is copied just before, and the copy fades in the top layer, from CSS alone, while focus,
// scroll and state are already where they belong.
import { isVisible } from './focus';
import { msOf } from './motion';

/** What moves in the panel as its copy is taken, and cannot be written in the style of the copy. */
interface Moving {
  /** What stands in the copy for the element that moves, or for the one whose pseudo-element does. */
  twin: HTMLElement;
  pseudoElement: string | null;
  /** The name of its keyframes in the CSS, which most often start again in the copy. */
  name: string | undefined;
  /** How far it had come. */
  time: Animation['currentTime'];
  /** What it changes, as it was drawn. */
  drawn: Record<string, string>;
}

interface Copy {
  root: HTMLElement;
  /** What `root` is a copy of: the panel that closes, or the frame around it. */
  source: HTMLElement;
  /** What `source` was in, from the document or the shadow root inwards. */
  around: ParentNode[];
  /** What was scrolled, by its element in the copy. */
  scrolled: { element: Element; left: number; top: number }[];
  moving: Moving[];
  shown: boolean;
  /** What makes it leave, all from the same moment. Empty until it is shown. */
  leaving: Animation[];
  /** How far `leaving` had come when `keepCopy` asked for the copy to stay. */
  kept: Animation['currentTime'];
}

/** The copies that are taken and not gone yet, by the element that closes. */
const copies = new Map<HTMLElement, Copy>();

/** A panel with more elements than this in it closes with no copy: that would take too long. */
const MOST = 1500;

/** What would load again, or run the code of the app again, if it were copied. */
const UNFIT = 'iframe, video, audio, object, embed, [is]';

/**
 * What `pictureOf` empties: each `SHELL`, and a `<dialog>` in any state. The dialog has to be the last
 * one here, for `SHELL` adds `:modal` to it.
 */
const EMPTIED = '[popover], .flg-toast-host, .flg-select-native, dialog';

/**
 * What is copied without anything in it. A closed menu or tooltip stays in the DOM, and may hold a
 * thousand options. An open one, and a modal `<dialog>` such as a confirmation, is in the top
 * layer, where its copy would not be: that of the dialog would be drawn inside this panel. The tag
 * stays, so that `:last-child` and its like still match the same elements. A `<dialog open>` that
 * is not modal is part of the panel, and is copied with it. The hidden `<select>` behind a Select
 * has an option for each of its items as well, and is never drawn.
 */
const SHELL = `${EMPTIED}:modal`;

/**
 * What no element of a copy keeps, beside its `id`: what the page knows it by, and what it points
 * to there. A radio that kept its `name` would take the mark away from the one it is a copy of.
 */
const STRIPPED = [
  'name',
  'form',
  'for',
  'list',
  'autofocus',
  'tabindex',
  'aria-live',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-owns',
  'aria-activedescendant',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
];

/** What joins the `<form>` around it, unless its `form` attribute says otherwise. */
const CONTROL = 'button, fieldset, input, output, select, textarea';

/** Whether `element` is one of `UNFIT`, or a custom element. */
export function isUnfit(element: Element): boolean {
  // SVG and MathML have names with a dash too, and theirs run no code.
  return (
    element.matches(UNFIT) || (element.localName.includes('-') && element instanceof HTMLElement)
  );
}

/** Takes off `element` what the page knows it by, and what it points to there. */
export function strip(element: Element): void {
  for (const name of STRIPPED) element.removeAttribute(name);
  // In a form of the page, a required field of the copy that is empty would hold back the submit
  // until the fade ends. An empty `form` keeps it out.
  if (element.matches(CONTROL)) element.setAttribute('form', '');
  // The shapes inside an <svg> point to its gradients and clips by their ids.
  if (element.id && !element.parentElement?.closest('svg')) element.removeAttribute('id');
}

/**
 * Makes `el`, which React has taken out of the page for good, a picture of itself that can be put
 * back for as long as it fades: no copy, so what was typed or drawn in it is still there. False when
 * it is in the page again, is too large, or must not come back.
 */
export function pictureOf(el: HTMLElement): boolean {
  if (el.isConnected) return false;
  // A dialog that was open in it is not modal any more, and would show inside of it.
  for (const shell of el.querySelectorAll(EMPTIED)) {
    shell.removeAttribute('open');
    shell.replaceChildren();
  }
  const elements = [el, ...el.querySelectorAll('*')];
  if (elements.length > MOST || elements.some(isUnfit)) return false;
  elements.forEach(strip);
  return true;
}

interface Content {
  /** Every element in the panel, without what is inside a shell. */
  elements: Element[];
  shells: Set<Node>;
  /** Every element with a shell in it, the panel among them. */
  withShells: Set<Node>;
}

/** What there is to copy in `real`; null when it is too much, or cannot be copied. */
function contentOf(real: HTMLElement): Content | null {
  const content: Content = { elements: [], shells: new Set(), withShells: new Set() };
  const all = real.querySelectorAll('*');
  for (let at = 0; at < all.length; at += 1) {
    const element = all[at]!;
    content.elements.push(element);
    if (content.elements.length > MOST || isUnfit(element)) return null;
    if (!element.matches(SHELL)) continue;
    content.shells.add(element);
    for (let node: Node = element; node !== real; node = node.parentNode!) {
      content.withShells.add(node.parentNode!);
    }
    at += element.querySelectorAll('*').length;
  }
  return content;
}

/** Copies `node`. What has no shell in it is copied by the browser as a whole, which is faster. */
function clone(node: Node, content: Content): Node {
  if (content.shells.has(node)) {
    const shell = node.cloneNode() as Element;
    // Of a dialog: an open one takes up its whole frame, also with nothing in it.
    shell.removeAttribute('open');
    return shell;
  }
  if (!content.withShells.has(node)) return node.cloneNode(true);
  const copy = node.cloneNode();
  for (const child of node.childNodes) copy.appendChild(clone(child, content));
  return copy;
}

/** The browser draws no `<dialog>` that is not open, and shows no open one as a popover. */
function asDiv(dialog: HTMLElement): HTMLElement {
  const div = dialog.ownerDocument.createElement('div');
  for (const { name, value } of dialog.attributes) {
    if (name !== 'open') div.setAttribute(name, value);
  }
  div.append(...dialog.childNodes);
  return div;
}

/** What stands in `copy` where `element` stands in `real`; nothing for what is inside a shell. */
function twinOf<T extends Element>(element: T, real: Element, copy: Element): T | undefined {
  const path: number[] = [];
  for (let node: Node = element; node !== real; node = node.parentNode!) {
    path.push(Array.prototype.indexOf.call(node.parentNode!.childNodes, node));
  }
  let twin: Node | undefined = copy;
  while (twin && path.length > 0) twin = twin.childNodes[path.pop()!];
  return twin as T | undefined;
}

/** What is chosen in a `<select>`, which the browser does not copy. */
function choose(from: HTMLSelectElement, to: HTMLSelectElement): void {
  to.selectedIndex = from.selectedIndex;
  if (!from.multiple) return;
  for (const { index, selected } of from.options) to.options[index]!.selected = selected;
}

/**
 * Writes on the copy how far all has come that moves in `real`, so that nothing jumps as it leaves:
 * the panel that opens, a group that folds in it, a mark that slides. Only what is animated is
 * written, and only on the element that it is animated on. Returns what is left for `settle`.
 */
function holdMoving(real: HTMLElement, copy: HTMLElement): Moving[] {
  const moving: Moving[] = [];
  const animations = real.getAnimations({ subtree: true });
  const dialog = real.localName === 'dialog';
  // What leaves in the copy. It has the keyframes of that there, which start from its own style.
  const panel = dialog ? real.firstElementChild : real;
  for (const one of animations) {
    const effect = one.effect as KeyframeEffect | null;
    const target = effect?.target as HTMLElement | null | undefined;
    const twin = target && twinOf(target, real, copy);
    if (!twin) continue;
    const { pseudoElement } = effect!;
    const style = getComputedStyle(target, pseudoElement);
    const drawn: Moving['drawn'] = {};
    for (const frame of effect!.getKeyframes()) {
      for (const property in frame) {
        const value = style[property as 'opacity'] ?? style.getPropertyValue(property);
        // There is more in a frame than properties. Of that, `offset` alone is the name of one too.
        if (value && property !== 'offset') drawn[property] = value;
      }
    }
    const { animationName: name } = one as Partial<CSSAnimation>;
    if (pseudoElement || (name && target !== panel)) {
      moving.push({ twin, pseudoElement, name, time: one.currentTime, drawn });
      continue;
    }
    for (const property in drawn) {
      if (property.startsWith('--')) twin.style.setProperty(property, drawn[property]!);
      else twin.style[property as 'opacity'] = drawn[property]!;
    }
    // No browser hands out what folds an item of an accordion. Its arrow turns for just as long.
    if (drawn.transform && target.matches('.flg-accordion-chevron')) {
      const item = target.closest('details')!;
      const folded = twinOf(item, real, copy)!;
      // Of the items with one name, the browser lets only one be open.
      folded.removeAttribute('name');
      folded.open = true;
      Object.assign(folded.style, { height: getComputedStyle(item).height, overflow: 'clip' });
    }
  }
  if (dialog && animations.length > 0) {
    const { opacity } = getComputedStyle(real, '::backdrop');
    copy.style.setProperty('--flg-leaving-backdrop', opacity);
  }
  return moving;
}

/**
 * Gives the copy the size of `real` from its style. The rectangle is smaller while a panel opens,
 * and `offsetWidth` is rounded, which can break the text in another place. Its margin too: the page may
 * give another one to what is where the copy will be, which would push it out of its place.
 */
function pin(copy: HTMLElement, real: HTMLElement): void {
  const { width, height, margin } = getComputedStyle(real);
  Object.assign(copy.style, { width, height, margin });
}

/** A copy of `frame` with nothing in it but `copy`, at the place of `real`. */
function inFrame(copy: HTMLElement, real: HTMLElement, frame: HTMLElement): HTMLElement {
  let left = real.offsetLeft;
  let top = real.offsetTop;
  let node = real.offsetParent as HTMLElement | null;
  while (node && node !== frame) {
    // An offset starts inside the border of the parent, and so does the place in the frame.
    left += node.clientLeft + node.offsetLeft;
    top += node.clientTop + node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  pin(copy, real);
  const place = { position: 'absolute', margin: '0', left: `${left}px`, top: `${top}px` };
  Object.assign(copy.style, place);
  let content = copy;
  for (let parent = real.parentElement!; ; parent = parent.parentElement!) {
    const shallow = parent.cloneNode() as HTMLElement;
    shallow.append(content);
    if (parent === frame) return shallow;
    // The place is counted from the frame, so nothing between the two may be positioned.
    shallow.style.position = 'static';
    content = shallow;
  }
}

/**
 * Leaves what is in the copy as it was drawn, and returns what makes the copy leave. Its elements are
 * new on the page, so what the app brings its content in with starts again: from nothing, while the
 * panel is still there to be seen. Only what has no end goes on from where it was: a spinner turns.
 */
function settle({ root, moving }: Copy): Animation[] {
  const leaving: Animation[] = [];
  const again = new Set<Moving>();
  for (const one of root.getAnimations({ subtree: true })) {
    const { animationName: name } = one as Partial<CSSAnimation>;
    if (name?.startsWith('flg-leave-')) {
      leaving.push(one);
      continue;
    }
    const effect = one.effect as KeyframeEffect | null;
    const was = moving.find(
      (other) =>
        other.name &&
        other.name === name &&
        other.twin === effect?.target &&
        other.pseudoElement === effect.pseudoElement,
    );
    if (was) {
      one.currentTime = was.time ?? one.currentTime;
      again.add(was);
    }
    if (effect?.getComputedTiming().endTime === Infinity) continue;
    if (was) one.pause();
    // It had ended, or is a transition from `@starting-style`, whose way is in the style by now.
    else one.cancel();
  }
  // The others: a style written now could start a transition, and a pseudo-element has none.
  for (const one of moving) {
    const { twin, pseudoElement, drawn } = one;
    if (!again.has(one) && /^(::(before|after))?$/.test(pseudoElement ?? '')) {
      twin.animate(drawn, { pseudoElement, fill: 'forwards' });
    }
  }
  return leaving;
}

/** Takes a copy off the page, or forgets one that is not on it. */
function takeOff(real: HTMLElement, copy: Copy): void {
  copy.root.remove();
  if (copies.get(real) === copy) copies.delete(real);
}

/**
 * Copies `real` as it is drawn now. False when nothing will fade. With `frame`, an ancestor of
 * `real`, the copy is that frame with nothing in it but `real`, at its place.
 */
export function takeCopy(real: HTMLElement, frame?: HTMLElement): boolean {
  if (typeof real.showPopover !== 'function' || typeof real.getAnimations !== 'function') {
    return false;
  }
  if (!real.isConnected || real.ownerDocument.visibilityState === 'hidden') return false;
  if (!frame && !real.matches('dialog[open]') && !real.matches(':popover-open')) return false;
  // It has a copy already, or is inside a panel that has one: only the outermost fades.
  for (const other of copies.keys()) if (other.contains(real)) return false;
  const style = getComputedStyle(real);
  if (msOf(style.getPropertyValue('--flg-duration-exit')) === 0) return false;
  // An open panel is not drawn any more once the app has hidden what is around it: it went with
  // that, and what floated next to a trigger has been moved into a corner since.
  if (!isVisible(real) || style.visibility !== 'visible') return false;
  const content = contentOf(real);
  if (!content) return false;

  let copy = clone(real, content) as HTMLElement;
  if (real.localName === 'dialog') copy = asDiv(copy);
  const scrolled: Copy['scrolled'] = [];
  for (const element of [real, ...content.elements]) {
    const { scrollLeft: left, scrollTop: top } = element;
    if (left !== 0 || top !== 0) {
      scrolled.push({ element: twinOf(element, real, copy)!, left, top });
    }
    if (element instanceof HTMLSelectElement && !content.shells.has(element)) {
      choose(element, twinOf(element, real, copy)!);
    } else if (element instanceof HTMLCanvasElement && element.width > 0 && element.height > 0) {
      twinOf(element, real, copy)!.getContext('2d')?.drawImage(element, 0, 0);
    }
  }
  // Focus lights the item of a menu, and the copy never has it.
  const focused = real.querySelector('.flg-menu-item:focus');
  if (focused) twinOf(focused, real, copy)?.setAttribute('data-highlighted', '');
  const moving = holdMoving(real, copy);
  // The copy of a submenu that closed a moment ago, say. Not sooner: a twin is found by its place.
  for (const old of copy.querySelectorAll('[data-flg-leaving]')) old.remove();

  const source = frame ?? real;
  const root = frame ? inFrame(copy, real, frame) : copy;
  pin(root, source);
  for (const element of [root, ...root.querySelectorAll('*')]) strip(element);
  // It was seen until now, also when the app hides what is around it with `visibility`.
  root.style.visibility = 'visible';
  root.setAttribute('popover', 'manual');
  root.setAttribute('data-flg-leaving', '');
  root.setAttribute('inert', '');
  root.setAttribute('aria-hidden', 'true');

  // The browser and React may close what is inside first: it fades as part of this copy, or not at
  // all.
  for (const [other, taken] of copies) {
    if (!taken.shown && real.contains(other)) takeOff(other, taken);
  }
  const around: ParentNode[] = [];
  for (let node = source.parentNode; node; node = node.parentNode) around.unshift(node);
  copies.set(real, {
    root,
    source,
    around,
    scrolled,
    moving,
    shown: false,
    leaving: [],
    kept: null,
  });
  return true;
}

/**
 * Puts a copy right after `element`, or before it where the page gives a margin to all but the last
 * in a box, as `space-y` of Tailwind does. Neither may move `element` or what it is in, nor give it
 * another margin: one that goes out of the box moves only what is around that. False when both do.
 */
export function putBeside(copy: Element, element: Element): boolean {
  const layout = () =>
    JSON.stringify([
      element.getBoundingClientRect(),
      element.parentElement?.getBoundingClientRect(),
      getComputedStyle(element).margin,
    ]);
  const before = layout();
  element.after(copy);
  if (layout() === before) return true;
  element.before(copy);
  return layout() === before;
}

/** Lists, and what of a table holds other parts of it. */
const COUNTED = 'ol, ul, dl, table, thead, tbody, tfoot, tr';

/**
 * Puts the copy right after what it is a copy of, where the theme, the level of motion and the
 * tokens of the app still reach it; else beside what is last in the innermost element around it that
 * is still drawn and is not `COUNTED`. An item that is deleted from its own menu leaves the list as
 * the only thing that is left around the menu. The copy would be the last child there, and the item
 * that is the last one by now would look like it only when the copy has gone.
 */
function insert({ root, source, around }: Copy): void {
  const gone = around.findIndex(
    (node) =>
      !node.isConnected || (node instanceof Element && getComputedStyle(node).display === 'none'),
  );
  if (gone === -1 && source.isConnected) {
    source.after(root);
    return;
  }
  const box = (gone === -1 ? around : around.slice(0, gone))
    .filter((node) => !(node instanceof Element && node.matches(COUNTED)))
    .at(-1);
  const last = box?.lastElementChild;
  if (!last) box?.append(root);
  // Where both places move something there is none for it, and it cannot be shown: the menu is gone at
  // once, as a row is there (list-motion.tsx). No fade is worth a page that jumps.
  else if (!putBeside(root, last)) root.remove();
}

/**
 * Puts the copy on the page, once, and takes it off when its `flg-leave-` animations have ended.
 * One that `keepCopy` was asked for is put back if it has gone since, or is in something that the
 * app only hid. If it is still drawn, it is left alone: to move it would start it again.
 */
export function showCopy(real: HTMLElement): void {
  const copy = copies.get(real);
  if (!copy) return;
  if (copy.shown && (copy.kept === null || copy.root.getClientRects().length > 0)) return;
  copy.shown = true;
  const { root, scrolled, kept } = copy;
  let leaving: Animation[] = [];
  // React is in a commit now, and an error would take the whole app off the page. No fade is worth
  // that: without one the panel is gone at once.
  try {
    // Throws when there is no place for it on the page, or while the browser hides another popover.
    insert(copy);
    root.showPopover();
    // Only what is drawn scrolls. At once, also where the app asks the page to scroll smoothly.
    for (const { element, left, top } of scrolled) {
      element.scrollTo({ left, top, behavior: 'instant' });
    }
    // Throws for what moved with the scrolling of something that is not drawn any more.
    leaving = settle(copy);
    if (kept !== null) for (const one of leaving) one.currentTime = kept;
  } catch {
    leaving = [];
  }
  if (leaving.length === 0) {
    takeOff(real, copy);
    return;
  }
  copy.leaving = leaving;
  // A cancelled one has ended as well: something around the copy is no longer drawn. Unless the
  // copy was put back since, and has others.
  void Promise.allSettled(leaving.map((one) => one.finished)).then(() => {
    if (copy.leaving === leaving) takeOff(real, copy);
  });
}

/**
 * For a panel that is about to go from the page, or to be hidden by `<Activity>` or `<Suspense>`,
 * when its copy is there already: what is around the panel may take the copy with it. True when the
 * next `showCopy` puts it back then. Not inside a panel that has a copy itself: only the outermost
 * fades.
 */
export function keepCopy(real: HTMLElement): boolean {
  const copy = copies.get(real);
  if (!copy) return false;
  for (const other of copies.keys()) if (other !== real && other.contains(real)) return false;
  copy.kept = copy.leaving[0]?.currentTime ?? null;
  return copy.kept !== null;
}

/** Takes the copy off at once: `real` is open again. */
export function dropCopy(real: HTMLElement): void {
  const copy = copies.get(real);
  if (copy) takeOff(real, copy);
}
