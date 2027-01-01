import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { expect } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { END, eventually, LEVELS, PEAK, slidesIn, stopAt } from '../../.storybook/motion';
import { change, Changing, finish } from '../../.storybook/motion-lists';
import { Card, CardContent } from '../components/card/Card';
import { Skeleton } from '../components/skeleton/Skeleton';

// How an app's own content comes in: the class `flg-motion-enter` (spec phase 10 §3.7). Here it
// takes the place of a Skeleton.
// `no-visual`: at rest, nothing is left of it.
const meta = {
  title: 'Foundation/Motion enter',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const index = (at: number) => ({ '--flg-motion-index': at }) as CSSProperties;

const Blocks = ({ className }: { className?: string }) => (
  <>
    <Card className={className}>
      <CardContent>Order 1042</CardContent>
    </Card>
    <div className={className}>Paid on 12 November</div>
    <div className={className} style={index(2)}>
      Three items
    </div>
    <div className={className} style={index(50)}>
      Sent from Da Nang
    </div>
  </>
);

/** Each of these scrolls when a block is further down than it stays. */
const box: CSSProperties = { display: 'grid', gap: 8, padding: 16, overflow: 'auto' };
/**
 * A box for each level, and one in which an app has turned motion off by the duration alone. There
 * is a Skeleton in them until the button is pressed.
 */
const Page = ({ duration }: { duration?: string }) => (
  <Changing steps={[false, true]}>
    {(isLoaded) => (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 200px)', gap: 16 }}>
        {[...LEVELS, '0ms'].map((name) => (
          <div
            key={name}
            data-testid={name}
            data-flg-motion={name === '0ms' ? 'soft' : name}
            style={
              { ...box, '--flg-duration-normal': name === '0ms' ? name : duration } as CSSProperties
            }
          >
            {isLoaded ? <Blocks className="flg-motion-enter" /> : <Skeleton />}
          </div>
        ))}
        <div data-testid="without the class" style={box}>
          <Blocks />
        </div>
      </div>
    )}
  </Changing>
);

const blocksOf = (element: Element) => [...element.children] as HTMLElement[];
/** How long each block waits: all that moves in it, for as long. */
const delaysOf = (element: Element) =>
  blocksOf(element).map((block) => {
    const delays = block.getAnimations().map((one) => one.effect!.getTiming().delay!);
    return [...new Set(delays.map(Math.round))];
  });
/** Stops each block this long after its own start, in milliseconds. */
const stopEachAt = (element: Element, time: number) => {
  const delays = delaysOf(element);
  for (const [at, block] of blocksOf(element).entries()) {
    stopAt(block.getAnimations(), delays[at]![0]! + time);
  }
};
/** How each block is drawn. */
const lookOf = (element: Element) =>
  blocksOf(element).map((block) => {
    const { opacity, translate } = getComputedStyle(block);
    return [opacity, translate];
  });
const four = <T,>(one: T) => [one, one, one, one];
const AT_REST = four(['1', 'none']);
const DELAYS = { soft: [[0], [0], [52], [208]], lively: [[0], [0], [130], [520]] };
/** What the box can be scrolled to, and where the blocks are in it. */
const layoutOf = (element: Element) => {
  const { top } = element.getBoundingClientRect();
  return [
    element.scrollHeight,
    element.clientHeight,
    ...blocksOf(element).map((block) => block.getBoundingClientRect().top - top),
  ];
};

/**
 * Each block fades in on its way up to its place. One with an index comes that much later, and is
 * not seen before; all from index 8 on come together, so that the end of a long list is not kept
 * back. In the end they are where they are without the class, and what scrolls is as long as it is
 * then. At 0ms they are there at once, all of them.
 */
export const ContentEnters: Story = {
  tags: ['no-visual'],
  // So long that none is over before it is read. How one follows another stays as it is.
  render: () => <Page duration="10s" />,
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    flushSync(() => change(frame));
    const atOnce = canvas.getByTestId('0ms');
    await expect(lookOf(atOnce)).toEqual(AT_REST);
    await expect(delaysOf(atOnce)).toEqual(four([]));

    for (const [level, shift] of [
      ['soft', '14px'],
      ['lively', '30px'],
    ] as const) {
      const blocks = canvas.getByTestId(level);
      await expect(delaysOf(blocks), level).toEqual(DELAYS[level]);
      const animations = slidesIn(blocks);
      stopAt(animations, 0);
      await expect(lookOf(blocks), level).toEqual(four(['0', `0px ${shift}`]));
      // The rise is on the spring of all that comes in, which `lively` takes past its place.
      stopEachAt(blocks, PEAK);
      for (const [, translate] of lookOf(blocks)) {
        const y = Number.parseFloat(translate!.split(' ')[1]!);
        await expect(y, level).toBeLessThan(level === 'lively' ? -5 : 4);
      }
      // The fade is not: in Firefox, a block that is more than opaque can turn white. No style
      // tells, but a fade on the spring would stand still at 1, and go back from it.
      let seen = four(0);
      for (const time of [500, 1500, 2500, 4000, 5500, 7000, 8500, 9500]) {
        stopEachAt(blocks, time);
        const now = lookOf(blocks).map(([opacity]) => Number(opacity));
        const what = `${level}, at ${time}: ${now}, was ${seen}`;
        for (const [at, one] of now.entries()) await expect(one, what).toBeGreaterThan(seen[at]!);
        seen = now;
      }
      stopAt(animations, END);
    }
    await finish(frame);
    for (const level of LEVELS) {
      const blocks = canvas.getByTestId(level);
      await expect(lookOf(blocks), level).toEqual(AT_REST);
      await expect(layoutOf(blocks), level).toEqual(
        layoutOf(canvas.getByTestId('without the class')),
      );
    }
  },
};

/**
 * With `prefers-reduced-motion: reduce` every block is there at once, at either level, and none
 * waits for its turn. With `data-flg-motion-always` on `<html>` they come in again.
 */
export const ReducedMotionKeepsNothingBack: Story = {
  tags: ['no-visual'],
  render: () => <Page />,
  play: async ({ canvas }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') {
      console.info(
        'ReducedMotionKeepsNothingBack: reduced motion can only be emulated in Chromium.',
      );
      return;
    }
    const frame = canvas.getByTestId('frame');
    const page = document.documentElement;
    // The toolbar, or another story, may have put the attribute there.
    const found = page.getAttribute('data-flg-motion-always');
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      page.removeAttribute('data-flg-motion-always');
      await eventually(() =>
        expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
      );
      flushSync(() => change(frame));
      for (const level of LEVELS) {
        const blocks = canvas.getByTestId(level);
        await expect(lookOf(blocks), level).toEqual(AT_REST);
        await expect(delaysOf(blocks), level).toEqual(four([]));
      }

      flushSync(() => change(frame));
      page.setAttribute('data-flg-motion-always', '');
      flushSync(() => change(frame));
      for (const level of LEVELS) {
        await expect(delaysOf(canvas.getByTestId(level)), level).toEqual(DELAYS[level]);
      }
      await finish(frame);
    } finally {
      if (found === null) page.removeAttribute('data-flg-motion-always');
      else page.setAttribute('data-flg-motion-always', found);
      await restoreEmulatedMedia(session);
    }
  },
};
