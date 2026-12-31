import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { expect, fn, within } from 'storybook/test';
import {
  END,
  eventually,
  expectSamePlace,
  holdSlides,
  LEVELS,
  PEAK,
  slidesIn,
} from '../../.storybook/motion';
import { realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout } from '../../.storybook/viewport';
import { Button } from '../components/button/Button';
import { Dialog, DialogContent, DialogTitle } from '../components/dialog/Dialog';
import { List, ListItem } from '../components/list/List';
import type { ListProps } from '../components/list/List';

// How the rows of a list make room for a new one, close the gap that one leaves, and change places
// (spec phase 10 §3.6). No story here compares times: a motion is made ten seconds long, stopped, and
// read where it is stopped.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion lists',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Long enough that no slide is over before a story has read it, and a second between two rows that
 * come. It goes on the element that has the level of motion, which sets these too.
 */
const slowly = {
  '--flg-duration-normal': '10s',
  '--flg-duration-exit': '10s',
  '--flg-stagger': '1s',
} as CSSProperties;
/** A row that is gone fades for 1.3 times as long as anything else leaves. */
const FADED = 13_000;
/** From where all begins to where the rows stay: `PEAK` is where a spring is past its end. */
const MOMENTS = [0, 300, 1000, 1500, 2000, PEAK, 4500, 7000, END];
const VARIANTS = ['inset', 'cards', 'plain'] as const;

const column: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 };

/** The names of the rows, in their order. */
type Rows = readonly string[];

interface ChangingProps {
  /** What it is found by. */
  name?: string;
  /** Each press of the button brings the next of these, and the first one again after the last. */
  steps: readonly Rows[];
  style?: CSSProperties;
  children: (rows: Rows) => ReactNode;
}

/** Lists whose rows change with the press of a button, slowly. */
function Changing({ name = 'frame', steps, style, children }: ChangingProps) {
  const [step, setStep] = useState(0);
  return (
    <div data-testid={name} style={{ ...column, ...slowly, ...style }}>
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

interface PeopleProps extends Omit<ListProps, 'onSelect'> {
  rows: Rows;
  /** Called with the name of a row that is pressed. */
  onPress?: (name: string) => void;
}

function People({ rows, onPress, ...props }: PeopleProps) {
  return (
    <List size="sm" {...props}>
      {rows.map((name) => (
        <ListItem key={name} title={name} onSelect={onPress && (() => onPress(name))} />
      ))}
    </List>
  );
}

const change = (frame: HTMLElement) =>
  within(frame).getByRole('button', { name: 'Change' }).click();
/** The list itself: the copy that a row leaves in is hidden from a query by role. */
const listIn = (frame: HTMLElement, name?: string) =>
  within(frame).getByRole('list', name ? { name } : {});
const rowsOf = (list: Element) => [...list.children] as HTMLElement[];
/** The rows that are gone, which fade in a copy of the list beside it. */
const leavingOf = (list: Element) => [
  ...list.parentElement!.querySelectorAll<HTMLElement>(':scope > [data-flg-leaving] > *'),
];
const nameOf = (row: Element) => row.textContent;

/** Where rows are drawn, and the words in them. */
const placesOf = (rows: readonly HTMLElement[]) =>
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
const openTo = (row: HTMLElement) => {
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
const overlap = (one: HTMLElement, other: HTMLElement) => {
  const [a, b] = [one, other].map((row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return { top, bottom: Math.min(bottom, openTo(row)) };
  }) as [{ top: number; bottom: number }, { top: number; bottom: number }];
  return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
};

/** Of each row of a list that was there before, whether it is where it was. */
const expectNotMovedYet = async (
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
const finish = async (frame: HTMLElement) => {
  for (const animation of slidesIn(frame)) animation.finish();
  await eventually(() => {
    expect(frame.querySelector('[data-flg-leaving], [data-flg-sliding]')).toBeNull();
    expect(slidesIn(frame)).toHaveLength(0);
  });
};

/** Each has room for five rows, so none of them moves another as it grows. */
const ThreeLooks = ({ rows }: { rows: Rows }) => (
  <div style={{ display: 'flex', gap: 32, height: 260 }}>
    {VARIANTS.map((variant) => (
      <div key={variant} style={{ width: 120 }}>
        <People aria-label={variant} variant={variant} rows={rows} />
      </div>
    ))}
  </div>
);

/**
 * A new row opens from its top, down to the row under it, which it pushes: the words of two rows are
 * never on top of each other. The rows that were there set off from where they were. When several
 * come at once, all of them open together, and they fade in one after another. One that is still
 * opening does so as well when another one comes right under it, or when it goes again.
 */
export const RowsMakeRoom: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={column}>
      <Changing
        name="come"
        steps={[
          ['Ada', 'Eve'],
          ['Ada', 'Ben', 'Cam', 'Eve', 'Fay'],
        ]}
      >
        {(rows) => <ThreeLooks rows={rows} />}
      </Changing>
      <Changing
        name="one by one"
        steps={[
          ['Dan', 'Eve'],
          ['Ada', 'Dan', 'Eve'],
          ['Fay', 'Ada', 'Ben', 'Dan', 'Eve'],
          ['Fay', 'Ben', 'Dan', 'Eve'],
        ]}
      >
        {(rows) => <ThreeLooks rows={rows} />}
      </Changing>
    </div>
  ),
  play: async ({ canvas }) => {
    /** Every two rows of a list, each with how it is told from the others. */
    const expectNoneCovered = async (list: HTMLElement, what: string) => {
      const rows = [...rowsOf(list), ...leavingOf(list)];
      for (const [index, one] of rows.entries()) {
        for (const other of rows.slice(index + 1)) {
          await expect(
            overlap(one, other),
            `${what}: ${nameOf(one)} and ${nameOf(other)}`,
          ).toBeLessThanOrEqual(1);
        }
      }
    };

    const frame = canvas.getByTestId('come');
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      const lists = VARIANTS.map((variant) => listIn(frame, variant));
      const before = placesOf(lists.flatMap(rowsOf));
      change(frame);
      await holdSlides(frame, 0);
      for (const list of lists) {
        const what = `${level} ${list.ariaLabel}`;
        const rows = rowsOf(list);
        await expect(rows.map(nameOf)).toEqual(['Ada', 'Ben', 'Cam', 'Eve', 'Fay']);
        await expectNotMovedYet(rows, before, `${what}, at first`);
        for (const row of rows.filter((one) => !before.has(one))) {
          await expect(openTo(row) - row.getBoundingClientRect().top).toBeLessThanOrEqual(0.01);
        }
      }

      for (const time of MOMENTS) {
        await holdSlides(frame, time);
        for (const list of lists) {
          const what = `${level} ${list.ariaLabel}, at ${time}`;
          await expectNoneCovered(list, what);
          const [, ben, cam, eve, fay] = rowsOf(list) as [
            HTMLElement,
            HTMLElement,
            HTMLElement,
            HTMLElement,
            HTMLElement,
          ];
          for (const [row, under] of [
            [ben, cam],
            [cam, eve],
          ] as const) {
            const gap = under.getBoundingClientRect().top - openTo(row);
            await expect(Math.abs(gap), `${what}: under ${nameOf(row)}`).toBeLessThanOrEqual(1);
          }
          if (time !== 1000) continue;
          // The first one can be read a second before the next one, which is as far open by then.
          const opacity = (row: HTMLElement) => Number(getComputedStyle(row).opacity);
          await expect(opacity(ben)).toBeGreaterThan(0.1);
          await expect([opacity(cam), opacity(fay)]).toEqual([0, 0]);
          await expect(openTo(cam) - cam.getBoundingClientRect().top).toBeGreaterThan(5);
        }
      }
      await finish(frame);
      change(frame);
      await holdSlides(frame, 0);
      await finish(frame);
    }

    // As rows that somebody adds one after the other, around one that still opens, and then takes
    // that one back.
    const again = canvas.getByTestId('one by one');
    for (const level of LEVELS) {
      again.setAttribute('data-flg-motion', level);
      const lists = VARIANTS.map((variant) => listIn(again, variant));
      for (const [step, next] of [800, 1700, FADED].entries()) {
        const drawn = placesOf(lists.flatMap(rowsOf));
        const opened = new Map([...drawn.keys()].map((row) => [row, openTo(row)]));
        // What still fades from the change before stays where that left it.
        const older = new Set(slidesIn(again));
        change(again);
        const newer = await eventually(() => {
          const found = slidesIn(again).filter((one) => !older.has(one));
          expect(found).not.toHaveLength(0);
          return found;
        });
        for (const time of [...MOMENTS, next]) {
          for (const animation of newer) {
            animation.pause();
            animation.currentTime = time;
          }
          for (const list of lists) {
            const what = `${level} ${list.ariaLabel}, change ${step + 1}, at ${time}`;
            await expectNoneCovered(list, what);
            if (time !== 0) continue;
            await expectNotMovedYet(rowsOf(list), drawn, what);
            for (const row of [...rowsOf(list), ...leavingOf(list)]) {
              const was = opened.get(row);
              if (was) await expect(Math.abs(openTo(row) - was), what).toBeLessThanOrEqual(0.5);
            }
          }
        }
      }
      await finish(again);
      change(again);
      await holdSlides(again, 0);
      await finish(again);
    }
  },
};

/**
 * A row that is gone stays where it was and fades to the side, while the next one closes over it:
 * the words of the two are never on top of each other. It is not in the list by then, but in an
 * empty copy of it, where the CSS of the list still draws it as it was. Then nothing of it is left.
 */
export const RowsCloseUp: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam', 'Dan', 'Eve'],
        ['Ada', 'Cam', 'Dan', 'Eve'],
        ['Ada', 'Eve'],
        ['Ada'],
      ]}
    >
      {(rows) => <ThreeLooks rows={rows} />}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const atRest = frame.innerHTML;
    for (const [level, shift] of [
      ['soft', '28px'],
      ['lively', '60px'],
    ] as const) {
      frame.setAttribute('data-flg-motion', level);
      const lists = VARIANTS.map((variant) => listIn(frame, variant));
      for (const gone of [['Ben'], ['Cam', 'Dan'], ['Eve']]) {
        const before = placesOf(lists.flatMap(rowsOf));
        change(frame);
        await holdSlides(frame, 0);
        for (const list of lists) {
          const what = `${level} ${list.ariaLabel} without ${gone.join(' and ')}`;
          const leaving = leavingOf(list);
          await expect(leaving.map(nameOf), what).toEqual(gone);
          await expect(rowsOf(list).some((row) => gone.includes(nameOf(row)))).toBe(false);
          await expectNotMovedYet([...rowsOf(list), ...leaving], before, `${what}, at first`);
          for (const row of leaving) {
            await expect(before.has(row), 'it is the row itself').toBe(true);
            await expect(getComputedStyle(row).opacity).toBe('1');
            await expect(openTo(row)).toBeGreaterThanOrEqual(
              row.getBoundingClientRect().bottom - 0.5,
            );
          }
        }
        for (const time of MOMENTS) {
          await holdSlides(frame, time);
          for (const list of lists) {
            for (const row of leavingOf(list)) {
              for (const other of [...rowsOf(list), ...leavingOf(list)]) {
                if (other === row) continue;
                await expect(
                  overlap(row, other),
                  `${level} ${list.ariaLabel}, at ${time}: ${nameOf(row)} and ${nameOf(other)}`,
                ).toBeLessThanOrEqual(1);
              }
            }
          }
        }
        await holdSlides(frame, FADED);
        for (const row of lists.flatMap(leavingOf)) {
          const { opacity, translate } = getComputedStyle(row);
          await expect([opacity, translate]).toEqual(['0', shift]);
        }
        await finish(frame);
      }
      change(frame);
      await holdSlides(frame, 0);
      await finish(frame);
      await expect(frame.innerHTML).toBe(atRest);
    }
  },
};

/** Rows that change places slide past each other, from where each was to where it stays. */
export const RowsChangePlaces: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam', 'Dan', 'Eve'],
        ['Ada', 'Dan', 'Cam', 'Ben', 'Eve'],
        ['Dan', 'Cam', 'Ben', 'Eve', 'Ada'],
      ]}
    >
      {(rows) => <ThreeLooks rows={rows} />}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      const lists = VARIANTS.map((variant) => listIn(frame, variant));
      for (const moved of [
        ['Dan', 'Ben'],
        ['Dan', 'Cam', 'Ben', 'Eve', 'Ada'],
        ['Ada', 'Ben', 'Cam', 'Dan', 'Eve'],
      ]) {
        const before = placesOf(lists.flatMap(rowsOf));
        change(frame);
        await holdSlides(frame, 0);
        for (const list of lists) {
          await expectNotMovedYet(rowsOf(list), before, `${level} ${list.ariaLabel}, at first`);
          await expect(leavingOf(list)).toEqual([]);
        }
        await holdSlides(frame, 1500);
        const half = placesOf(lists.flatMap(rowsOf));
        await holdSlides(frame, END);
        const last = placesOf(lists.flatMap(rowsOf));
        await finish(frame);
        for (const [row, { row: now }] of placesOf(lists.flatMap(rowsOf))) {
          const [was, between] = [before, half].map((places) => places.get(row)!.row.top) as [
            number,
            number,
          ];
          const what = `${level}: ${nameOf(row)}`;
          await expectSamePlace(last.get(row)!.row, now, `${what}, at last`, 0.5);
          if (moved.includes(nameOf(row))) {
            await expect((between - was) * (now.top - between), what).toBeGreaterThan(1);
          } else {
            await expect(between, what).toBe(was);
          }
        }
      }
    }
  },
};

/** The middle of what is seen of a row, as a point of the window. */
const middleOf = (row: HTMLElement) => {
  const { left, top, width, bottom } = row.getBoundingClientRect();
  return { x: left + width / 2, y: (top + Math.min(bottom, openTo(row))) / 2 };
};

const pressed = fn<(name: string) => void>();

/**
 * A press right after the list has changed goes to the row that is seen under the pointer, wherever
 * it is on its way. One that fades takes no press, and holds back none.
 */
export const RowUnderThePointer: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam', 'Dan'],
        ['Ada', 'Cam', 'Dan'],
      ]}
      style={{ width: 300, height: 240, alignContent: 'start' }}
    >
      {(rows) => <People aria-label="People" rows={rows} onPress={pressed} />}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('RowUnderThePointer: a press on a row that slides');
    if (!real) return;
    const frame = canvas.getByTestId('frame');
    const list = listIn(frame);
    /** A press of the mouse at a point of the window. */
    const pressAt = async ({ x, y }: { x: number; y: number }) => {
      const { left, top } = frame.getBoundingClientRect();
      await real.click(frame, { position: { x: x - left, y: y - top } });
    };
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      for (const time of [0, 600, 1200]) {
        const what = `${level}, at ${time}`;
        change(frame);
        await holdSlides(frame, time);
        const [, cam] = rowsOf(list) as [HTMLElement, HTMLElement];
        const [ben] = leavingOf(list) as [HTMLElement];
        await expect([nameOf(cam), nameOf(ben)]).toEqual(['Cam', 'Ben']);
        pressed.mockClear();
        await pressAt(middleOf(cam));
        await expect(pressed.mock.calls, what).toEqual([['Cam']]);
        // Where one fades, the pointer finds what is under it, which is no row here.
        const { x, y } = middleOf(ben);
        await expect(document.elementFromPoint(x, y)?.closest('li, [data-flg-leaving]')).toBeNull();
        await pressAt({ x, y });
        await expect(pressed.mock.calls, what).toEqual([['Cam']]);
        await finish(frame);
        change(frame);
        await holdSlides(frame, 0);
        await finish(frame);
      }
    }
  },
};

const TWELVE = Array.from({ length: 12 }, (_, index) => `Row ${index + 1}`);
const without = (...gone: number[]) => TWELVE.filter((_, index) => !gone.includes(index + 1));

/** Four rows of 44px high. */
const Scroller = ({ rows, label }: { rows: Rows; label: string }) => (
  <div style={{ width: 140, maxHeight: 176, overflow: 'auto' }}>
    {/* With a button in each row, the keyboard reaches what is out of sight. */}
    <People aria-label={label} surface={false} rows={rows} onPress={pressed} />
  </div>
);

/**
 * In a box that scrolls, a list does what it does without motion. A box that it just fits shows no
 * scrollbar for a moment. One that is scrolled ends where it would without motion, and nothing in it
 * jumps at first. Rows that change out of sight move nothing.
 */
export const InAScroller: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', alignItems: 'start', gap: 24, height: 260 }}>
      <Changing name="fits" steps={[TWELVE.slice(0, 3), TWELVE.slice(0, 4), TWELVE.slice(1, 4)]}>
        {(rows) => <Scroller label="fits" rows={rows} />}
      </Changing>
      <Changing
        name="scrolls"
        steps={[
          TWELVE,
          without(11),
          without(11, 12),
          ['First', ...without(11, 12)],
          ['First', ...without(4, 11, 12)],
          ['First', ...without(4, 5, 7, 11, 12)],
        ]}
      >
        {(rows) => (
          <div style={{ display: 'flex', gap: 16 }}>
            <Scroller label="slides" rows={rows} />
            <div style={{ '--flg-duration-normal': '0ms' } as CSSProperties}>
              <Scroller label="still" rows={rows} />
            </div>
          </div>
        )}
      </Changing>
    </div>
  ),
  play: async ({ canvas }) => {
    const fits = canvas.getByTestId('fits');
    const around = listIn(fits).parentElement!;
    const scrolls = canvas.getByTestId('scrolls');
    const [slides, still] = ['slides', 'still'].map((name) => listIn(scrolls, name)) as [
      HTMLElement,
      HTMLElement,
    ];
    const [box, stillBox] = [slides.parentElement!, still.parentElement!];

    // What fades beside a list scrolls with a box that is `relative`, and past one that is not.
    const cases = LEVELS.flatMap((level) => [
      { level, position: 'static' },
      { level, position: 'relative' },
    ]);
    for (const { level, position } of cases) {
      const which = `${level}, ${position}`;
      fits.setAttribute('data-flg-motion', level);
      scrolls.setAttribute('data-flg-motion', level);
      for (const one of [around, box, stillBox]) one.style.position = position;

      // One comes, and that is as high as the box can be. The first one goes, and comes again in
      // place of the last.
      const longer = new Set<number>();
      for (const step of [1, 2, 3]) {
        const what = `${which}, change ${step}`;
        const { clientWidth } = around;
        change(fits);
        for (const time of MOMENTS) {
          await holdSlides(fits, time);
          await expect(around.clientWidth, `${what}, at ${time}`).toBe(clientWidth);
          // The bars that these browsers draw in a test take up no room. So the other half of it: a
          // bar is there when a box may scroll, and there is something to scroll to.
          const reaches = around.scrollHeight > around.clientHeight;
          if (reaches) longer.add(step);
          await expect(
            reaches && getComputedStyle(around).overflowY !== 'hidden',
            `${what}, at ${time}: a scrollbar`,
          ).toBe(false);
          // Nor one below, for a row that fades to the side.
          await expect(around.scrollWidth, `${what}, at ${time}`).toBe(clientWidth);
        }
        await finish(fits);
        await expect(getComputedStyle(around).overflowY).toBe('auto');
      }
      // There would have been one: rows that move up begin below their places, and the spring takes
      // those that move down past theirs.
      await expect([...longer]).toEqual([2, 3]);

      /** Scrolls both boxes, and lets the browser choose what it keeps in its place. */
      const scrollTo = async (top: number) => {
        for (const one of [box, stillBox]) one.scrollTop = 0;
        await afterLayout();
        for (const one of [box, stillBox]) one.scrollTop = top;
        await afterLayout();
      };
      const isSeen = ({ top, bottom }: DOMRect) => {
        const seen = box.getBoundingClientRect();
        return bottom > seen.top + 1 && top < seen.bottom - 1;
      };
      /** The next rows are in both lists, and what follows from them has been laid out. */
      const changed = async (first: string, count: number) => {
        change(scrolls);
        await eventually(() => {
          expect([slides, still].map((list) => list.childElementCount)).toEqual([count, count]);
        });
        await expect(nameOf(slides.firstElementChild!)).toBe(first);
      };

      // At its end, a box scrolls back by the row that has gone.
      await scrollTo(1000);
      const { scrollTop } = box;
      const before = placesOf(rowsOf(slides));
      await changed('Row 1', 11);
      await holdSlides(scrolls, 0);
      const stayed = [...placesOf(rowsOf(slides))]
        .filter(([row, now]) => isSeen(now.row) || isSeen(before.get(row)!.row))
        .map(([row]) => row);
      await expect(stayed.map(nameOf)).toEqual(['Row 9', 'Row 10', 'Row 12']);
      await expectNotMovedYet(stayed, before, `${which}, scrolled to the end`);
      await finish(scrolls);
      await afterLayout();
      await expect(box.scrollTop).toBe(stillBox.scrollTop);
      await expect(box.scrollTop).toBe(scrollTop - 44);

      // The last one fades below the new end, and is nothing to scroll to.
      await changed('Row 1', 10);
      await holdSlides(scrolls, 0);
      await expect(leavingOf(slides).map(nameOf)).toEqual(['Row 12']);
      await expect(box.scrollHeight).toBe(stillBox.scrollHeight);
      await expect(box.scrollTop).toBe(stillBox.scrollTop);
      await finish(scrolls);

      // One comes above what is seen: nothing moves.
      await scrollTo(130);
      await changed('First', 11);
      await afterLayout();
      await expect(slidesIn(scrolls)).toHaveLength(0);
      await expect(scrolls.querySelector('[data-flg-sliding], [data-flg-leaving]')).toBeNull();
      await expect(box.scrollTop).toBe(stillBox.scrollTop);

      // Two changes, the second one while the rows still slide from the first. The browser makes up
      // for a row that goes above what it keeps in place, and must not do so for a slide as well.
      await scrollTo(190);
      await changed('First', 10);
      await holdSlides(scrolls, 3000);
      await afterLayout();
      const first = slidesIn(scrolls);
      await changed('First', 8);
      await holdSlides(scrolls, 3000);
      await afterLayout();
      // A row that went out of sight has left the page with its slide.
      for (const animation of first) animation.finish();
      await finish(scrolls);
      await afterLayout();
      await expect(box.scrollTop, `${which}, changed twice`).toBe(stillBox.scrollTop);

      await changed('Row 1', 12);
      await finish(scrolls);
    }
  },
};

/** As the spacing of Tailwind does: all but the last of what is in a box has a margin. */
const SPACED = '.spaced-out > :not(:last-child) { margin-block-end: 16px }';

/**
 * A row that fades beside its list takes no room there. An app may space out what is in a box, and
 * count on which one is the last: neither the list nor what is around it moves.
 */
export const NothingAroundItMoves: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam'],
        ['Ada', 'Cam'],
      ]}
      style={{ width: 300, height: 700, alignContent: 'start' }}
    >
      {(rows) => (
        <>
          <style>{SPACED}</style>
          <div className="spaced-out" data-testid="the last in its box">
            <p style={{ marginBlockStart: 0 }}>People</p>
            <People variant="cards" rows={rows} />
          </div>
          <div className="spaced-out" data-testid="alone in its box">
            <People variant="cards" rows={rows} />
          </div>
          <div style={{ display: 'grid', gap: 16 }} data-testid="between others in its box">
            <span>People</span>
            <People variant="cards" rows={rows} />
            <span>That is all of them.</span>
          </div>
        </>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const boxes = ['the last in its box', 'alone in its box', 'between others in its box'].map(
      (name) => canvas.getByTestId(name),
    );
    const lists = boxes.map((box) => listIn(box));
    const layout = () =>
      boxes.flatMap((box) =>
        [box, ...box.querySelectorAll(':scope > :not([data-flg-leaving])')].map((one) =>
          one.getBoundingClientRect(),
        ),
      );
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      const before = placesOf(lists.flatMap(rowsOf));
      change(frame);
      await holdSlides(frame, 0);
      for (const list of lists) {
        const [ben, ...others] = leavingOf(list);
        const what = `${level}, ${list.parentElement!.dataset.testid}`;
        await expect(ben && nameOf(ben), what).toBe('Ben');
        await expect(others).toEqual([]);
        // The lists under others have moved up with their boxes, and their rows with them.
        const down = list.getBoundingClientRect().top - before.get(rowsOf(list)[0]!)!.row.top;
        const { row } = before.get(ben!)!;
        const was = new DOMRect(row.x, row.y + down, row.width, row.height);
        await expectSamePlace(ben!.getBoundingClientRect(), was, `${what}: Ben`, 0.5);
      }
      const during = layout();
      await finish(frame);
      for (const [index, at] of layout().entries()) {
        await expectSamePlace(during[index]!, at, `${level}: element ${index}`, 0.01);
      }
      change(frame);
      await holdSlides(frame, 0);
      await finish(frame);
    }
  },
};

/** A dialog that is open is above all of the page, and so above a row that fades there. */
export const UnderADialog: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'viewport' },
  render: function Render() {
    const [rows, setRows] = useState<Rows>(['Ada', 'Ben', 'Cam']);
    return (
      <>
        <div data-testid="frame" style={{ width: 300, ...slowly }}>
          <People aria-label="People" rows={rows} />
        </div>
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Remove Ben?</DialogTitle>
            <div style={{ height: 160 }}>
              <Button onClick={() => setRows(['Ada', 'Cam'])}>Remove</Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const frame = canvas.getByTestId('frame');
    const list = frame.querySelector('ul')!;
    const dialog = canvasElement.querySelector('dialog')!;
    await settled(dialog);
    within(dialog).getByRole('button', { name: 'Remove' }).click();
    await holdSlides(frame, 0);
    const [ben] = leavingOf(list);
    const { x, y } = middleOf(ben!);
    await expect(dialog).toContainElement(document.elementFromPoint(x, y) as HTMLElement);
    // The pointer would find the dialog in any case, as it never finds a row that fades. What puts the
    // row under the dialog is that it is on the page beside its list, and not in the top layer.
    await expect(ben!.closest('[popover], dialog')).toBeNull();
    await expect(list.nextElementSibling).toContainElement(ben!);
    await finish(frame);
    await expect(list.nextElementSibling).toBeNull();
  },
};

const TWENTY = Array.from({ length: 20 }, (_, index) => `Row ${index + 1}`);

/** A filter shows another view of the data: nothing slides, and nothing is left behind to fade. */
export const ManyAtOnce: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing steps={[TWENTY, TWENTY.slice(4, 9)]} style={{ width: 300 }}>
      {(rows) => <People rows={rows} />}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const list = listIn(frame);
    for (const count of [5, 20]) {
      change(frame);
      await eventually(() => expect(list.childElementCount).toBe(count));
      await afterLayout();
      await expect(slidesIn(frame)).toHaveLength(0);
      await expect(frame.querySelector('[data-flg-leaving], [data-flg-sliding]')).toBeNull();
    }
  },
};
