// What the stories of motion share. None of them compares times: the motion is made ten seconds
// long, stopped, and read where it is stopped.
import { expect, waitFor } from 'storybook/test';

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
