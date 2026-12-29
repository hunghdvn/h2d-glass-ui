// How an overlay fades as it closes (spec phase 10 §3.3). The real one closes at once, as ever:
// React takes its content out in the same commit, and the browser hides a popover by itself. So its
// DOM is copied just before, and the copy fades in the top layer, from CSS alone, while focus,
// scroll and state are already where they belong.
import { msOf } from './motion';

interface Copy {
  root: HTMLElement;
  /** What `root` is a copy of: the panel that closes, or the frame around it. */
  source: HTMLElement;
  /** What `source` was in, from the document or the shadow root inwards. */
  around: ParentNode[];
  /** What was scrolled, by its element in the copy. */
  scrolled: { element: Element; left: number; top: number }[];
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
 * What is copied without anything in it. A closed menu or tooltip stays in the DOM, and may hold a
 * thousand options. An open one, and a modal `<dialog>` such as a confirmation, is in the top
 * layer, where its copy would not be: that of the dialog would be drawn inside this panel. The tag
 * stays, so that `:last-child` and its like still match the same elements. A `<dialog open>` that
 * is not modal is part of the panel, and is copied with it. The hidden `<select>` behind a Select
 * has an option for each of its items as well, and is never drawn.
 */
const SHELL = '[popover], .flg-toast-host, dialog:modal, .flg-select-native';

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
    if (content.elements.length > MOST || element.matches(UNFIT)) return null;
    // A custom element. SVG and MathML have names with a dash too, and theirs run no code.
    if (element.localName.includes('-') && element instanceof HTMLElement) return null;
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

/** Writes on the copy how far the opening of `real` has come, so that it leaves from there. */
function holdOpening(real: HTMLElement, copy: HTMLElement): void {
  const animations = real.getAnimations({ subtree: true });
  for (const { effect } of animations) {
    const { target, pseudoElement } = (effect ?? {}) as Partial<KeyframeEffect>;
    const twin = target && !pseudoElement && twinOf(target as HTMLElement, real, copy);
    if (!twin) continue;
    const { opacity, translate, scale, transform } = getComputedStyle(target);
    Object.assign(twin.style, { opacity, translate, scale, transform });
  }
  if (real.localName === 'dialog' && animations.length > 0) {
    const { opacity } = getComputedStyle(real, '::backdrop');
    copy.style.setProperty('--flg-leaving-backdrop', opacity);
  }
}

/**
 * Gives the copy the size of `real` from its style. The rectangle is smaller while a panel opens,
 * and `offsetWidth` is rounded, which can break the text in another place.
 */
function pin(copy: HTMLElement, real: HTMLElement): void {
  const { width, height } = getComputedStyle(real);
  Object.assign(copy.style, { width, height });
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
  if (msOf(getComputedStyle(real).getPropertyValue('--flg-duration-exit')) === 0) return false;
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
  holdOpening(real, copy);
  // The copy of a submenu that closed a moment ago, say. Not sooner: a twin is found by its place.
  for (const old of copy.querySelectorAll('[data-flg-leaving]')) old.remove();

  const source = frame ?? real;
  const root = frame ? inFrame(copy, real, frame) : copy;
  pin(root, source);
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const name of STRIPPED) element.removeAttribute(name);
    // In a form of the page, a required field of the copy that is empty would hold back the submit
    // until the fade ends. An empty `form` keeps it out.
    if (element.matches(CONTROL)) element.setAttribute('form', '');
    // The shapes inside an <svg> point to its gradients and clips by their ids.
    if (element.id && !element.parentElement?.closest('svg')) element.removeAttribute('id');
  }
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
  copies.set(real, { root, source, around, scrolled, shown: false, leaving: [], kept: null });
  return true;
}

/**
 * Puts the copy right after what it is a copy of, where the theme, the level of motion and the
 * tokens of the app still reach it; else at the end of the innermost element around it that is
 * still drawn.
 */
function insert({ root, source, around }: Copy): void {
  const gone = around.findIndex(
    (node) =>
      !node.isConnected || (node instanceof Element && getComputedStyle(node).display === 'none'),
  );
  if (gone === -1 && source.isConnected) source.after(root);
  else (gone === -1 ? around : around.slice(0, gone)).at(-1)?.append(root);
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
  try {
    insert(copy);
    root.showPopover();
  } catch {
    // Nothing around it is left on the page, or the browser is still hiding another popover.
    takeOff(real, copy);
    return;
  }
  // Only what is drawn scrolls. At once, also where the app asks the page to scroll smoothly.
  for (const { element, left, top } of scrolled) {
    element.scrollTo({ left, top, behavior: 'instant' });
  }
  const leaving = root
    .getAnimations({ subtree: true })
    .filter((one) => (one as Partial<CSSAnimation>).animationName?.startsWith('flg-leave-'));
  if (leaving.length === 0) {
    takeOff(real, copy);
    return;
  }
  if (kept !== null) for (const one of leaving) one.currentTime = kept;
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
