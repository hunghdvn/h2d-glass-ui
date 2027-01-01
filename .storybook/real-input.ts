// Trusted keyboard and pointer input for play functions. A native <dialog> closes on Esc, and a
// popover closes on an outside press, only for input the browser trusts. Testing Library's userEvent
// dispatches synthetic events, which it ignores. Under `pnpm test:stories` the stories run in Vitest
// browser mode, whose userEvent drives Playwright, so its input is real. In the Storybook UI there is
// no such input, and this returns null: play functions skip the steps that need it.
import type { userEvent as vitestUserEvent } from 'vitest/browser';

declare const __FLG_REAL_INPUT__: string | undefined;

export type RealUserEvent = typeof vitestUserEvent;

export async function realUserEvent(): Promise<RealUserEvent | null> {
  if (!(globalThis as { __vitest_browser__?: boolean }).__vitest_browser__) return null;
  const { userEvent } = await import('vitest/browser');
  return userEvent;
}

/**
 * Real input for the part of a play function named by `part`. Without it the part is skipped, and
 * the console says which; in a run that CI marks as needing real input (vitest.config.ts) the play
 * function fails instead, so that a broken bridge to Playwright cannot pass such a story silently.
 */
export async function realUserEventFor(part: string): Promise<RealUserEvent | null> {
  const real = await realUserEvent();
  if (real) return real;
  if (typeof __FLG_REAL_INPUT__ !== 'undefined' && __FLG_REAL_INPUT__ === 'required') {
    throw new Error(
      `${part} needs real input, and this run has none: CI runs the stories in Vitest browser mode, ` +
        'whose userEvent drives Playwright.',
    );
  }
  console.info(`Skipped without real input: ${part}.`);
  return null;
}

/**
 * A `beforeEach`: the real pointer goes to the corner of the page, where no story draws anything. It
 * stays where the story before left it, also from one file to the next, and what comes to lie under
 * it then looks as it does under a pointer: a card that can be pressed is 1px higher, an item of a
 * Timeline in `gutter` has a band. Where that is depends on the order of the files, so a story that
 * compares places or looks begins with this.
 */
export async function pointerAway(): Promise<void> {
  const real = await realUserEvent();
  await real?.hover(document.body, { force: true, position: { x: 0, y: 0 } });
}

/** A point in the story's own viewport, in CSS pixels, as `getBoundingClientRect` gives it. */
export interface FramePoint {
  x: number;
  y: number;
}

/** A finger on the screen: pressed, moved and lifted at points of the story's viewport. */
export interface RealFinger {
  down: (at: FramePoint) => Promise<void>;
  move: (to: FramePoint) => Promise<void>;
  up: () => Promise<void>;
}

/**
 * A real finger, in Chromium alone: touches sent through the DevTools protocol, which the browser
 * turns into pointer events of type `touch` with their implicit capture, as a phone does. Touch
 * emulation stays off: it belongs to the page, which the stories after this one share (see
 * `Tabs.stories.tsx`). Null in the other engines, where Playwright only taps, and without real
 * input, so the steps that need it are skipped there.
 */
export async function realFinger(): Promise<RealFinger | null> {
  if (!(await realUserEvent())) return null;
  const { cdp, server } = await import('vitest/browser');
  if (server.browser !== 'chromium') return null;
  const session = cdp();
  // The protocol places a touch on the page, which holds the story in a scaled frame.
  const onPage = (point: FramePoint) => {
    const frame = window.frameElement?.getBoundingClientRect();
    const scale = frame ? frame.width / window.innerWidth : 1;
    return { x: (frame?.left ?? 0) + point.x * scale, y: (frame?.top ?? 0) + point.y * scale };
  };
  const touch = async (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    touchPoints: Array<{ x: number; y: number }>,
  ) => {
    await session.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  return {
    down: (at) => touch('touchStart', [onPage(at)]),
    move: (to) => touch('touchMove', [onPage(to)]),
    up: () => touch('touchEnd', []),
  };
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Waits for the element's enter animation, and every other one inside it, so measurements see where
 * it really lands. A transition starts when the browser next resolves styles after the element shows,
 * which can come after this call: then there is nothing to wait for yet. Two frames on, styles have
 * been resolved and every transition has started, however slow the runner. Then it waits for the
 * running ones and looks again, since one may have started meanwhile (a submenu that opened) or been
 * cancelled. Endless ones, such as a spinner's, never finish and are left out.
 */
export async function settled(el: Element): Promise<void> {
  for (let round = 0; round < 10; round += 1) {
    await nextFrame();
    await nextFrame();
    const running = el
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
      );
    if (running.length === 0) return;
    // A cancelled animation rejects; the next round looks at what runs instead.
    await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
  }
}
