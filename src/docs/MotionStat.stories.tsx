import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { expect } from 'storybook/test';
import { END, eventually, expectSamePlace, holdSlides, LEVELS } from '../../.storybook/motion';
import { change, Changing, finish } from '../../.storybook/motion-lists';
import { pointerAway, realUserEventFor, settled } from '../../.storybook/real-input';
import { Button } from '../components/button/Button';
import { Stat } from '../components/stat/Stat';
import type { StatProps } from '../components/stat/Stat';

// How the number of a Stat counts to a new one (spec phase 10 §3.7). What makes it count, and what
// shows at once, is in `Stat.test.tsx`.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion stat',
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** What changes, and what is read then: at first, half the way, in the last frame, and at rest. */
interface Count {
  card: Omit<StatProps, 'value'>;
  values: readonly [from: number, to: number];
  reads: readonly [first: string, half: string, last: string, rest: string];
}

const COUNTS: readonly Count[] = [
  {
    card: {
      label: 'Percent',
      locale: 'vi-VN',
      format: { style: 'percent', maximumFractionDigits: 1 },
      delta: 0.1,
      comparison: 'since October',
    },
    values: [0.028, 0.5],
    reads: ['2,8%', '47,1%', '50,0%', '50%'],
  },
  {
    card: { label: 'As many digits', suffix: '/ 2,000 deals', href: '#motion-stat' },
    values: [1200, 1350],
    reads: ['1,200', '1,341', '1,350', '1,350'],
  },
  {
    card: { label: 'More digits', trend: [3, 1, 2], progress: { value: 60 } },
    values: [999, 1200],
    reads: ['999', '1,187', '1,200', '1,200'],
  },
  {
    card: { label: 'Money', format: { style: 'currency', currency: 'USD' }, size: 'sm' },
    values: [1200, 980.5],
    reads: ['$1,200.00', '$994.20', '$980.50', '$980.50'],
  },
  {
    card: { label: 'From below', surface: false },
    values: [-50, 0],
    reads: ['-50', '-3', '0', '0'],
  },
];

/** The cards before the change, or after it. */
const Cards = ({ at }: { at: number }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 210px)', gap: 16 }}>
    {COUNTS.map(({ card, values }, index) => (
      <Stat key={index} {...card} value={values[at]} />
    ))}
  </div>
);

const numbersIn = (element: Element) => [
  ...element.querySelectorAll<HTMLElement>('.flg-stat-value'),
];
/** The numbers as they are seen, and as a screen reader reads them. */
const readIn = (element: Element) =>
  numbersIn(element).map((number) => {
    const [seen, told] = ['[aria-hidden]', '.flg-visually-hidden'].map(
      (part) => (number.querySelector(part) ?? number.firstChild)?.textContent,
    );
    return { seen, told };
  });

/**
 * Each number goes to the new one in its own format, the same way in every browser, and a screen
 * reader has the new one from the start. Nothing else of a card moves, also when the number gets
 * another digit, and with as many digits it keeps its own width. At the end, the cards are those of
 * a page that begins with the new numbers.
 */
export const NumbersCount: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <Changing steps={[0, 1]} style={{ '--flg-duration-count': '10s' } as CSSProperties}>
        {(at) => <Cards at={at} />}
      </Changing>
      {[0, 1].map((at) => (
        <div key={at} data-testid={`at rest ${at}`}>
          <Cards at={at} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const cards = frame.lastElementChild!;
    const atRest = (at: number) =>
      eventually(() => expect(cards.outerHTML).toBe(canvas.getByTestId(`at rest ${at}`).innerHTML));
    /** All that is drawn of the cards but what is written anew. */
    const parts = [
      ...cards.querySelectorAll('.flg-stat, .flg-stat *:not(.flg-stat-value, .flg-stat-suffix)'),
    ];
    const numbers = numbersIn(cards);
    const sameDigits = [numbers[1]!, numbers[1]!.querySelector('.flg-stat-suffix')!];
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      await atRest(0);
      const before = new Map(
        [...parts, ...numbers, ...sameDigits].map((part) => [part, part.getBoundingClientRect()]),
      );
      change(frame);
      for (const [moment, time] of [0, 5000, END].entries()) {
        await holdSlides(frame, time);
        const what = `${level}, at ${time}`;
        await eventually(() =>
          expect(readIn(cards), what).toEqual(
            COUNTS.map(({ reads }) => ({ seen: reads[moment], told: reads[3] })),
          ),
        );
        for (const part of [...parts, ...sameDigits]) {
          const name = `${what}: ${part.outerHTML.slice(0, 60)}`;
          await expectSamePlace(part.getBoundingClientRect(), before.get(part)!, name);
        }
        for (const number of numbers) {
          const [now, was] = [number.getBoundingClientRect(), before.get(number)!];
          await expect([now.left, now.top, now.height]).toEqual([was.left, was.top, was.height]);
        }
      }
      await finish(frame);
      await atRest(1);
      change(frame);
      await holdSlides(frame, END);
      await finish(frame);
    }
  },
};

/** How a number can change with every frame: as React likes it, at once, and between two frames. */
const PACES = {
  'in the frame': (update: () => void) => update(),
  'at once': (update: () => void) => flushSync(update),
  'after the frame': (update: () => void) => void setTimeout(update),
};

/** A number that grows by 10 with every frame, for as long as it is told to. */
function LiveStat({ name, isLive }: { name: keyof typeof PACES; isLive: boolean }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!isLive) return undefined;
    let frame = requestAnimationFrame(function grow() {
      frame = requestAnimationFrame(grow);
      PACES[name](() => setValue((was) => was + 10));
    });
    return () => cancelAnimationFrame(frame);
  }, [isLive, name]);
  return <Stat label={name} value={value} data-testid={name} data-value={value} />;
}

/**
 * A number that changes before the count to the last one has got anywhere, as the total beside a
 * slider that is being moved: it is followed, and when it rests, so does the count.
 */
export const NumberFollowsOneThatNeverRests: Story = {
  tags: ['no-visual'],
  render: function Render() {
    const [isLive, setIsLive] = useState(false);
    return (
      <div style={{ display: 'grid', gap: 16, width: 200 }}>
        <Button onClick={() => setIsLive((was) => !was)}>{isLive ? 'Stop' : 'Start'}</Button>
        {(Object.keys(PACES) as (keyof typeof PACES)[]).map((name) => (
          <LiveStat key={name} name={name} isLive={isLive} />
        ))}
      </div>
    );
  },
  play: async ({ canvas }) => {
    const cards = Object.keys(PACES).map((name) => canvas.getByTestId(name));
    const seenIn = (card: HTMLElement) => Number(readIn(card)[0]!.seen!.replaceAll(',', ''));
    canvas.getByRole('button', { name: 'Start' }).click();
    // Not with `eventually`: its looks take long enough to help a number on that stands still.
    for (let frame = 0; frame < 80; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    const reads = cards.map((card) => ({
      value: Number(card.dataset.value),
      seen: seenIn(card),
      isCounting: card.querySelector('.flg-stat-value > [aria-hidden]') !== null,
    }));
    for (const [index, { value, seen, isCounting }] of reads.entries()) {
      const what = `${cards[index]!.dataset.testid}: ${seen} of ${value}`;
      await expect(isCounting, what).toBe(true);
      await expect(value, what).toBeGreaterThan(600);
      // No more than 30 frames behind: it gets on at each of them.
      await expect(seen, what).toBeGreaterThan(value - 300);
    }
    canvas.getByRole('button', { name: 'Stop' }).click();
    await eventually(() => {
      for (const card of cards) {
        const number = card.querySelector('.flg-stat-value')!;
        expect(number.innerHTML).toBe(Number(card.dataset.value).toLocaleString('en-US'));
      }
    });
  },
};

/** What a page draws with the new numbers, and takes 200ms for. */
function Month({ isNew }: { isNew: boolean }) {
  const end = performance.now() + (isNew ? 200 : 0);
  while (performance.now() < end);
  return isNew ? 'December' : 'November';
}

/**
 * The count begins with its first frame, however long the page takes to draw what came with the new
 * number. In WebKit an animation begins before that work: at the first frame, the long count would be
 * on its way already, and the short one over.
 */
export const CountBeginsAfterASlowChange: Story = {
  tags: ['no-visual'],
  render: function Render() {
    const [isNew, setIsNew] = useState(false);
    return (
      <div style={{ display: 'grid', gap: 16, width: 200 }}>
        <Button onClick={() => setIsNew((was) => !was)}>
          <Month isNew={isNew} />
        </Button>
        {['10s', '100ms'].map((time) => (
          <div key={time} style={{ '--flg-duration-count': time } as CSSProperties}>
            <Stat label={time} value={isNew ? 1000 : 0} data-testid={time} />
          </div>
        ))}
      </div>
    );
  },
  play: async ({ canvas }) => {
    // In WebKit an animation is mostly in time after a `click()` of the test, and while the page is
    // still being drawn. It takes a real press, on a page at rest.
    const real = await realUserEventFor('a count after a slow change');
    if (!real) return;
    const cards = ['10s', '100ms'].map((time) => canvas.getByTestId(time));
    const button = canvas.getByRole('button', { name: 'November' });
    await real.hover(button);
    await settled(button);
    const firstFrame = new Promise<ReturnType<typeof readIn>>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        // Asked for after the count has asked for the same frame: it has drawn what will be seen.
        requestAnimationFrame(() => resolve(cards.flatMap(readIn)));
      });
      observer.observe(cards[0]!, { childList: true, subtree: true });
    });
    await real.click(button);
    const first = { seen: '0', told: '1,000' };
    await expect(await firstFrame).toEqual([first, first]);
    await eventually(() => expect(readIn(cards[1]!)).toEqual([{ seen: '1,000', told: '1,000' }]));
    await finish(canvas.getByTestId('10s'));
  },
};
