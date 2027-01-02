import type { Meta, StoryObj } from '@storybook/react-vite';
import { createElement, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import {
  centreOf,
  floatingOf,
  landed,
  letGo,
  lifted,
  pressHeld,
  slotPoint,
} from '../../.storybook/kanban-drag';
import {
  all,
  bodyOf,
  box,
  card,
  column,
  css,
  linkOf,
  moveKeys,
  rootOf,
  settle,
  staysInside,
  whereIs,
} from '../../.storybook/kanban-queries';
import {
  END,
  eventually,
  expectSamePlace,
  holdSlides,
  LEVELS,
  slidesIn,
  stopAt,
} from '../../.storybook/motion';
import { change, finish, leavingOf, MOMENTS, slowly } from '../../.storybook/motion-lists';
import { onPlatform } from '../../.storybook/platform';
import { pointerAway, realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout, withViewport } from '../../.storybook/viewport';
import { Button } from '../components/button/Button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '../components/dialog/Dialog';
import { Kanban, KanbanCard, KanbanColumn } from '../components/kanban/Kanban';
import type { KanbanCardMove } from '../components/kanban/Kanban';
import { zoomOf } from '../internal/layout-scale';

// How a card of a Kanban goes to its new place when the keys, the move menu or the app moved it
// (spec phase 10 §3.6): it slides in its own column, and flies to another one. Which cards fly, and
// what ends a flight, is in `board-motion.test.tsx`; the drag is in the stories of Kanban.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion board',
  beforeEach: [onPlatform('other'), letGo, pointerAway],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The names of the cards of each column. */
type Lanes = Record<string, readonly string[]>;

const moves = fn<(move: KanbanCardMove) => void>();

/** What an app does with a move that it is asked for. */
function after(lanes: Lanes, { card: name, from, to }: KanbanCardMove): Lanes {
  const next = { ...lanes, [from.column]: lanes[from.column]!.filter((one) => one !== name) };
  const target = [...next[to.column]!];
  target.splice(to.index, 0, `${name}`);
  return { ...next, [to.column]: target };
}

interface BoardProps {
  name?: string;
  start: Lanes;
  /** What the button "Change" brings: what the app does by itself. */
  next?: Lanes;
  /** How tall the board is; as tall as its columns without it. */
  height?: number;
  level?: (typeof LEVELS)[number];
  /** The durations of the theme, in place of those that a story stops. */
  isFast?: boolean;
  /** Asks in a dialog before it moves a card. */
  asks?: boolean;
  /** Cards that nothing can be done with: Tab reaches none of them. */
  isReadOnly?: boolean;
  /**
   * Cards that take the focus themselves, in place of a link that Safari's Tab passes, each with a
   * button of the app.
   */
  isPlain?: boolean;
  /** Columns that collapse. */
  isCollapsible?: boolean;
  /** How many px taller than the others some cards are. */
  tall?: Record<string, number>;
  /** What the app puts into every card. */
  content?: ReactNode;
  /** Moves a card a moment after it is asked to, as an app does that has to ask its server. */
  isSlow?: boolean;
  style?: CSSProperties;
}

/**
 * A board with an app that moves its cards, and deletes the one that has the focus with the Delete
 * key. Every card is a link, and takes the focus so.
 */
function Board({
  name = 'frame',
  start,
  next = start,
  height,
  level = 'soft',
  isFast,
  asks,
  isReadOnly,
  isPlain,
  isCollapsible,
  tall,
  content,
  isSlow,
  style,
}: BoardProps) {
  const [lanes, setLanes] = useState(start);
  const [asked, setAsked] = useState<KanbanCardMove | null>(null);
  return (
    <div
      data-testid={name}
      data-flg-motion={level}
      style={{ display: 'grid', gap: 8, width: 620, ...(isFast ? {} : slowly), ...style }}
    >
      <Button size="sm" variant="secondary" onClick={() => setLanes(next)}>
        Change
      </Button>
      <div style={{ height }}>
        <Kanban
          aria-label="Board"
          columnWidth={180}
          onCardMove={
            isReadOnly
              ? undefined
              : (move) => {
                  moves(move);
                  if (asks) setAsked(move);
                  else if (isSlow) setTimeout(() => setLanes((now) => after(now, move)));
                  else setLanes((now) => after(now, move));
                }
          }
          onKeyDown={(event) => {
            if (event.key !== 'Delete') return;
            const gone = (event.target as Element).getAttribute('href')?.slice(1);
            setLanes((now) =>
              Object.fromEntries(
                Object.entries(now).map(([title, names]) => [
                  title,
                  names.filter((one) => one !== gone),
                ]),
              ),
            );
          }}
        >
          {Object.entries(lanes).map(([title, names]) => (
            <KanbanColumn key={title} value={title} title={title} collapsible={isCollapsible}>
              {names.map((one) => (
                <KanbanCard
                  key={one}
                  value={one}
                  title={one}
                  href={isReadOnly || isPlain ? undefined : `#${one}`}
                  description="A card"
                >
                  {tall?.[one] ? <div style={{ height: tall[one] }} /> : null}
                  {isPlain ? <button type="button">Call {one}</button> : null}
                  {content}
                </KanbanCard>
              ))}
            </KanbanColumn>
          ))}
        </Kanban>
      </div>
      <Dialog open={asked !== null} onOpenChange={(isOpen) => !isOpen && setAsked(null)}>
        <DialogContent>
          <DialogTitle>Move it?</DialogTitle>
          <DialogFooter>
            <Button
              onClick={() => {
                setLanes((now) => after(now, asked!));
                setAsked(null);
              }}
            >
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * More boards than one: their columns are regions of the same names, which a page would not have.
 */
const TWO_BOARDS = {
  a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
};

/** The cards that fly: a copy of each, over the board. */
const flying = (root: Element) => all(root, ':scope > .flg-kanban-drag[data-flg-leaving] > *');

const cardsOf = (root: Element, name: string) =>
  all(column(root, name), 'ol.flg-kanban-cards > li.flg-kanban-card').filter(
    (one) => !one.closest('[data-flg-leaving]'),
  );
const nameOf = (item: Element) => item.querySelector('.flg-kanban-card-title')!.textContent!;
const placesOf = (root: Element) =>
  new Map(all(root, 'li.flg-kanban-card').map((item) => [nameOf(item), box(item)]));

/** What a card looks like, and all that is in it, but for where it is. */
const LOOKS = [
  'width',
  'height',
  'color',
  'font',
  'backgroundColor',
  'backgroundImage',
  'boxShadow',
  'borderRadius',
  'padding',
  'rotate',
] as const;
const looksOf = (item: HTMLElement) =>
  [item, ...item.querySelectorAll<HTMLElement>('*')].map((one) => {
    const style = css(one);
    const { outlineStyle, outline, outlineOffset } = style;
    return [
      ...LOOKS.map((name) => `${name}: ${style[name]}`),
      `outline: ${outlineStyle === 'none' ? 'none' : `${outline} ${outlineOffset}`}`,
      `before: ${getComputedStyle(one, '::before').backgroundColor}`,
      // The card under its copy is not seen, which is the one thing that they do not share.
      `opacity: ${one === item || style.opacity}`,
    ].join('; ');
  });

/**
 * Moves the card `title` to another column with `move`, and follows its flight: it starts exactly
 * where the card was seen and ends exactly where the card is, on a straight line, and looks all the
 * way as the card does there. The card itself has the focus all the while, when it had it. No other
 * card is moved by a jump either.
 */
async function expectFlight(
  root: HTMLElement,
  title: string,
  move: () => unknown,
  what: string,
  limit = 0.5,
) {
  const row = root.querySelector('.flg-kanban-scroller')!;
  const before = placesOf(root);
  const isFocused = document.activeElement === linkOf(card(root, title));
  const was = row.scrollLeft;
  await move();
  await holdSlides(root, 0);
  // A row that has scrolled to the card took the others along, as it does without any motion.
  const scrolled = (row.scrollLeft - was) * zoomOf(root);

  await expect(flying(root).map(nameOf), what).toEqual([title]);
  const [copy] = flying(root) as [HTMLElement];
  const item = card(root, title);
  const from = before.get(title)!;
  await expectSamePlace(box(copy), from, `${what}, at first`, limit);
  for (const other of all(root, 'ol > li.flg-kanban-card')) {
    if (other === item) continue;
    const { x, y, width, height } = before.get(nameOf(other))!;
    const place = new DOMRect(x - scrolled, y, width, height);
    await expectSamePlace(box(other), place, `${what}: ${nameOf(other)}, at first`, limit);
  }
  await expect(css(item).opacity, `${what}: only the copy is seen`).toBe('0');
  if (isFocused) await expect(linkOf(item), what).toHaveFocus();
  // The colours of a card that was just marked as moved are on their way there.
  await settled(item);
  await expect(looksOf(copy), `${what}: it looks the same`).toEqual(looksOf(item));

  const to = box(item);
  // On a phone it may stay where it is, while the columns go by under it.
  const way = Math.hypot(to.left - from.left, to.top - from.top) || 1;
  for (const moment of MOMENTS) {
    stopAt(slidesIn(root), moment);
    const at = box(copy);
    const done = Math.hypot(at.left - from.left, at.top - from.top) / way;
    for (const side of ['left', 'top'] as const) {
      await expect(
        Math.abs(at[side] - from[side] - done * (to[side] - from[side])),
        `${what}, at ${moment}ms: ${side}`,
      ).toBeLessThanOrEqual(limit);
    }
  }
  stopAt(slidesIn(root), END);
  await expectSamePlace(box(copy), to, `${what}, at last`, limit);

  await finish(root.parentElement!);
  await expect(flying(root), what).toHaveLength(0);
  await expect(css(item).opacity, what).toBe('1');
  await expectSamePlace(box(item), to, `${what}, there`);
  if (isFocused) await expect(linkOf(item), what).toHaveFocus();
}

/**
 * Opens the move menu of a card with the keys, and gives the item of it that starts with `name`.
 */
async function itemOfMenu(root: HTMLElement, title: string, name: string) {
  linkOf(card(root, title))!.focus();
  await userEvent.keyboard('{Shift>}{F10}{/Shift}');
  const menu = await within(root).findByRole('menu');
  await eventually(() => expect(menu.contains(document.activeElement)).toBe(true));
  for (const animation of slidesIn(root)) animation.finish();
  return within(menu).getByText(name).closest<HTMLElement>('.flg-menu-item')!;
}

const TODO = { 'To do': ['a', 'b', 'c'], Doing: ['d', 'e'], Done: [] };

/** A card that the keys, the menu or the app moves to another column flies there. */
export const CardFlies: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {LEVELS.map((level) => (
        <Board
          key={level}
          name={level}
          level={level}
          start={TODO}
          next={{ 'To do': ['a'], Doing: ['d', 'b'], Done: ['c', 'e'] }}
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      const frame = canvas.getByTestId(level);
      const root = rootOf(frame);
      const press = (arrow: string) => () => userEvent.keyboard(moveKeys(arrow));
      linkOf(card(root, 'b'))!.focus();
      await expectFlight(root, 'b', press('ArrowRight'), `${level}, by the keys`);
      await expectFlight(root, 'b', press('ArrowLeft'), `${level}, by the keys, back`);
      await expectFlight(root, 'b', press('ArrowRight'), `${level}, by the keys again`);
      const done = await itemOfMenu(root, 'e', 'Done');
      await expectFlight(root, 'e', () => done.click(), `${level}, by the menu`);
      linkOf(card(root, 'c'))!.focus();
      await expectFlight(root, 'c', () => change(frame), `${level}, by the app`);
    }
  },
};

const RED = 'rgb(200, 0, 0)';

/**
 * A small chart that the app draws: once the card is there, or in the frame after that, as some
 * libraries do.
 */
function Chart({ isLate }: { isLate?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const pen = ref.current!.getContext('2d')!;
      pen.fillStyle = RED;
      pen.fillRect(0, 0, 60, 12);
    };
    if (!isLate) {
      draw();
      return;
    }
    const frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [isLate]);
  return <canvas ref={ref} width={120} height={12} aria-hidden="true" />;
}

/** Whether each chart in a card is there, from a place in it that is red, and one that is empty. */
const chartsOf = (item: Element) =>
  [...item.querySelectorAll('canvas')].map((canvas) => {
    const pen = canvas.getContext('2d')!;
    const [red, , , seen] = pen.getImageData(30, 6, 1, 1).data;
    return red === 200 && seen === 255 && pen.getImageData(90, 6, 1, 1).data[3] === 0;
  });

/**
 * A browser does not copy what is drawn in a `<canvas>`: the copy of a card shows it all the same,
 * on its way and in the hand. Also what the app draws only once the card has set off.
 */
export const CardWithACanvas: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {['quick', 'slow'].map((name) => (
        <Board
          key={name}
          name={name}
          start={TODO}
          isSlow={name === 'slow'}
          content={
            <>
              <Chart />
              <Chart isLate />
            </>
          }
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ['quick', 'slow']) {
      const root = rootOf(canvas.getByTestId(name));
      await eventually(() => expect(chartsOf(card(root, 'b'))).toEqual([true, true]));
      linkOf(card(root, 'b'))!.focus();
      await userEvent.keyboard(moveKeys('ArrowRight'));
      await eventually(() => expect(flying(root)).toHaveLength(1));
      await holdSlides(root, 1500);
      await eventually(() => expect(chartsOf(card(root, 'b')), name).toEqual([true, true]));
      await afterLayout();
      await expect(chartsOf(flying(root)[0]!), `${name}: on its way`).toEqual([true, true]);
      await finish(root.parentElement!);
    }
    const root = rootOf(canvas.getByTestId('quick'));
    const item = card(root, 'a');
    const drag = pressHeld(item);
    await drag.to({ x: centreOf(item).x + 40, y: centreOf(item).y });
    await lifted(root);
    await expect(chartsOf(floatingOf(root)!), 'in the hand').toEqual([true, true]);
    await dropBack(root, drag);
  },
};

/** Takes the pointer away from a card that is held, and waits until the card is home. */
async function dropBack(root: HTMLElement, drag: ReturnType<typeof pressHeld>) {
  drag.cancel();
  await eventually(() => {
    for (const animation of floatingOf(root)?.getAnimations() ?? []) animation.finish();
    return expect(floatingOf(root)).toBeNull();
  });
  await landed(root);
}

/** How often an element of the app was put into the page. */
let connected = 0;

/**
 * What would load a second time, or run the code of the app a second time, is not copied for a
 * flight: such a card is gone from its column and opens in the other one, where it is the only one
 * of its kind. In the hand it is a copy, as ever: there is no drag without one.
 */
export const CardWithAFrame: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  beforeEach: () => {
    if (customElements.get('story-part')) return;
    customElements.define(
      'story-part',
      class extends HTMLElement {
        connectedCallback() {
          connected += 1;
        }
      },
    );
  },
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <Board
        name="frame"
        start={TODO}
        content={<iframe title="Map" srcDoc="<p>Map</p>" style={{ height: 30, border: 0 }} />}
      />
      <Board name="part" start={TODO} content={createElement('story-part', null, 'Part')} />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ['frame', 'part']) {
      const root = rootOf(canvas.getByTestId(name));
      connected = 0;
      linkOf(card(root, 'b'))!.focus();
      await userEvent.keyboard(moveKeys('ArrowRight'));
      await holdSlides(root, 0);
      await expect(whereIs(root, 'b'), name).toEqual({ column: 'Doing', index: 1 });
      await expect(flying(root), `${name}: nothing flies`).toHaveLength(0);
      await expect(root.querySelectorAll('iframe, story-part'), name).toHaveLength(5);
      await expect(connected, `${name}: made by React alone`).toBe(name === 'part' ? 1 : 0);
      await expect(sliding(root), name).toEqual(['c', 'b', 'e']);
      await expect(linkOf(card(root, 'b')), name).toHaveFocus();
      await finish(root.parentElement!);

      const item = card(root, 'a');
      const drag = pressHeld(item);
      await drag.to({ x: centreOf(item).x + 40, y: centreOf(item).y });
      await lifted(root);
      await expect(nameOf(floatingOf(root)!), `${name}: in the hand`).toBe('a');
      await dropBack(root, drag);
    }
  },
};

/**
 * On a page with a `zoom`, and on a phone, where the row of columns snaps one to the middle: it has
 * scrolled to the card by the time that the card flies, which starts from where it was seen.
 */
export const CardFliesZoomedAndOnAPhone: Story = {
  tags: ['no-visual'],
  render: () => <Board start={TODO} style={{ width: 'min(620px, 90vw)' }} />,
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    linkOf(card(root, 'b'))!.focus();
    const right = () => userEvent.keyboard(moveKeys('ArrowRight'));
    const left = () => userEvent.keyboard(moveKeys('ArrowLeft'));
    frame.style.zoom = '1.25';
    await settle();
    await expectFlight(root, 'b', right, 'zoomed', 1);
    await expectFlight(root, 'b', left, 'zoomed, back', 1);
    frame.style.zoom = '';
    await withViewport(async (viewport) => {
      await viewport.set(390, 700);
      const row = root.querySelector('.flg-kanban-scroller')!;
      await expect(css(row).scrollSnapType, 'of a narrow board').toContain('x');
      const was = row.scrollLeft;
      await expectFlight(root, 'b', right, 'on a phone', 1);
      await expect(row.scrollLeft, 'the row has gone to the next column').toBeGreaterThan(
        was + 100,
      );
      await expectFlight(root, 'b', left, 'on a phone, back', 1);
    });
  },
};

/** `a1`, `a2` and so on. */
const many = (name: string, count: number) =>
  Array.from({ length: count }, (_, at) => `${name}${at + 1}`);

/** So narrow a board shows one column, which it snaps to the middle, and the edges of two more. */
const NARROW: CSSProperties = { width: 220 };
/** A card that the app moves from the top of one column far down another. */
const FAR = {
  start: { A: ['a'], B: many('b', 20) },
  next: { A: [], B: [...many('b', 20), 'a'] },
};

/** A card that is taller than its column, beside one that scrolls. */
const TALL = { start: { B: ['b'], C: many('c', 12) }, tall: { b: 300 } };

/** What is drawn of a copy: its box without what its `clip-path` cuts off. */
function drawnOf(copy: HTMLElement) {
  const { top, right, bottom, left } = box(copy);
  const { clipPath } = css(copy);
  // One length is for all four sides, two are for those above and beside, three leave out the left.
  const [above, aside = above, below = above, before = aside] = (
    /^inset\((.+)\)$/.exec(clipPath)?.[1] ?? '0px'
  )
    .split(' ')
    .map((length) => Math.max(0, Number.parseFloat(length))) as [number, number?, number?, number?];
  return {
    top: top + above,
    right: right - aside!,
    bottom: bottom - below!,
    left: left + before!,
  };
}

/** What is seen of a card in its column. */
function seenOf(item: HTMLElement) {
  const own = box(item);
  const body = box(bodyOf(item.closest('section')!));
  return {
    top: Math.max(own.top, body.top),
    right: own.right,
    bottom: Math.min(own.bottom, body.bottom),
    left: own.left,
  };
}

/**
 * Columns that scroll cut their cards, and nothing cuts a copy that flies over the board. So it is
 * cut by itself, as its card is where it was and where it is, and never lies over the head of a
 * column. It comes from the edge of a column where nothing was seen of its card, and goes to the
 * edge where nothing is.
 */
export const CardIsCutByItsColumn: Story = {
  tags: ['no-visual'],
  render: () => (
    <Board
      height={220}
      start={{ 'To do': many('a', 8), Doing: many('b', 8), Done: many('c', 8) }}
      // One of which a part is seen, then one of which nothing is, and one that goes out of sight.
      next={{
        'To do': many('a', 8).filter((one) => !['a3', 'a4', 'a8'].includes(one)),
        Doing: ['b1', 'b2', 'a3', ...many('b', 8).slice(2)],
        Done: ['c1', 'a8', ...many('c', 8).slice(1), 'a4'],
      }}
    />
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const body = box(bodyOf(column(root, 'To do')));
    // The third card is cut by the top of its column, and by the bottom of the one that it goes to.
    bodyOf(column(root, 'To do')).scrollTop = box(card(root, 'a3')).top - body.top + 30;
    bodyOf(column(root, 'Doing')).scrollTop = box(card(root, 'b3')).bottom - body.bottom - 30;
    const was = seenOf(card(root, 'a3'));
    await expect(was.top, 'what is seen of it').toBeGreaterThan(box(card(root, 'a3')).top + 10);
    await expect(was.bottom - was.top, 'what is seen of it').toBeGreaterThan(20);

    change(frame);
    await holdSlides(root, 0);
    const copies = new Map(flying(root).map((copy) => [nameOf(copy), copy]));
    await expect([...copies.keys()].sort()).toEqual(['a3', 'a4', 'a8']);
    const same = async (at: Partial<DOMRect>, other: Partial<DOMRect>, what: string) => {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        await expect(
          Math.abs(at[side]! - other[side]!),
          `${what}: ${side} is ${at[side]}, not ${other[side]}`,
        ).toBeLessThanOrEqual(0.5);
      }
    };
    await same(drawnOf(copies.get('a3')!), was, 'a3, at first');
    await expect(box(copies.get('a8')!).bottom, 'from below').toBeCloseTo(body.bottom, 0);
    for (const moment of MOMENTS) {
      stopAt(slidesIn(root), moment);
      for (const [name, copy] of copies) {
        const { top, bottom } = drawnOf(copy);
        await expect(top, `${name}, at ${moment}ms`).toBeGreaterThanOrEqual(body.top - 0.5);
        await expect(bottom, `${name}, at ${moment}ms`).toBeLessThanOrEqual(body.bottom + 0.5);
      }
    }
    stopAt(slidesIn(root), END);
    const is = seenOf(card(root, 'a3'));
    await expect(is.bottom, 'what is seen of it').toBeLessThan(box(card(root, 'a3')).bottom - 10);
    await expect(is.bottom - is.top, 'what is seen of it').toBeGreaterThan(20);
    await same(drawnOf(copies.get('a3')!), is, 'a3, at last');
    await expect(box(copies.get('a4')!).bottom, 'to below').toBeCloseTo(body.bottom, 0);
    await finish(frame);
  },
};

/**
 * A key that is held moves a card on while it is still on its way from the last place (spec phase
 * 10, Review Focus 4). The card keeps the focus, and is never out of sight in a column that
 * scrolls; to the side, one copy of it flies on. With the durations of the theme: nothing is
 * stopped here.
 */
export const HeldKeysKeepTheCardInSight: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {LEVELS.map((level) => (
        <Board
          key={level}
          name={level}
          level={level}
          isFast
          height={300}
          start={{ 'To do': many('a', 12), Doing: many('b', 12), Done: many('c', 12) }}
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('HeldKeysKeepTheCardInSight: keys that are held');
    if (!real) return;
    for (const level of LEVELS) {
      const root = rootOf(canvas.getByTestId(level));
      /** How far the card was out of its column at most, and how many copies there were at once. */
      const seen = { out: 0, copies: 0, frames: 0 };
      let isOver = false;
      const look = () => {
        if (isOver) return;
        const item = card(root, 'a3');
        const inside = box(bodyOf(item.closest('section')!));
        const shown = flying(root);
        const at = shown[0] ? drawnOf(shown[0]) : box(item);
        seen.out = Math.max(seen.out, inside.top - at.top, at.bottom - inside.bottom);
        seen.copies = Math.max(seen.copies, shown.length);
        seen.frames += 1;
        requestAnimationFrame(look);
      };
      linkOf(card(root, 'a3'))!.focus();
      requestAnimationFrame(look);
      const expectThere = async (name: string, index: number) => {
        await eventually(() => expect(cardsOf(root, name)[index]).toBe(card(root, 'a3')));
        await settled(root);
        await expect(linkOf(card(root, 'a3'))).toHaveFocus();
        await staysInside(card(root, 'a3'), bodyOf(column(root, name)), 0, `${level}: the card`);
        await expect(flying(root), level).toHaveLength(0);
        await expect(root.querySelector('[data-landing]'), level).toBeNull();
      };
      await real.keyboard(moveKeys('ArrowDown', 4));
      await expectThere('To do', 6);
      await real.keyboard(moveKeys('ArrowUp', 4));
      await expectThere('To do', 2);
      await real.keyboard(moveKeys('ArrowDown', 4));
      await expectThere('To do', 6);
      await expect(seen.copies, 'within its column nothing flies').toBe(0);
      await real.keyboard(moveKeys('ArrowRight', 2));
      await eventually(() => expect(cardsOf(root, 'Done')).toContain(card(root, 'a3')));
      await expectThere('Done', cardsOf(root, 'Done').indexOf(card(root, 'a3')));
      isOver = true;
      await expect(seen.frames).toBeGreaterThan(10);
      await expect(seen.copies, level).toBe(1);
      // A spring of `lively` goes past its end by a tenth of the way, which is never longer than
      // what is seen of the column.
      const room = box(bodyOf(column(root, 'To do'))).height / 10;
      await expect(seen.out, `${level}: out of its column`).toBeLessThanOrEqual(room);
    }
  },
};

/** The names of the cards that slide. */
const sliding = (root: Element) =>
  all(root, 'ol > li.flg-kanban-card').flatMap((item) =>
    item.getAnimations().some((one) => !(one instanceof CSSTransition)) ? [nameOf(item)] : [],
  );

/** How far two points are from each other. */
const apart = (one: { x: number; y: number }, other: { x: number; y: number }) =>
  Math.hypot(one.x - other.x, one.y - other.y);

/**
 * A card is pressed while it still flies: the copy goes, which is over its place or not yet there,
 * and the card itself is dragged, from where it is. One that slides is held where it was drawn when
 * it was pressed. What the drag asks for is right for where the card is dropped, both times.
 */
export const DragRightAfterAMove: Story = {
  tags: ['no-visual'],
  render: () => <Board start={{ 'To do': ['a', 'b', 'c'], Doing: ['d', 'e', 'f'], Done: ['g'] }} />,
  play: async ({ canvas }) => {
    moves.mockClear();
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    linkOf(card(root, 'b'))!.focus();
    await userEvent.keyboard(moveKeys('ArrowRight'));
    await holdSlides(root, 9000);
    await expect(flying(root)).toHaveLength(1);
    await expect(sliding(root)).toEqual(['c', 'e', 'f']);

    // What is under the pointer is the card, not its copy over it.
    const centre = centreOf(card(root, 'b'));
    const under = document.elementFromPoint(centre.x, centre.y)!;
    await expect(under.closest('li')).toBe(card(root, 'b'));
    const target = slotPoint(column(root, 'Done'), 1);
    const drag = pressHeld(under, 'mouse', centre);
    await expect(flying(root), 'pressed').toHaveLength(0);
    await expect(root.querySelector('[data-landing]'), 'pressed').toBeNull();
    await expect(sliding(root), 'the others go on').toEqual(['c', 'e', 'f']);
    await drag.to({ x: centre.x + 30, y: centre.y });
    await lifted(root);
    await expect(sliding(root), 'dragged').toEqual([]);
    await expect(flying(root), 'dragged').toHaveLength(0);
    const held = centreOf(floatingOf(root)!);
    await expect(apart(held, { x: centre.x + 30, y: centre.y })).toBeLessThanOrEqual(1);
    await drag.to(target);
    drag.up();
    await expect(moves).toHaveBeenLastCalledWith({
      card: 'b',
      from: { column: 'Doing', index: 1 },
      to: { column: 'Done', index: 1, after: 'g', before: null },
    });
    await eventually(() => expect(whereIs(root, 'b')).toEqual({ column: 'Done', index: 1 }));
    await finish(frame);

    // `e` goes up, and is pressed while it is drawn at a third of its way.
    linkOf(card(root, 'd'))!.focus();
    await userEvent.keyboard(moveKeys('ArrowRight'));
    await holdSlides(root, 1000);
    const drawn = centreOf(card(root, 'e'));
    await expect(sliding(root)).toContain('e');
    const other = pressHeld(card(root, 'e'), 'mouse', drawn);
    await expect(sliding(root), 'the press leaves it where it is').toContain('e');
    await expect(apart(centreOf(card(root, 'e')), drawn)).toBeLessThanOrEqual(0.5);
    await other.to({ x: drawn.x + 30, y: drawn.y });
    await lifted(root);
    await expect(
      apart(centreOf(floatingOf(root)!), { x: drawn.x + 30, y: drawn.y }),
      'held where it was drawn',
    ).toBeLessThanOrEqual(1);
    await expect(sliding(root), 'dragged').toEqual([]);
    await other.to(slotPoint(column(root, 'To do'), 0));
    other.up();
    await expect(moves).toHaveBeenLastCalledWith({
      card: 'e',
      from: { column: 'Doing', index: 0 },
      to: { column: 'To do', index: 0, after: null, before: 'a' },
    });
    await finish(frame);
  },
};

/**
 * A card that is dropped flies home as it always did, by the drag alone: nothing is added to it, no
 * other card slides, and nothing starts once it is home. The next move by a key flies again.
 */
export const DropIsAsBefore: Story = {
  tags: ['no-visual'],
  render: () => <Board start={TODO} />,
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const item = card(root, 'b');
    const target = slotPoint(column(root, 'Doing'), 1);
    const drag = pressHeld(item);
    await drag.to({ x: target.x - 20, y: target.y });
    await lifted(root);
    await drag.to(target);
    drag.up();
    for (let frames = 0; frames < 3; frames += 1) {
      await expect(all(root, '[data-floating], [data-flg-leaving]'), 'copies').toEqual([
        floatingOf(root),
      ]);
      await expect(sliding(root)).toEqual([]);
      await afterLayout();
    }
    await expect(whereIs(root, 'b')).toEqual({ column: 'Doing', index: 1 });
    await expect(card(root, 'b')).toHaveAttribute('data-landing');
    for (const animation of floatingOf(root)!.getAnimations()) animation.finish();
    await landed(root);
    await settle();
    await expect(root.querySelector('[data-flg-leaving], [data-landing]')).toBeNull();
    await expect(sliding(root)).toEqual([]);

    linkOf(card(root, 'a'))!.focus();
    await expectFlight(root, 'a', () => userEvent.keyboard(moveKeys('ArrowRight')), 'after it');
  },
};

/**
 * An app that asks in a dialog closes it with the move, and the dialog still fades over the board
 * then: a card that flew there would be drawn over it. It is gone from its column at once instead,
 * and opens in the other one, and the cards beside it make room as always. The focus is on the
 * card.
 */
export const UnderADialog: Story = {
  tags: ['no-visual'],
  render: () => <Board start={TODO} asks />,
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const before = placesOf(root);
    linkOf(card(root, 'b'))!.focus();
    await userEvent.keyboard(moveKeys('ArrowRight'));
    const dialog = await within(frame).findByRole('dialog', { name: 'Move it?' });
    for (const animation of slidesIn(frame)) animation.finish();
    within(dialog).getByRole('button', { name: 'Move' }).click();
    await holdSlides(root, 0);

    await expect(frame.querySelector('.flg-dialog[data-flg-leaving]'), 'it fades').toBeVisible();
    await expect(whereIs(root, 'b')).toEqual({ column: 'Doing', index: 1 });
    await expect(flying(root)).toHaveLength(0);
    await expect(leavingOf(column(root, 'To do').querySelector('ol')!)).toHaveLength(0);
    await expect(sliding(root)).toEqual(['c', 'b', 'e']);
    await expectSamePlace(box(card(root, 'e')), before.get('e')!, 'e, at first', 0.5);
    await expect(css(card(root, 'b')).opacity, 'it opens').toBe('0');
    await expect(linkOf(card(root, 'b'))).toHaveFocus();
    await finish(frame);
    await expect(css(card(root, 'b')).opacity).toBe('1');
    await expect(linkOf(card(root, 'b'))).toHaveFocus();
  },
};

/** A board that is itself in a dialog is covered by nothing, and its cards fly over that dialog. */
export const InADialog: Story = {
  tags: ['no-visual'],
  render: () => (
    <Dialog open>
      <DialogContent size="lg">
        <DialogTitle>Deals</DialogTitle>
        <Board start={TODO} />
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvas }) => {
    const root = rootOf(canvas.getByTestId('frame'));
    await settled(root.closest('dialog')!);
    linkOf(card(root, 'b'))!.focus();
    await expectFlight(root, 'b', () => userEvent.keyboard(moveKeys('ArrowRight')), 'in it');
  },
};

/**
 * The last card of a column goes, and a cell takes its place that says so: the card fades where it
 * was, over that cell. A column that fits again once its cards have moved up is not taken for one
 * that scrolls while they are still on their way, which would give it a tab stop and fades for
 * good.
 */
export const ColumnsOfFewCards: Story = {
  tags: ['no-visual'],
  render: () => (
    <Board
      height={220}
      start={{ 'To do': ['a'], Doing: ['b', 'c', 'd'], Done: [] }}
      next={{ 'To do': [], Doing: ['c', 'd'], Done: [] }}
      isReadOnly
    />
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const body = bodyOf(column(root, 'Doing'));
    await eventually(() => expect(body).toHaveAttribute('data-overflow'));
    await expect(body).toHaveAttribute('tabindex', '0');
    const before = placesOf(root);
    change(frame);
    await holdSlides(root, 0);

    const list = column(root, 'To do').querySelector('ol')!;
    const [leaving] = leavingOf(list) as [HTMLElement];
    await expect(nameOf(leaving)).toBe('a');
    await expectSamePlace(box(leaving), before.get('a')!, 'a, at first', 0.5);
    await expect(all(column(root, 'To do'), '.flg-kanban-empty')).toHaveLength(1);
    await expect(body.scrollHeight, 'cards on their way up').toBeGreaterThan(body.clientHeight + 1);
    await eventually(() => expect(body).not.toHaveAttribute('data-overflow'));
    await expect(body).not.toHaveAttribute('tabindex');
    await finish(frame);
    await settle();
    await expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight + 1);
    await expect(body).not.toHaveAttribute('data-overflow');
  },
};

/** What scrolls sideways or down to show a card, and how far each has scrolled. */
const scrollsOf = (item: HTMLElement) => {
  const scrolls: [Element, number, number][] = [];
  for (let at = item.parentElement; at; at = at.parentElement) {
    scrolls.push([at, at.scrollLeft, at.scrollTop]);
  }
  return scrolls;
};
const scrollBack = (scrolls: ReturnType<typeof scrollsOf>) => {
  for (const [at, left, top] of scrolls) at.scrollTo({ left, top, behavior: 'instant' });
};

/**
 * All has scrolled just as far as it takes to show the card, from `before`: as it would have with
 * no card on its way. WebKit scrolls for a focus some milliseconds after it, so this waits for that
 * before it ends what moves, and looks then.
 */
async function expectShown(
  frame: HTMLElement,
  title: string,
  before: ReturnType<typeof scrollsOf>,
  what: string,
) {
  await settle();
  await finish(frame);
  await settle();
  const item = card(frame, title);
  await staysInside(item, bodyOf(item.closest('section')!), 0, `${what}: the card`);
  const at = scrollsOf(item).map(([, ...scrolled]) => scrolled);
  scrollBack(before);
  item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  await expect(at, `${what}: how far all has scrolled`).toEqual(
    scrollsOf(item).map(([, ...scrolled]) => scrolled),
  );
}

/**
 * The focus goes to the card under one that was deleted, which is still on its way up. The column
 * scrolls to where that card stays, and where all of it is seen there, not at all. The same goes
 * for a card that its menu moves within the column.
 */
export const FocusOnACardOnItsWay: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <Board
        name="tall"
        height={420}
        start={{ A: many('a', 12) }}
        tall={{ a3: 160 }}
        style={NARROW}
      />
      <Board name="even" height={300} start={{ B: many('b', 12) }} style={NARROW} />
      <Board name="menu" height={300} start={{ C: many('c', 12) }} style={NARROW} />
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('FocusOnACardOnItsWay: a key of a real keyboard');
    if (!real) return;
    for (const [name, gone, next] of [
      ['tall', 'a3', 'a4'],
      ['even', 'b4', 'b5'],
    ] as const) {
      const frame = canvas.getByTestId(name);
      linkOf(card(frame, gone))!.focus();
      await settle();
      const before = scrollsOf(card(frame, next));
      await real.keyboard('{Delete}');
      await holdSlides(rootOf(frame), 0);
      await expect(linkOf(card(rootOf(frame), next)), name).toHaveFocus();
      await expectShown(frame, next, before, name);
    }
    const frame = canvas.getByTestId('menu');
    const down = await itemOfMenu(rootOf(frame), 'c4', 'Move down');
    const before = scrollsOf(card(frame, 'c4'));
    down.click();
    await holdSlides(rootOf(frame), 0);
    await expect(linkOf(card(frame, 'c4'))).toHaveFocus();
    await expectShown(frame, 'c4', before, 'the menu');
  },
};

/**
 * The column of what has the focus is in the middle of its row, where a board under 600px snaps one
 * to, as on a phone.
 */
async function expectInTheMiddle(root: HTMLElement, what: string) {
  const row = centreOf(root.querySelector('.flg-kanban-scroller')!);
  const own = centreOf(document.activeElement!.closest('section')!);
  await expect(Math.abs(own.x - row.x), `${what}: off the middle`).toBeLessThanOrEqual(1);
}

/** That the window shows all of `element`, as far as it goes up and down. */
async function expectInTheWindow(element: HTMLElement, what: string) {
  await expect(box(element).top, `${what}: above the window`).toBeGreaterThanOrEqual(-0.5);
  await expect(box(element).bottom, `${what}: below the window`).toBeLessThanOrEqual(
    window.innerHeight + 0.5,
  );
}

/**
 * A card that is taller than what is seen of its column comes into sight by the end that is the
 * nearest, and that is not enough when the other end has the focus: its title is in sight as well.
 */
export const FocusOnACardTallerThanItsColumn: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <Board name="a" height={300} start={{ A: many('a', 6) }} tall={{ a5: 300 }} style={NARROW} />
      <Board name="b" height={300} {...TALL} />
      <Board name="phone" height={300} {...TALL} style={NARROW} />
      <Board
        name="page"
        start={{ D: many('d', 3) }}
        tall={{ d2: window.innerHeight }}
        style={NARROW}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('FocusOnACardTallerThanItsColumn: keys of a keyboard');
    if (!real) return;
    for (const [name, from, keys, to] of [
      // From below: the card that is the last one by then.
      ['a', 'a6', '{Delete}', 'a5'],
      ['page', 'd3', '{Delete}', 'd2'],
      // To the top of a column that is scrolled to its end.
      ['b', 'b', moveKeys('ArrowRight'), 'b'],
      ['phone', 'b', moveKeys('ArrowRight'), 'b'],
    ] as const) {
      const root = rootOf(canvas.getByTestId(name));
      for (const section of all(root, 'section')) bodyOf(section).scrollTop = 10_000;
      linkOf(card(root, from))!.focus();
      await settle();
      await real.keyboard(keys);
      await holdSlides(root, 0);
      await settle();
      await finish(canvas.getByTestId(name));
      await settle();
      const link = linkOf(card(root, to))!;
      await expect(link, name).toHaveFocus();
      await staysInside(link, bodyOf(link.closest('section')!), 0, `${name}: the title`);
      await expectInTheWindow(link, `${name}: the title`);
      if (name !== 'b') await expectInTheMiddle(root, name);
    }
  },
};

/**
 * The app moves the card that has the focus to a place that is out of sight, as when a save fails
 * and the card goes back. A column, the row of columns or the page scrolls there, and the card
 * flies to where it is then: nothing jumps as it lands.
 */
export const FocusedCardFliesOutOfSight: Story = {
  tags: ['no-visual'],
  parameters: TWO_BOARDS,
  render: () => (
    <div style={{ display: 'flex', alignItems: 'start', gap: 16, height: 1800 }}>
      <Board name="column" height={300} {...FAR} style={NARROW} />
      <Board name="page" {...FAR} style={NARROW} />
      <Board
        name="row"
        height={300}
        start={{ A: ['a', 'b'], B: ['c'], C: ['d'] }}
        next={{ A: ['b'], B: ['c'], C: ['d', 'a'] }}
        style={NARROW}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const page = document.scrollingElement!;
    for (const name of ['column', 'page', 'row']) {
      const frame = canvas.getByTestId(name);
      const root = rootOf(frame);
      page.scrollTop = 0;
      linkOf(card(root, 'a'))!.focus({ preventScroll: true });
      await settle();
      const before = scrollsOf(card(root, 'a'));
      change(frame);
      await holdSlides(root, 0);
      await settle();
      const [copy] = flying(root) as [HTMLElement];
      await expect(linkOf(card(root, 'a')), name).toHaveFocus();
      await expect(
        scrollsOf(card(root, 'a')).map(([, ...scrolled]) => scrolled),
        `${name}: something has scrolled`,
      ).not.toEqual(before.map(([, ...scrolled]) => scrolled));
      stopAt(slidesIn(root), END);
      await expectSamePlace(box(copy), box(card(root, 'a')), `${name}: as it lands`, 0.5);
      await finish(frame);
      await expectInTheMiddle(root, name);
    }
    page.scrollTop = 0;
  },
};

/**
 * On a page that scrolls smoothly, as an app may ask for, the board still scrolls at once to what
 * it gives the focus to: all of the card is in sight, and it flies to where it is then. The keys
 * move the card to the top of another column, far above the window, and the app puts it back, far
 * below.
 */
export const FocusOnAPageThatScrollsSmoothly: Story = {
  tags: ['no-visual'],
  beforeEach: () => {
    const { style } = document.documentElement;
    style.scrollBehavior = 'smooth';
    return () => {
      style.removeProperty('scroll-behavior');
      document.scrollingElement!.scrollTop = 0;
    };
  },
  render: () => <Board start={{ A: many('a', 30), B: many('b', 3) }} />,
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const link = linkOf(card(root, 'a28'))!;
    link.scrollIntoView({ block: 'center', behavior: 'instant' });
    link.focus({ preventScroll: true });
    await settle();
    for (const [what, move] of [
      ['by the keys', () => userEvent.keyboard(moveKeys('ArrowRight'))],
      ['by the app', () => change(frame)],
    ] as const) {
      const from = document.scrollingElement!.scrollTop;
      await move();
      await holdSlides(root, 0);
      await settle();
      const item = card(root, 'a28');
      await expect(linkOf(item), what).toHaveFocus();
      await expectInTheWindow(item, `${what}: the card`);
      const scrolled = Math.abs(document.scrollingElement!.scrollTop - from);
      await expect(scrolled, `${what}: how far the page has scrolled`).toBeGreaterThan(100);
      const [copy] = flying(root) as [HTMLElement];
      stopAt(slidesIn(root), END);
      await expectSamePlace(box(copy), box(item), `${what}: as it lands`, 0.5);
      await finish(frame);
    }
  },
};

/**
 * On a phone the row of columns has been scrolled away from what has the focus. When that goes, the
 * focus goes to a button of its column, and the row to that column: not back to the one that was in
 * the middle, nor to a strip between the two.
 */
export const FocusBringsItsColumnOnAPhone: Story = {
  tags: ['no-visual'],
  render: () => (
    <Board
      start={{ A: ['a'], B: ['b'], C: ['c'], D: ['d'] }}
      next={{ A: [], B: ['b'], C: ['c'], D: ['d'] }}
      isCollapsible
      style={{ width: 358 }}
    />
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const root = rootOf(frame);
    const button = (name: string) => within(root).getByRole('button', { name });
    const expectBrought = async (from: HTMLElement, act: () => void, to: string) => {
      from.focus({ preventScroll: true });
      column(root, 'D').scrollIntoView({ inline: 'center', block: 'nearest' });
      await settle();
      act();
      await finish(frame);
      await settle();
      await expect(button(to)).toHaveFocus();
      await expectInTheMiddle(root, to);
    };
    const collapse = button('Collapse B');
    await expectBrought(collapse, () => collapse.click(), 'B, 1 card');
    await expectBrought(linkOf(card(root, 'a'))!, () => change(frame), 'Collapse A');
    const strip = button('B, 1 card');
    await expectBrought(strip, () => strip.click(), 'Collapse B');
  },
};

/**
 * Tab right after a card went, while those under it are still far below their places: the focus
 * goes to where the next one stays, in sight, and the column does not scroll to where it is on its
 * way.
 */
export const TabGoesWhereTheCardsStay: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      {['a', 'b', 'c'].map((name) => (
        <Board
          key={name}
          name={name}
          height={420}
          start={{ [name.toUpperCase()]: many(name, 12) }}
          next={{ [name.toUpperCase()]: many(name, 12).slice(1) }}
          tall={{ [`${name}1`]: 160 }}
          isPlain
          style={NARROW}
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('TabGoesWhereTheCardsStay: a key of a real keyboard');
    if (!real) return;
    const own = (title: string) => card(canvas.getByTestId(title[0]!), title);
    const call = (title: string) =>
      within(own(title)).getByRole('button', { name: `Call ${title}` });
    for (const [what, from, keys, title, to] of [
      ['from a card', () => own('a3'), '{Tab}', 'a3', call],
      ['from a control in a card', () => call('b2'), '{Tab}', 'b3', own],
      ['back', () => own('c4'), '{Shift>}{Tab}{/Shift}', 'c3', call],
    ] as const) {
      const frame = canvas.getByTestId(title[0]!);
      from().focus({ preventScroll: true });
      await settle();
      const before = scrollsOf(own(title));
      change(frame);
      await holdSlides(rootOf(frame), 0);
      await real.keyboard(keys);
      await expect(to(title), what).toHaveFocus();
      await expectShown(frame, title, before, what);
    }
  },
};
