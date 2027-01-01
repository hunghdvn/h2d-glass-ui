// What the stories share in which the rows of a component slide (spec phase 10 §3.6): one file of them
// for each component, `src/docs/MotionLists.stories.tsx` for List. Each list changes with the press of
// a button, its slides are stopped, and the rows are measured where they are drawn then.

import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { expect, within } from 'storybook/test';
import { Button } from '../src/components/button/Button';
import { END, endStopped, eventually, expectSamePlace, PEAK, slidesIn } from './motion';

/**
 * Long enough that no slide is over before a story has read it, and a second between two rows that
 * come. It goes on the element that has the level of motion, which sets these too.
 */
export const slowly = {
  '--flg-duration-normal': '10s',
  '--flg-duration-exit': '10s',
  '--flg-stagger': '1s',
} as CSSProperties;
/** A row that is gone fades for 1.3 times as long as anything else leaves. */
export const FADED = 13_000;
/** From where all begins to where the rows stay: `PEAK` is where a spring is past its end. */
export const MOMENTS = [0, 300, 1000, 1500, 2000, PEAK, 4500, 7000, END];

export const column: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 16,
};

/** The names of the rows, in their order. */
export type Rows = readonly string[];

interface ChangingProps<Step> {
  /** What it is found by. */
  name?: string;
  /** Each press of the button brings the next of these, and the first one again after the last. */
  steps: readonly Step[];
  style?: CSSProperties;
  children: (step: Step) => ReactNode;
}

/** Lists whose rows change with the press of a button, slowly. */
export function Changing<Step = Rows>({
  name = 'frame',
  steps,
  style,
  children,
}: ChangingProps<Step>) {
  const [step, setStep] = useState(0);
  return (
    <div data-testid={name} data-step={step} style={{ ...column, ...slowly, ...style }}>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setStep((at) => (at + 1) % steps.length)}
      >
        Change
      </Button>
      {children(steps[step]!)}
    </div>
  );
}

export const change = (frame: HTMLElement) =>
  within(frame).getByRole('button', { name: 'Change' }).click();

/** The list itself: the copy that a row leaves in is hidden from a query by role. */
export const listIn = (frame: HTMLElement, name?: string) =>
  within(frame).getByRole('list', name ? { name } : {});
/** The rows that are gone, which fade in a copy of the list beside it. */
export const leavingOf = (list: Element) => [
  ...list.parentElement!.querySelectorAll<HTMLElement>(
    ':scope > [data-flg-leaving] [data-flg-shell] > :not([data-flg-shell])',
  ),
];
export const nameOf = (row: Element) => row.textContent;

/** Where rows are drawn, and the words in them. */
export const placesOf = (rows: readonly HTMLElement[]) =>
  new Map(
    rows.map((row) => [
      row,
      {
        row: row.getBoundingClientRect(),
        title: row.querySelector('.flg-list-item-title')!.getBoundingClientRect(),
      },
    ]),
  );

/** One term of the length that a row is cut by: `45%`, or `- 1.2e-5px` in a `calc()`. */
const TERM = /([+-]?) ?(-?[\d.]+(?:e[+-]?\d+)?)(px|%)/g;

/**
 * The bottom edge of what is seen of a row, which its `clip-path` cuts from below: in the middle of
 * its way that is a part of its height and some pixels. The edge can be under the row itself, where
 * the shadow of a card is seen.
 */
export const openTo = (row: HTMLElement) => {
  const { bottom, height } = row.getBoundingClientRect();
  const { clipPath } = getComputedStyle(row);
  if (clipPath === 'none') return bottom;
  // The first two lengths leave room for a shadow over it and at its sides; one is for all four.
  const cut = /^inset\(-24px(?: -24px (.+))?\)$/.exec(clipPath);
  if (!cut) throw new Error(`${nameOf(row)} is cut by ${clipPath}`);
  let edge = bottom;
  for (const [, sign, number, unit] of (cut[1] ?? '-24px').matchAll(TERM)) {
    const length = Number(number) * (unit === '%' ? height / 100 : 1);
    edge -= sign === '-' ? -length : length;
  }
  return edge;
};
/** How far one row is drawn over another. */
export const overlap = (one: HTMLElement, other: HTMLElement) => {
  const [a, b] = [one, other].map((row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return { top, bottom: Math.min(bottom, openTo(row)) };
  }) as [{ top: number; bottom: number }, { top: number; bottom: number }];
  return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
};

/** No two of these rows cover each other by more than 1px. */
export const expectNoneCovered = async (rows: readonly HTMLElement[], what: string) => {
  for (const [index, one] of rows.entries()) {
    for (const other of rows.slice(index + 1)) {
      await expect(
        overlap(one, other),
        `${what}: ${nameOf(one)} and ${nameOf(other)}`,
      ).toBeLessThanOrEqual(1);
    }
  }
};

/** Of each row of a list that was there before, whether it is where it was. */
export const expectNotMovedYet = async (
  rows: readonly HTMLElement[],
  before: ReturnType<typeof placesOf>,
  what: string,
) => {
  for (const [row, now] of placesOf(rows)) {
    const was = before.get(row);
    if (!was) continue;
    await expectSamePlace(now.row, was.row, `${what}: ${nameOf(row)}`, 0.5);
    await expectSamePlace(now.title, was.title, `${what}: the words of ${nameOf(row)}`, 0.5);
  }
};

/** Brings all that slides to its end: nothing is left then of how the rows came there. */
export const finish = async (frame: HTMLElement) => {
  for (const animation of slidesIn(frame)) animation.finish();
  endStopped();
  await eventually(() => {
    expect(frame.querySelector('[data-flg-leaving], [data-flg-sliding]')).toBeNull();
    expect(slidesIn(frame)).toHaveLength(0);
  });
};
