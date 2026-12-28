// Ending an emulation of a media feature in a play function (Chromium, through the protocol).
import { expect, waitFor } from 'storybook/test';
import type { cdp } from 'vitest/browser';

/**
 * Takes back what a play function emulated with `Emulation.setEmulatedMedia`, with motion on again.
 * `features: []` is not enough: it also drops the `no-preference` that Playwright emulates for
 * `prefers-reduced-motion`, which leaves the preference of the operating system. Where that is
 * `reduce` (Windows with animations off, as over Remote Desktop), every later story in the same page
 * would run without motion. The runs start Chromium with motion on for that reason too
 * (vitest.config.ts), which covers the time of the emulation itself. It returns once the page reads
 * the preference as off again.
 */
export async function restoreEmulatedMedia(session: Pick<ReturnType<typeof cdp>, 'send'>) {
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
  });
  await waitFor(() => expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(false));
}
