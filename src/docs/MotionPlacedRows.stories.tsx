import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect } from 'storybook/test';
import {
  END,
  eventually,
  expectSamePlace,
  holdSlides,
  LEVELS,
  PEAK,
  slidesIn,
} from '../../.storybook/motion';
import {
  change,
  Changing,
  finish,
  leavingOf,
  listIn,
  MOMENTS,
  nameOf,
  openTo,
} from '../../.storybook/motion-lists';
import type { Rows } from '../../.storybook/motion-lists';
import { pointerAway } from '../../.storybook/real-input';
import { afterLayout } from '../../.storybook/viewport';
import { List, ListItem } from '../components/list/List';

// What the rows of a list do when the app says itself where they are (spec phase 10 §3.6): it places
// each of them, as a virtual list does, or shifts one, as under a finger, or lays the list out as a
// grid. Rows that are under one another by themselves are in `MotionLists.stories.tsx`.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion placed rows',
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const rowsOf = (list: Element) => [...list.children] as HTMLElement[];
const namesIn = (list: Element) => rowsOf(list).map(nameOf);

/** How high a row is, and what is seen of a list that is virtualized: five rows and a half. */
const ROW = 44;
const SEEN = 5.5 * ROW;
const FIFTY = Array.from({ length: 50 }, (_, index) => `Row ${index + 1}`);

/** The rows that a virtual list renders: those that are seen, and one more at each end. */
const windowOf = (rows: Rows, scrollTop: number) => {
  const first = Math.max(0, Math.floor(scrollTop / ROW) - 1);
  return { first, shown: rows.slice(first, Math.floor((scrollTop + SEEN) / ROW) + 2) };
};

const PLACED = {
  transform: (y: number): CSSProperties => ({ top: 0, transform: `translateY(${y}px)` }),
  translate: (y: number): CSSProperties => ({ top: 0, translate: `0 ${y}px` }),
  top: (y: number): CSSProperties => ({ top: y }),
};
type Placed = keyof typeof PLACED;
const WAYS = Object.keys(PLACED) as Placed[];

/** As the examples of TanStack Virtual and its like write it: each row is where the app puts it. */
function VirtualList({ rows, by }: { rows: Rows; by: Placed }) {
  const [scrollTop, setScrollTop] = useState(0);
  const { first, shown } = windowOf(rows, scrollTop);
  return (
    <div
      style={{ width: 160, height: SEEN, overflow: 'auto' }}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <List
        aria-label={by}
        size="sm"
        surface={false}
        style={{ display: 'block', position: 'relative', height: rows.length * ROW }}
      >
        {shown.map((name, index) => (
          <ListItem
            key={name}
            title={name}
            // With a button in each row, the keyboard reaches what is out of sight.
            onSelect={() => undefined}
            style={{
              position: 'absolute',
              insetInline: 0,
              height: ROW,
              ...PLACED[by]((first + index) * ROW),
            }}
          />
        ))}
      </List>
    </div>
  );
}

/**
 * A row that the app places itself is where the app puts it, at every moment: it does not slide, and
 * is not uncovered as it comes into view. One that is added or removed is there, or gone, at once.
 */
export const VirtualRows: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing steps={[FIFTY, FIFTY.filter((name) => name !== 'Row 4'), ['New', ...FIFTY]]}>
      {(rows) => (
        <div style={{ display: 'flex', gap: 16 }}>
          {WAYS.map((by) => (
            <VirtualList key={by} by={by} rows={rows} />
          ))}
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const lists = WAYS.map((by) => listIn(frame, by));
    /** All is as without motion: the rows of this window are there, whole and in their places. */
    const expectThere = async (rows: Rows, scrollTop: number, when: string) => {
      const { first, shown } = windowOf(rows, scrollTop);
      for (const list of lists) await eventually(() => expect(namesIn(list)).toEqual(shown));
      await afterLayout();
      for (const list of lists) {
        const what = `${when}, by ${list.ariaLabel}`;
        const { top } = list.parentElement!.getBoundingClientRect();
        for (const [index, row] of rowsOf(list).entries()) {
          const place = top + (first + index) * ROW - scrollTop;
          const off = Math.abs(row.getBoundingClientRect().top - place);
          await expect(off, `${what}: ${nameOf(row)}`).toBeLessThanOrEqual(0.5);
          const { clipPath, opacity } = getComputedStyle(row);
          await expect([clipPath, opacity], `${what}: ${nameOf(row)}`).toEqual(['none', '1']);
        }
      }
      await expect(slidesIn(frame), when).toHaveLength(0);
      await expect(frame.querySelector('[data-flg-leaving], [data-flg-sliding]'), when).toBeNull();
    };
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      await expectThere(FIFTY, 0, `${level}, at first`);
      // By a few rows, so that some stay and others come and go, as while one scrolls.
      for (const scrollTop of [70, 200, 330, 1400, 1290, 0]) {
        for (const list of lists) list.parentElement!.scrollTop = scrollTop;
        await expectThere(FIFTY, scrollTop, `${level}, scrolled to ${scrollTop}`);
      }
      change(frame);
      await expectThere(
        FIFTY.filter((name) => name !== 'Row 4'),
        0,
        `${level}, one goes`,
      );
      change(frame);
      await expectThere(['New', ...FIFTY], 0, `${level}, two come`);
      change(frame);
      await expectThere(FIFTY, 0, `${level}, the first one goes`);
    }
  },
};

/** What an app shifts a row with: under a finger, or by a class such as `-translate-x-10`. */
const SHIFTED: Record<string, CSSProperties> = {
  transform: { transform: 'translateX(-40px)' },
  translate: { translate: '-40px' },
  scale: { scale: '0.9' },
};
/** Lists in which some of the rows are shifted, and lists that are shifted as a whole. */
const SHIFTED_LISTS = [
  { label: 'a row by transform', row: SHIFTED.transform },
  { label: 'a row by translate', row: SHIFTED.translate },
  { label: 'a row by scale', row: SHIFTED.scale },
  { label: 'all by transform', list: SHIFTED.transform },
  { label: 'all by translate', list: SHIFTED.translate },
];

/**
 * A row that the app has shifted sets off from where it is drawn: one that is deleted after it was
 * swiped to the side fades there, and one that stays keeps its shift all the way. So do the rows of a
 * list that is shifted as a whole.
 */
export const ShiftedRows: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam', 'Dan'],
        ['Ada', 'Cam', 'Dan'],
      ]}
      style={{ height: 300, alignContent: 'start' }}
    >
      {(rows) => (
        <div style={{ display: 'flex', gap: 60, paddingInline: 60 }}>
          {SHIFTED_LISTS.map(({ label, row, list }) => (
            <div key={label} style={{ width: 90 }}>
              <List aria-label={label} size="sm" style={list}>
                {rows.map((name) => (
                  <ListItem
                    key={name}
                    title={name}
                    style={/Ben|Dan/.test(name) ? row : undefined}
                  />
                ))}
              </List>
            </div>
          ))}
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const placesOf = (rows: readonly HTMLElement[]) =>
      new Map(rows.map((row) => [row, row.getBoundingClientRect()]));
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      const lists = [...frame.querySelectorAll<HTMLElement>('.flg-list')];
      await expect(lists).toHaveLength(SHIFTED_LISTS.length);
      const before = placesOf(lists.flatMap(rowsOf));
      change(frame);
      for (const time of [0, 1500, PEAK, END]) {
        await holdSlides(frame, time);
        for (const list of lists) {
          const what = `${level}, ${list.ariaLabel}, at ${time}`;
          const leaving = leavingOf(list);
          await expect(leaving.map(nameOf), what).toEqual(['Ben']);
          for (const [row, at] of placesOf([...rowsOf(list), ...leaving])) {
            const was = before.get(row)!;
            const which = `${what}: ${nameOf(row)}`;
            if (time === 0) await expectSamePlace(at, was, which, 0.5);
            // The one that goes fades to the side by itself.
            else if (!leaving.includes(row)) {
              await expect(Math.abs(at.left - was.left), which).toBeLessThanOrEqual(0.5);
            }
          }
        }
      }
      const last = placesOf(lists.flatMap(rowsOf));
      await finish(frame);
      for (const [row, at] of placesOf(lists.flatMap(rowsOf))) {
        await expectSamePlace(last.get(row)!, at, `${level}, at last: ${nameOf(row)}`, 0.5);
      }
      change(frame);
      await holdSlides(frame, 0);
      await finish(frame);
    }
  },
};

/**
 * A list may be laid out as a grid of cards. The card after a new one is beside it then, and not under
 * it: nothing pushes it down, so that does not cut the new one off. It opens as a row of a list does.
 */
export const CardsSideBySide: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        ['Ada', 'Ben', 'Cam', 'Dan', 'Eve'],
        ['Ada', 'New', 'Ben', 'Cam', 'Dan', 'Eve', 'Last'],
      ]}
      style={{ width: 420, height: 320, alignContent: 'start' }}
    >
      {(rows) => (
        <List
          variant="cards"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}
        >
          {rows.map((name) => (
            <ListItem key={name} title={name} />
          ))}
        </List>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const list = listIn(frame);
    for (const level of LEVELS) {
      frame.setAttribute('data-flg-motion', level);
      change(frame);
      await holdSlides(frame, 0);
      const come = rowsOf(list).filter((row) => /New|Last/.test(nameOf(row)));
      await expect(come.map(nameOf)).toEqual(['New', 'Last']);
      const [ada, added, ben] = rowsOf(list).map((row) => row.getBoundingClientRect());
      await expect(added!.top).toBe(ada!.top);
      await expect(added!.left).toBeGreaterThan(ada!.right);
      await expect(ben!.width).toBe(added!.width);
      const open: Record<string, number[]> = { New: [], Last: [] };
      for (const time of MOMENTS) {
        await holdSlides(frame, time);
        for (const row of come) {
          const { top, height } = row.getBoundingClientRect();
          open[nameOf(row)]!.push((openTo(row) - top) / height);
        }
      }
      // Both on the spring: shut at first, and whole from where that reaches its end.
      for (const [name, parts] of Object.entries(open)) {
        const what = `${level}: ${name} is open to ${parts.map((part) => part.toFixed(2)).join(', ')}`;
        await expect(parts[0], what).toBeLessThanOrEqual(0.01);
        await expect(parts[2], what).toBeGreaterThan(0.1);
        await expect(parts[3], what).toBeGreaterThan(parts[2]!);
        for (const part of parts.slice(5)) await expect(part, what).toBeGreaterThan(0.95);
      }
      await finish(frame);
      change(frame);
      await holdSlides(frame, 0);
      await finish(frame);
    }
  },
};
