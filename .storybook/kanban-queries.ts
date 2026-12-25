// What the plays of the Kanban stories read and press: queries of the DOM, keys and the sentences
// the board says. Shared by the story files of Kanban.

import { expect, waitFor } from 'storybook/test';
import type { RealUserEvent } from './real-input';
import { afterLayout } from './viewport';

export const WAIT = { timeout: 3000 };

export const all = (root: Element, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

export const css = (element: Element) => getComputedStyle(element);

export const box = (element: Element) => element.getBoundingClientRect();

export const size = (element: Element) => [box(element).width, box(element).height];

/** A length within half a pixel of what it should be: the engines round a box differently. */
export async function near(actual: number, expected: number, what: string) {
  await expect(
    Math.abs(actual - expected),
    `${what} is ${actual}px, not ${expected}px`,
  ).toBeLessThanOrEqual(0.5);
}

export const rootOf = (canvas: Element) => canvas.querySelector<HTMLElement>('.flg-kanban')!;

/** The open column with this name. */
export function column(root: Element, name: string): HTMLElement {
  const found = all(root, 'section.flg-kanban-column').find(
    (section) => section.querySelector('.flg-kanban-column-title')?.textContent === name,
  );
  if (!found) throw new Error(`There is no open column "${name}".`);
  return found;
}

export const bodyOf = (section: Element) =>
  section.querySelector<HTMLElement>('.flg-kanban-column-body')!;

/** The card with this title. */
export function card(root: Element, title: string): HTMLElement {
  const found = all(root, '.flg-kanban-card').find(
    (item) => item.querySelector('.flg-kanban-card-title')?.textContent === title,
  );
  if (!found) throw new Error(`There is no card "${title}".`);
  return found;
}

/** The handle of a card. */
export const handleOf = (item: Element) =>
  item.querySelector<HTMLElement>(':scope > button.flg-kanban-handle')!;

/** The link of a card, which is its focus point; null on a plain card. */
export const linkOf = (item: Element) =>
  item.querySelector<HTMLElement>(':scope > .flg-kanban-card-head > a.flg-kanban-card-title');

/** The vertical middle of a box, as the board measures it for ←/→. */
export const middle = (element: Element) => box(element).top + box(element).height / 2;

/** The horizontal middle of a box. */
export const middleX = (element: Element) => box(element).left + box(element).width / 2;

/** That the box of `inner`, grown by `by` on each side, is inside the box of `outer` (±0.5px). */
export async function staysInside(inner: Element, outer: Element, by: number, what: string) {
  const a = box(inner);
  const b = box(outer);
  const out = Math.max(
    b.left - (a.left - by),
    a.right + by - b.right,
    b.top - (a.top - by),
    a.bottom + by - b.bottom,
  );
  await expect(out, `${what} runs ${out}px out`).toBeLessThanOrEqual(0.5);
}

export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A task, then two frames: a sentence that a key asked for has been said, and drawn, by then. */
export async function settle() {
  await delay(0);
  await afterLayout();
}

/** The move keys away from Apple systems: Control and Shift with an arrow, held for `times`. */
export const moveKeys = (arrow: string, times = 1) =>
  times === 1
    ? `{Control>}{Shift>}{${arrow}}{/Shift}{/Control}`
    : `{Control>}{Shift>}{${arrow}>${times}}{/${arrow}}{/Shift}{/Control}`;

/**
 * Real keys, and whether the board cancelled the last key that went down: the window hears a key
 * after the board. `stop` takes the listener off.
 */
export function keysOf(real: RealUserEvent) {
  let cancelled: boolean | null = null;
  const note = (event: KeyboardEvent) => {
    cancelled = event.defaultPrevented;
  };
  window.addEventListener('keydown', note);
  return {
    press: async (keys: string) => {
      cancelled = null;
      await real.keyboard(keys);
      return cancelled;
    },
    stop: () => window.removeEventListener('keydown', note),
  };
}

/**
 * The live region of a board, read by its text: `says` waits until it says `sentence`, and checks
 * that this is the one thing it said since the last check; `saysLast` waits for `sentence` and
 * passes over what was said before it (the sentences of a held key, which a later one may cut);
 * `silent` checks that it said nothing new. A sentence said again is new: the region is emptied
 * first.
 */
export function voiceOf(root: Element) {
  const region = root.querySelector<HTMLElement>(':scope > [aria-live="polite"]')!;
  const said: string[] = [];
  let heard = 0;
  const observer = new MutationObserver(() => {
    const text = region.textContent ?? '';
    if (text !== '') said.push(text);
  });
  observer.observe(region, { childList: true, characterData: true, subtree: true });
  return {
    says: async (sentence: string) => {
      await waitFor(() => expect(region.textContent).toBe(sentence), WAIT);
      await expect(said.slice(heard)).toEqual([sentence]);
      heard = said.length;
    },
    saysLast: async (sentence: string) => {
      await waitFor(() => expect(region.textContent).toBe(sentence), WAIT);
      await expect(said.at(-1)).toBe(sentence);
      heard = said.length;
    },
    silent: async () => {
      await settle();
      await expect(said.slice(heard), 'nothing new is said').toEqual([]);
    },
    stop: () => observer.disconnect(),
  };
}

/** The cards that have the mark of a card that has just moved. */
export const marked = (root: Element) => all(root, 'li[data-moved]');

/**
 * Listens to the marks of a board from now on, for as long as the board is there, and gives a
 * function that reads the cards that had the mark when it was last drawn, gone since or not: a mark
 * goes after a second (`MOVED_MS`), and a busy runner can lose that second between a key and the
 * check of it.
 */
export function marksOf(root: Element): () => HTMLElement[] {
  let last = marked(root);
  const observer = new MutationObserver(() => {
    const now = marked(root);
    if (now.length > 0) last = now;
  });
  // A card that goes to another column is a new element, drawn with its mark.
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-moved'],
  });
  return () => last;
}

/** Where the card with this title stands: the name of its column, and its index there. */
export function whereIs(root: Element, title: string) {
  const item = card(root, title);
  const section = item.closest('section.flg-kanban-column')!;
  return {
    column: section.querySelector('.flg-kanban-column-title')?.textContent,
    index: all(section, 'li.flg-kanban-card').indexOf(item),
  };
}

/**
 * That the focus followed the card with this title to `index` of the column `name`, and that the
 * card alone got the mark of a card just moved (spec §3.7): `marks` listens since before the move.
 */
export async function followed(
  root: Element,
  title: string,
  name: string,
  index: number,
  marks: () => HTMLElement[],
) {
  await waitFor(() => {
    expect(whereIs(root, title)).toEqual({ column: name, index });
    expect(linkOf(card(root, title))).toHaveFocus();
    expect(marks()).toHaveLength(1);
    expect(marks()[0]).toBe(card(root, title));
  }, WAIT);
}

/** That the card with this title is still at `index` of `name`, with the focus and no mark. */
export async function stays(root: Element, title: string, name: string, index: number) {
  await settle();
  await expect(whereIs(root, title)).toEqual({ column: name, index });
  await expect(linkOf(card(root, title))).toHaveFocus();
  await expect(marked(root)).toEqual([]);
}
