// What the stories of motion share. None of them compares times: the motion is made ten seconds
// long, stopped, and read where it is stopped.
import { expect, waitFor } from 'storybook/test';

/** The levels of motion: what `data-flg-motion` can say. */
export const LEVELS = ['soft', 'lively'] as const;

/** The last moment of a slide: held at 10 s it is over, and no longer among the animations. */
export const END = 9999.9;
/** The spring of `lively` is furthest past its place here. */
export const PEAK = 3125;

/** Waits for a state, however slow the runner: on CI, one frame of WebKit can take seconds. */
export const eventually = <T>(check: () => T) => waitFor(check, { timeout: 8000 });

/** One element is drawn where another is, or where it was itself; `limit` in pixels. */
export const expectSamePlace = async (at: DOMRect, before: DOMRect, what: string, limit = 0.1) => {
  for (const part of ['left', 'top', 'width', 'height'] as const) {
    await expect(
      Math.abs(at[part] - before[part]),
      `${what}: ${part} is ${at[part]}, was ${before[part]}`,
    ).toBeLessThanOrEqual(limit);
  }
};

/** What slides in an element, without the colours of the text, which are transitions. */
export const slidesIn = (element: Element) =>
  element.getAnimations({ subtree: true }).filter((one) => !(one instanceof CSSTransition));

const stopped = new Set<Animation>();

/** Stops animations at `time` ms. */
export const stopAt = (animations: Iterable<Animation>, time: number) => {
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
    stopped.add(animation);
  }
};

/**
 * Ends all that was stopped. One that is stopped past its end is no longer among the animations of
 * its element, but it has not ended: what waits for it, as a page that is held for a list, would do
 * so for the rest of the file.
 */
export const endStopped = () => {
  for (const animation of stopped) if (animation.playState === 'paused') animation.finish();
  stopped.clear();
};

/** Waits for what slides in an element, and stops it at `time` ms. */
export const holdSlides = async (element: Element, time: number) => {
  const animations = await eventually(() => {
    const found = slidesIn(element);
    expect(found, 'something slides').not.toHaveLength(0);
    return found;
  });
  stopAt(animations, time);
};
