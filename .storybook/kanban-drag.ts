// What the drag stories of Kanban share: a drag that a play holds, its frames and the viewport.

import { expect, waitFor } from 'storybook/test';
import { WAIT, all, box, middle, middleX } from './kanban-queries';
import type { RealUserEvent } from './real-input';
import { afterLayout, withViewport } from './viewport';

/** The zone along an edge where a drag scrolls by itself (auto-scroll.ts), in px. */
export const ZONE = 40;

/** The tilt of the floating card (KD1 `.mk-d1 .mk-fly`), in degrees. */
export const TILT = 2.5;

export type Edges = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** The pointer stops `ZONE` px or more inside `outer`, on every side. */
export async function clearOf(point: { x: number; y: number }, outer: Edges, what: string) {
  const room = Math.min(
    point.x - outer.left,
    outer.right - point.x,
    point.y - outer.top,
    outer.bottom - point.y,
  );
  await expect(room, `the pointer stops ${room}px inside ${what}`).toBeGreaterThanOrEqual(ZONE);
}

/** The pointer of a drag that a play holds. */
export const HELD = 7;

/** A `beforeEach`: a drag that the play left held is cancelled when the story goes. */
export const letGo = () => () => {
  document.dispatchEvent(
    new PointerEvent('pointercancel', { bubbles: true, pointerId: HELD, isPrimary: true }),
  );
};

export interface Point {
  x: number;
  y: number;
}

/** The middle of the box of `element`, in client coordinates. */
export const centreOf = (element: Element): Point => ({ x: middleX(element), y: middle(element) });

/** A drag held by the pointer `HELD`. */
export interface HeldDrag {
  /** Whether the board cancelled the press. */
  pressCancelled: boolean;
  /**
   * Moves the pointer to `point`, and waits for two frames: the board draws a move in the next one.
   * Resolves to whether the move went uncancelled.
   */
  to: (point: Point) => Promise<boolean>;
  /** Lets go of the button where the pointer is: a drop. */
  up: () => void;
  /** The browser takes the pointer back (`pointercancel`). */
  cancel: () => void;
}

/**
 * Presses `element` at `at` with the pointer `HELD`: a mouse, which sends its `mousedown` after the
 * `pointerdown` as a browser does, or a finger, which sends none.
 */
export function pressHeld(
  element: Element,
  type: 'mouse' | 'touch' = 'mouse',
  at: Point = centreOf(element),
): HeldDrag {
  let point = at;
  const send = (target: EventTarget, name: string) =>
    target.dispatchEvent(
      new PointerEvent(name, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: HELD,
        isPrimary: true,
        pointerType: type,
        button: 0,
        buttons: name === 'pointerup' || name === 'pointercancel' ? 0 : 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  const pressCancelled = !send(element, 'pointerdown');
  if (type === 'mouse') {
    element.dispatchEvent(
      new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        buttons: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  }
  return {
    pressCancelled,
    to: async (next) => {
      point = next;
      const kept = send(document, 'pointermove');
      await afterLayout();
      return kept;
    },
    up: () => void send(document, 'pointerup'),
    cancel: () => void send(document, 'pointercancel'),
  };
}

/** Waits until the board shows that a card is dragged, and for the frame that draws it. */
export async function lifted(root: HTMLElement) {
  await waitFor(() => expect(root).toHaveAttribute('data-dragging'), WAIT);
  await afterLayout();
}

/** The popover of a board, which holds the floating card of a drag. */
export const popoverOf = (root: Element) =>
  root.querySelector<HTMLElement>(':scope > .flg-kanban-drag')!;

/** The floating card of a drag: the copy of the card in the popover of its board. */
export const floatingOf = (root: Element) =>
  popoverOf(root).querySelector<HTMLElement>(':scope > [data-floating]');

/** The animations of `element`, out of all that the page runs. */
export const animationsOf = (element: Element | null) =>
  document
    .getAnimations()
    .filter((animation) => (animation.effect as KeyframeEffect | null)?.target === element);

/**
 * Waits for the end of a drag: the floating card has landed (no animation of it runs) and gone. It
 * lands in the first frame drawn once its flight is over. That frame can take seconds where a browser
 * draws many cards in software, so the limit is there to catch a card that never lands, and says
 * nothing of how fast one does.
 */
export async function landed(root: HTMLElement) {
  const copy = floatingOf(root);
  await waitFor(
    () => {
      expect(root).not.toHaveAttribute('data-dragging');
      expect(animationsOf(copy)).toEqual([]);
      expect(floatingOf(root)).toBeNull();
      expect(popoverOf(root).matches(':popover-open')).toBe(false);
    },
    { timeout: 10_000 },
  );
}

/** The alpha of a computed colour, in whichever syntax the engine writes it. */
export function alphaOf(color: string): number {
  if (color === 'transparent') return 0;
  const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (slash) return Number(slash[1]) / (slash[2] === '%' ? 100 : 1);
  const rgba = /^rgba\(([^)]*)\)$/.exec(color);
  return rgba ? Number(rgba[1]!.split(',')[3]) : 1;
}

/** `point` from the top left corner of the padding box of `element`, as Playwright places it. */
export const relativeTo = (element: Element, point: Point) => ({
  x: point.x - box(element).left - element.clientLeft,
  y: point.y - box(element).top - element.clientTop,
});

/** A real drag of `item`, pressed at its middle and let go at `point`, over `target`. */
export async function dropAt(real: RealUserEvent, item: Element, target: Element, point: Point) {
  await real.dragAndDrop(item, target, { targetPosition: relativeTo(target, point) });
}

/**
 * A real press of `element` at its middle that slides `dx` px sideways before it is let go: less
 * than the threshold of a drag (4px), it stays a click. The pointer rests on the element first,
 * until its box holds still (a card lifts 1px under the pointer, over 120ms), so the release is
 * `dx` from the press and no further. Nothing scrolls between the press and the release (`scroll:
 * 'none'`): Playwright, finding the element still moving before the release, tries again with it
 * scrolled to the end and then to the middle of its scroller, which in a column that overflows
 * takes it from under the held button, and the release that follows it is a drag.
 */
export async function pressBy(real: RealUserEvent, element: Element, dx: number) {
  // A new object for each call: Vitest scales the position it is given in place.
  const half = () => ({ x: box(element).width / 2, y: box(element).height / 2 });
  await real.hover(element, { position: half() });
  const seen: string[] = [];
  await frameUntil(() => {
    seen.push(`${box(element).left} ${box(element).top}`);
    const [a, b, c] = seen.slice(-3);
    return c !== undefined && a === b && b === c;
  }, 'the pressed element holds still under the pointer');
  const at = half();
  await real.dragAndDrop(element, element, {
    sourcePosition: at,
    targetPosition: { x: at.x + dx, y: at.y },
    scroll: 'none',
  });
}

/**
 * Where the pointer puts the slot at `index` of the open column `section` (spec §3.4, step 4): half
 * way between the middles of the cards on either side of the place, across the middle of the
 * column. The list is the one without `dragged`, where a card after it stands higher by its height
 * and the gap of 8px. Measured at rest, before the press: a drag shifts the cards.
 */
export function slotPoint(section: HTMLElement, index: number, dragged?: HTMLElement): Point {
  const items = all(section, 'ol.flg-kanban-cards > li.flg-kanban-card');
  const from = dragged ? items.indexOf(dragged) : -1;
  const lift = from < 0 ? 0 : box(dragged!).height + 8;
  const middles = items
    .filter((item) => item !== dragged)
    .map((item) => middle(item) - (from >= 0 && items.indexOf(item) > from ? lift : 0));
  const list = box(section.querySelector('ol.flg-kanban-cards')!);
  const above = index === 0 ? list.top : middles[index - 1]!;
  const below = index === middles.length ? above + 48 : middles[index]!;
  return { x: middleX(section), y: (above + below) / 2 };
}

/**
 * Counts the drags that start on the page, as they start: each marks `<html>` with the cursor of a
 * drag, at once, before its board renders.
 */
export function dragsSeen() {
  const records: MutationRecord[] = [];
  const observer = new MutationObserver((list) => records.push(...list));
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-flg-kanban-cursor'],
    attributeOldValue: true,
  });
  return {
    count: () => {
      records.push(...observer.takeRecords());
      return records.filter((record) => record.oldValue === null).length;
    },
    stop: () => observer.disconnect(),
  };
}

/**
 * The click guard of a play that presses links (a play does not navigate): each `click` that comes
 * up to the window is noted and cancelled. The click of a drag, which the board stops, never does.
 */
export function clicksOf() {
  const heard: EventTarget[] = [];
  const note = (event: MouseEvent) => {
    if (event.target) heard.push(event.target);
    event.preventDefault();
  };
  window.addEventListener('click', note);
  return { heard, stop: () => window.removeEventListener('click', note) };
}

/** Runs `run` in a window of `width` × `height` where the story tests can set it, else as it is. */
export async function atSize(width: number, height: number, run: () => Promise<void>) {
  const ran = await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await run();
    return true;
  });
  if (ran !== true) await run();
}

/**
 * Waits frame by frame until `done` holds, for `ms` at most: a scroller moves in each frame, so the
 * play catches it where it is, however late a timer would come on a slow runner.
 */
export async function frameUntil(done: () => boolean, what: string, ms = 5000) {
  const end = performance.now() + ms;
  while (!done()) {
    if (performance.now() > end) throw new Error(`Not within ${ms} ms: ${what}.`);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}

/** A duration of the theme, `ms` or `s`, in milliseconds. */
export const msOf = (value: string) =>
  Number.parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000);
