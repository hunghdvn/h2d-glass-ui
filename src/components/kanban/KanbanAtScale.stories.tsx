// The stories of Kanban at scale: a board of 500 cards, how fast it draws and moves (spec §3.12),
// and two drags where the page is what scrolls (spec §3.4 "Tự cuộn"), on a board of 38. They share
// the `title` of Kanban.stories.tsx, so their ids stay those of one set of stories.
//
// One harness, `PerfBench`, serves the plays and a bench run outside the repo: its buttons, its
// box and its result are a DOM API (`data-bench`), and a play that sees `bench` does nothing, so
// the bench measures a cold page. The three stories render the same harness.
//
// KanbanPerf500 runs in solid mode through its story globals: a headless browser in CI has no GPU
// (see the story). Story globals win over the globals of the URL, so `&globals=simulate:none`
// cannot bring its glass back. A bench that measures the glass opens
// `components-kanban--kanban-full-column-target` with `&args=bench:!true;layout:<box|page|shell>`
// instead: that story has no story globals, renders the same harness and returns at once on
// `bench`, which also gives it the 500 cards. For the numbers in solid mode, it adds
// `&globals=simulate:solid` to that address.

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { DemoPage, PAGE_RULES } from '../../../.storybook/app-shell-demo';
import { kanbanDecorators, kanbanParameters } from '../../../.storybook/kanban-deals';
import {
  HELD,
  atSize,
  dropAt,
  frameUntil,
  landed,
  letGo,
  lifted,
  pressHeld,
  slotPoint,
} from '../../../.storybook/kanban-drag';
import type { Point } from '../../../.storybook/kanban-drag';
import {
  WAIT,
  all,
  bodyOf,
  box,
  column,
  middleX,
  rootOf,
} from '../../../.storybook/kanban-queries';
import { onPlatform } from '../../../.storybook/platform';
import { realUserEventFor, settled } from '../../../.storybook/real-input';
import { afterLayout } from '../../../.storybook/viewport';
import { dealCard, useDealCards } from '../../docs/pipeline-example/cards';
import { INITIAL_DEALS } from '../../docs/pipeline-example/deals';
import type { Deal } from '../../docs/pipeline-example/deals';
import { KANBAN_LABELS } from '../../docs/pipeline-example/labels';
import { Button } from '../button/Button';
import { Kanban, KanbanColumn } from './Kanban';
import type { KanbanCardMove, KanbanKey } from './Kanban';

type PerfLayout = 'box' | 'page' | 'shell';

interface PerfStoryArgs {
  /** A bench drives the page: the play does nothing. */
  bench: boolean;
  layout: PerfLayout;
}

const meta = {
  title: 'Components/Kanban',
  decorators: kanbanDecorators,
  parameters: kanbanParameters,
  argTypes: {
    bench: { control: 'boolean' },
    layout: { control: 'select', options: ['box', 'page', 'shell'] },
  },
} satisfies Meta<PerfStoryArgs>;

export default meta;
type Story = StoryObj<PerfStoryArgs>;

// ---------------------------------------------------------------------------------------------------
// The board of 500 cards (spec §3.12): eight columns, the cards of the deals of Examples/Pipeline.

const PERF_SIZES = [200, 100, 60, 50, 40, 30, 15, 5] as const;

/**
 * The cards of the plays where the page scrolls. They check where a drag goes and not how fast, so
 * they need a first column much longer than the second one, on a page a few windows tall, and no
 * more. The Linux WebKit of CI draws in software, the shadows of the cards above all: with 500 cards
 * one frame after a drop took it more than 3 s, and a play came near its limit of 30 s.
 */
const PAGE_SIZES = [24, 6, 2, 2, 1, 1, 1, 1] as const;

const PERF_TITLES = [
  'Tiềm năng',
  'Tiếp cận',
  'Đánh giá',
  'Demo',
  'Báo giá',
  'Đàm phán',
  'Ký hợp đồng',
  'Chốt thắng',
] as const;

/** The deals of the example that are not lost, p1 … w2: what the cards say, in turn. */
const BASES = INITIAL_DEALS.filter((deal) => deal.stage !== 'lost');

/** Columns of `sizes` deals: `d<n>` is the deal number `n`, counted across the columns. */
function manyDeals(sizes: readonly number[]): Deal[][] {
  let n = 0;
  return sizes.map((size) =>
    Array.from({ length: size }, () => {
      const base = BASES[n % BASES.length]!;
      const deal: Deal = { ...base, id: `d${n}`, title: `${base.title} ${n + 1}` };
      n += 1;
      return deal;
    }),
  );
}

/** The title of `d0`, the card that the bench moves with the keys. */
const FIRST_TITLE = `${BASES[0]!.title} 1`;

/** The index of the column `c<i>`. */
const laneOf = (key: KanbanKey) => Number(String(key).slice(1));

/**
 * A move, applied by index to the whole list: a new outer array and new arrays for the two columns
 * that change; every other column and every deal keep their objects (spec §3.12).
 */
function applyMove(lanes: readonly Deal[][], { from, to }: KanbanCardMove): Deal[][] {
  const source = laneOf(from.column);
  const target = laneOf(to.column);
  const next = lanes.slice();
  const left = lanes[source]!.slice();
  const [deal] = left.splice(from.index, 1);
  next[source] = left;
  const into = source === target ? left : lanes[target]!.slice();
  into.splice(to.index, 0, deal!);
  next[target] = into;
  return next;
}

/** One function for every render, so that the cache of `useDealCards` is never built again. */
const OPEN_NOTHING = () => {};

/** A new element for each card at each render: the bench with the box "Giữ phần tử thẻ" off. */
const freshCard = (deal: Deal) => dealCard(deal, { current: false, onOpen: OPEN_NOTHING });

/**
 * What the bench measured; `ms` for a mount or a move, the rest for a drag. `targets` are the
 * columns that were the target of the drag in one frame or more, in the order they first were;
 * `rowScroll` is the furthest the row of columns scrolled sideways during the drag, in px, from
 * where it was at the press.
 */
interface PerfResult {
  kind: 'mount' | 'move' | 'drag';
  ms?: number;
  p95?: number;
  max?: number;
  frames?: number;
  over33?: number;
  longTasks?: number[];
  targets?: string[];
  rowScroll?: number;
}

/** What the app of the bench hears. */
const perfMoves = fn();

const round = (ms: number) => Math.round(ms * 10) / 10;

/**
 * Calls `done` with the time once the next frame is drawn: a message posted from the frame's
 * callback arrives after that frame.
 */
function afterNextFrame(done: (at: number) => void) {
  requestAnimationFrame(() => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      done(performance.now());
    };
    channel.port2.postMessage(null);
  });
}

/** How long the drag of the bench runs, in ms, when the engine draws frames often enough. */
const DRAG_MS = 4000;

/** The longest the drag rests at its right stop, in ms, when frames are few (see `driveDrag`). */
const STOP_CAP_MS = 3000;

/** Sends a pointer event of the pointer `HELD`, a mouse with its button down, at `point`. */
function sendPointer(target: EventTarget, type: string, point: Point) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: HELD,
      isPrimary: true,
      pointerType: 'mouse',
      button: 0,
      buttons: 1,
      clientX: point.x,
      clientY: point.y,
    }),
  );
}

/**
 * A drag of `ms` across the row of columns, which it scrolls sideways (spec §3.12): at 1280px it
 * reaches c5 in Chromium and c4 in Firefox and WebKit, not every column. One move a frame. The
 * third card with a handle of the first column is pressed; `x` goes from the middle of that column
 * to 8px inside the right edge of the row of columns in 1.5 s, rests 0.5 s, goes back to 8px inside
 * its left edge in 1.5 s and rests 0.5 s, so the row scrolls each way; `y` goes up and down once a
 * second between 60px below the top of what is seen of the first column's body and 8px above its
 * bottom, so a body or the page scrolls. Then the browser takes the pointer back and the card
 * lands. The frames are timed, and the long tasks where the engine reports them.
 *
 * Each frame notes which column is the target (`data-drop="target"`) and how far the row has
 * scrolled since the press. The row scrolls a step a frame while the pointer is near its edge, so
 * the rest at the right stop goes on past 0.5 s until 3 frames have put the pointer there (by
 * `STOP_CAP_MS` at the stop at most), and `x` comes back that much later: the row scrolls, and a
 * column past its edge is reached, at a few frames a second too. At 60 frames a second it rests
 * 0.5 s, as before.
 */
async function driveDrag(root: HTMLElement, ms: number): Promise<PerfResult> {
  const sections = all(root, ':scope > .flg-kanban-scroller > section.flg-kanban-column');
  const first = sections[0]!;
  const pressed = all(first, 'li.flg-kanban-card').filter(
    (item) => item.querySelector(':scope > button.flg-kanban-handle') !== null,
  )[2]!;
  const scroller = root.querySelector<HTMLElement>('.flg-kanban-scroller')!;
  const row = box(scroller);
  const body = box(bodyOf(first));
  const left = Math.max(row.left, 0) + 8;
  const right = Math.min(row.right, window.innerWidth) - 8;
  const top = Math.max(body.top, 0) + 60;
  const bottom = Math.min(body.bottom, window.innerHeight) - 8;
  const start = middleX(first);
  /** `x` at `t` on the path as planned, with a rest of 0.5 s at the right stop. */
  const xAt = (t: number) =>
    t < 1500
      ? start + ((right - start) * t) / 1500
      : t < 2000
        ? right
        : t < 3500
          ? right + ((left - right) * (t - 2000)) / 1500
          : left;
  const yAt = (t: number) => {
    const phase = (t % 1000) / 1000;
    return top + (bottom - top) * (1 - Math.abs(2 * phase - 1));
  };

  const longTasks: number[] = [];
  const observer = PerformanceObserver.supportedEntryTypes.includes('longtask')
    ? new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.push(round(entry.duration));
      })
    : null;
  observer?.observe({ type: 'longtask' });
  const rowAt = scroller.scrollLeft;
  const held = pressHeld(pressed);
  const stamps: number[] = [];
  const targets = new Set<string>();
  let rowScroll = 0;
  // The rest at the right stop: the frames that have put the pointer there; `due`, the time of the
  // first frame from 2000 ms on, when it was planned to end; and `late`, how much later than `due`
  // it did end, which delays the rest of `x` (`null` while it lasts). `y` keeps its beat.
  let atStop = 0;
  let due: number | null = null;
  let late: number | null = null;
  await new Promise<void>((resolve) => {
    const frame = (now: number) => {
      stamps.push(now);
      const target = sections.findIndex((section) => section.dataset.drop === 'target');
      if (target >= 0) targets.add(`c${target}`);
      rowScroll = Math.max(rowScroll, scroller.scrollLeft - rowAt);
      const t = now - stamps[0]!;
      if (late === null && t >= 2000) {
        due ??= t;
        if (atStop >= 3 || t >= 1500 + STOP_CAP_MS) late = t - due;
      }
      if (late !== null && t - late >= ms) {
        resolve();
        return;
      }
      const resting = late === null && t >= 1500;
      if (resting) atStop += 1;
      const x = resting ? right : xAt(t - (late ?? 0));
      sendPointer(document, 'pointermove', { x, y: yAt(t) });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  held.cancel();
  await landed(root);
  if (observer) {
    for (const entry of observer.takeRecords()) longTasks.push(round(entry.duration));
    observer.disconnect();
  }

  const gaps = stamps.slice(1).map((at, i) => at - stamps[i]!);
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    kind: 'drag',
    p95: round(sorted[Math.floor(0.95 * sorted.length)] ?? 0),
    max: round(sorted.at(-1) ?? 0),
    frames: gaps.length,
    over33: gaps.filter((gap) => gap > 33.4).length,
    longTasks,
    targets: [...targets],
    rowScroll: round(rowScroll),
  };
}

/**
 * The bench: a board of `sizes` cards, shown by "mount", and its app, which moves a card by index.
 * `t0` is taken just before the state changes ("mount") or when the app hears `onCardMove`
 * ("move": `Ctrl+Shift+→` on `d0`, then `←`, so the data come back); `t1` once the first frame
 * after the commit is drawn. Each result is written straight into the `output`, never through
 * state, so that writing it renders nothing. The board starts unmounted.
 *
 * `box`: the board in a `main` 640px tall, whose columns and row scroll. `page`: a board with no
 * height on the page. `shell`: a board with no height in the `main` of an AppShell, where the
 * document scrolls under the sticky header.
 */
function PerfBench({ layout, sizes }: { layout: PerfLayout; sizes: readonly number[] }) {
  const [mounted, setMounted] = useState(false);
  const [lanes, setLanes] = useState(() => manyDeals(sizes));
  const count = sizes.reduce((sum, size) => sum + size, 0);
  const [keep, setKeep] = useState(true);
  const keptCard = useDealCards(null, OPEN_NOTHING);
  const cardOf = keep ? keptCard : freshCard;
  const boardRef = useRef<HTMLDivElement>(null);
  const outputRef = useRef<HTMLOutputElement>(null);
  const pending = useRef<{ kind: 'mount' | 'move'; t0: number } | null>(null);
  // The keys move `d0` to the right, then back.
  const back = useRef(false);

  const show = (result: PerfResult | null) => {
    if (outputRef.current) outputRef.current.value = result ? JSON.stringify(result) : '';
  };

  useLayoutEffect(() => {
    const measured = pending.current;
    if (measured === null) return;
    pending.current = null;
    afterNextFrame((t1) => show({ kind: measured.kind, ms: round(t1 - measured.t0) }));
  });

  const onCardMove = (move: KanbanCardMove) => {
    const t0 = performance.now();
    perfMoves(move);
    pending.current = { kind: 'move', t0 };
    setLanes((current) => applyMove(current, move));
  };

  const toggle = () => {
    show(null);
    const next = !mounted;
    pending.current = next ? { kind: 'mount', t0: performance.now() } : null;
    setMounted(next);
  };

  // `Control` and not `⌘`: the story says it runs away from Apple systems, as the bench does.
  const moveByKeys = () => {
    show(null);
    const root = boardRef.current;
    const point = root
      ? all(root, '.flg-kanban-card-title').find((title) => title.textContent === FIRST_TITLE)
      : undefined;
    if (!point) return;
    point.focus({ preventScroll: true });
    const key = back.current ? 'ArrowLeft' : 'ArrowRight';
    back.current = !back.current;
    point.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        code: key,
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
  };

  const drag = () => {
    show(null);
    const root = boardRef.current;
    if (root) void driveDrag(root, DRAG_MS).then(show);
  };

  const controls = (
    <nav
      aria-label="Phép đo"
      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}
    >
      <Button
        size="sm"
        variant="secondary"
        data-bench="mount"
        aria-pressed={mounted}
        onClick={toggle}
      >
        Bảng {count} thẻ
      </Button>
      <Button
        size="sm"
        variant="secondary"
        data-bench="move"
        disabled={!mounted}
        onClick={moveByKeys}
      >
        Dời thẻ
      </Button>
      <Button size="sm" variant="secondary" data-bench="drag" disabled={!mounted} onClick={drag}>
        Kéo 4 giây
      </Button>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <input
          type="checkbox"
          data-bench="cache"
          checked={keep}
          onChange={(event) => setKeep(event.target.checked)}
        />
        Giữ phần tử thẻ
      </label>
      <output ref={outputRef} data-bench-result="" style={{ fontSize: 12 }} />
    </nav>
  );

  const board = mounted ? (
    <Kanban
      ref={boardRef}
      aria-label={`Pipeline ${count} thẻ`}
      locale="vi-VN"
      labels={KANBAN_LABELS}
      onCardMove={onCardMove}
    >
      {lanes.map((deals, i) => (
        <KanbanColumn key={`c${i}`} value={`c${i}`} title={PERF_TITLES[i]}>
          {deals.map(cardOf)}
        </KanbanColumn>
      ))}
    </Kanban>
  ) : null;

  if (layout === 'shell') {
    return (
      <DemoPage footer={false}>
        {controls}
        <div style={{ padding: '12px 8px 36px' }}>{board}</div>
      </DemoPage>
    );
  }
  const frame: ReactNode =
    layout === 'box' ? (
      <main style={{ boxSizing: 'border-box', height: 640, padding: '12px 24px 36px' }}>
        {board}
      </main>
    ) : (
      <main style={{ padding: '12px 24px 36px' }}>{board}</main>
    );
  return (
    <>
      <div style={{ padding: '12px 24px 0' }}>{controls}</div>
      {frame}
    </>
  );
}

/** 500 cards for a bench and for KanbanPerf500, the one play on a board in a box. */
const renderBench = ({ bench, layout }: PerfStoryArgs) => {
  const sizes = bench || layout === 'box' ? PERF_SIZES : PAGE_SIZES;
  return <PerfBench key={sizes === PERF_SIZES ? '500' : 'page'} layout={layout} sizes={sizes} />;
};

// ---------------------------------------------------------------------------------------------------
// What the plays share.

const benchOf = (canvas: HTMLElement, name: string) =>
  canvas.querySelector<HTMLElement>(`[data-bench="${name}"]`)!;

function resultOf(canvas: HTMLElement): PerfResult | null {
  const text = canvas.querySelector('output[data-bench-result]')?.textContent ?? '';
  return text === '' ? null : (JSON.parse(text) as PerfResult);
}

/**
 * Presses a button of the bench as a mouse does: a `pointerdown`, then the click. The press also
 * ends the wait of the board for the click that the release of a drop makes (use-pointer-drag.ts),
 * which a drop the play lets go of never sends; without it the board would stop this click.
 */
function press(button: HTMLElement) {
  button.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
      button: 0,
      buttons: 1,
    }),
  );
  button.click();
}

/** Presses a button of the bench and waits for its result. */
async function pressBench(
  canvas: HTMLElement,
  name: 'mount' | 'move' | 'drag',
  timeout = 10_000,
): Promise<PerfResult> {
  press(benchOf(canvas, name));
  return waitFor(
    () => {
      const result = resultOf(canvas);
      expect(result?.kind).toBe(name);
      return result!;
    },
    { timeout },
  );
}

/** Presses "mount" again, and waits until the board has gone. */
async function unmount(canvas: HTMLElement) {
  press(benchOf(canvas, 'mount'));
  await waitFor(() => expect(canvas.querySelector('.flg-kanban')).toBeNull(), WAIT);
  await afterLayout();
}

/**
 * The end of each play: the board goes, so that axe checks the page of the bench alone. Axe over
 * 500 cards takes 5–7 s a story, which would bring the Linux WebKit of CI, 2–3 times slower, to its
 * limit of 30 s a story; the 37 other stories of Kanban check the markup of the same parts.
 */
const offForAxe = unmount;

/** The engine of a run in Vitest, or null outside it (the Storybook UI). */
async function engineOf(): Promise<string | null> {
  if (!(globalThis as { __vitest_browser__?: boolean }).__vitest_browser__) return null;
  const { server } = await import('vitest/browser');
  return server.browser;
}

const median = (values: readonly number[]) =>
  [...values].sort((a, b) => a - b)[values.length >> 1]!;

const cardsOf = (section: Element) => all(section, 'li.flg-kanban-card');

/** The cards of `section` that move: a signed one is locked and has no handle. */
const movableOf = (section: Element) =>
  cardsOf(section).filter((item) => item.querySelector(':scope > button.flg-kanban-handle'));

/** The key of a card of the bench, `d<n>`: its title ends with `n + 1`. */
const keyOf = (item: Element | undefined) => {
  if (!item) return null;
  const title = item.querySelector('.flg-kanban-card-title')?.textContent ?? '';
  return `d${Number(/(\d+)$/.exec(title)![1]) - 1}`;
};

/** Waits until `scroller` has kept its place for three frames in a row. */
async function standsStill(scroller: Element, what: string) {
  const reads: number[] = [];
  await frameUntil(() => {
    reads.push(scroller.scrollTop);
    const [a, b, c] = reads.slice(-3);
    return c !== undefined && a === b && b === c;
  }, what);
}

/**
 * The card just after the active slot of `section`: the slot stands at the top of that card in a
 * column the dragged card is not from (spec §3.4 "Khe").
 */
function afterSlot(section: HTMLElement) {
  const slot = section.querySelector<HTMLElement>('li.flg-kanban-slot')!;
  const top = Number.parseFloat(slot.style.top);
  const items = cardsOf(section);
  const index = items.findIndex((item) => Math.abs(item.offsetTop - top) <= 0.5);
  return { slot, index, items };
}

/** That the box of `inner` is inside `outer` from top to bottom (±0.5px). */
async function inside(inner: Element, outer: { top: number; bottom: number }, what: string) {
  const { top, bottom } = box(inner);
  await expect(top, `the top of ${what}`).toBeGreaterThanOrEqual(outer.top - 0.5);
  await expect(bottom, `the bottom of ${what}`).toBeLessThanOrEqual(outer.bottom + 0.5);
}

// ---------------------------------------------------------------------------------------------------
// The stories.

/**
 * The limits of KanbanPerf500 in CI: five times what a good run there took on 2026-12-25 (a median
 * mount of 351 ms and a median move of 72 ms, frames of 33.4 ms at the 95th percentile, 202 frames).
 * The first limits, three times the budgets or less, measured the runner: one a third slower gave
 * 83.4 ms for a limit of 50, with the same board.
 */
const CI_LIMITS = { mount: 1750, move: 360, p95: 170, frames: 40 };

/**
 * How fast a board of 500 cards draws and moves (spec §3.12), in a window of 1280 × 720, on the
 * board in a box 640px tall: three mounts, three moves with the keys while the elements of the
 * cards that did not change are kept (as the example does), and a drag of 4 seconds across the row,
 * which it scrolls sideways: at 1280px it reaches c5 in Chromium and c4 in Firefox and WebKit, not
 * every column. The console says every number, in every engine.
 *
 * In solid mode, for the whole play: a headless browser has no GPU, so the `backdrop-filter` of the
 * columns is drawn in software, and the times of the frames would measure that rasteriser rather
 * than the board (a drag at a 95th percentile of 67–83 ms with the glass, 17 ms without it, in
 * Chromium). What the glass costs is measured by the bench of the PR, in a browser with a GPU,
 * on KanbanFullColumnTarget (the head of this file says why not here).
 *
 * Chromium alone, the engine of the budgets of spec §3.12, checks the limits of CI (`CI_LIMITS`),
 * which only a gross slowdown exceeds: the unit tests count what the board renders and measures
 * during a drag, on a machine of any speed. Firefox and WebKit only say their numbers: this is the
 * development build, headless, where Firefox draws at 30 Hz and is slow across the row, and WebKit
 * (on Windows, and 2–3 times slower again on the Linux of CI) draws about 10 frames a second while
 * any card of 500 is held. Every engine checks that the drag went its way: it began over its own column, reached
 * one past the edge of the row at 1280 (from "Báo giá" on), and scrolled the row; and that it moved
 * nothing. The drag rests at its right stop until three frames have put the pointer there, so the
 * row scrolls and a column past its edge is reached at a few frames a second too (`driveDrag`); the
 * first column needs a frame or two in the 0.2 s the pointer starts over it. Outside Vitest the
 * play only says the numbers.
 */
export const KanbanPerf500: Story = {
  tags: ['no-visual'],
  args: { bench: false, layout: 'box' },
  globals: { simulate: 'solid' },
  parameters: { stage: 'page' },
  beforeEach: [onPlatform('other'), letGo],
  render: renderBench,
  play: async ({ args, canvasElement }) => {
    if (args.bench) return;
    perfMoves.mockClear();
    const engine = await engineOf();
    const stage =
      canvasElement.closest<HTMLElement>('.flg-stage') ??
      canvasElement.querySelector<HTMLElement>('.flg-stage')!;
    await expect(stage, 'the play runs in solid mode').toHaveAttribute(
      'data-flg-simulate',
      'solid',
    );
    await atSize(1280, 720, async () => {
      const mounts: number[] = [];
      for (let time = 0; time < 3; time += 1) {
        mounts.push((await pressBench(canvasElement, 'mount')).ms!);
        await unmount(canvasElement);
      }
      await pressBench(canvasElement, 'mount');
      const glass = getComputedStyle(column(rootOf(canvasElement), 'Tiềm năng'));
      await expect(glass.getPropertyValue('backdrop-filter'), 'the glass of a column').toBe('none');
      await afterLayout();
      const moves: number[] = [];
      for (let time = 0; time < 3; time += 1) {
        moves.push((await pressBench(canvasElement, 'move')).ms!);
        await afterLayout();
      }
      const keyMoves = perfMoves.mock.calls.length;
      const drag = await pressBench(canvasElement, 'drag', DRAG_MS + STOP_CAP_MS + 8000);
      console.info(
        `KanbanPerf500 ${engine ?? 'outside Vitest'}: mount ${mounts.join(', ')} ms, ` +
          `move ${moves.join(', ')} ms, drag p95 ${drag.p95} max ${drag.max} ms ` +
          `frames ${drag.frames} over 33.4 ms ${drag.over33} ` +
          `long tasks ${drag.longTasks!.length > 0 ? drag.longTasks!.join(', ') : 'none'}, ` +
          `targets ${drag.targets!.join(' ')}, row scrolled ${drag.rowScroll} px`,
      );
      if (engine !== null) {
        const targets = drag.targets!.join(', ');
        await expect(drag.targets, `the drag began over its column (${targets})`).toContain('c0');
        await expect(
          drag.targets!.some((key) => ['c4', 'c5', 'c6', 'c7'].includes(key)),
          `the drag reached a column past the edge of the row (${targets})`,
        ).toBe(true);
        await expect(drag.rowScroll, 'the row scrolled under the drag').toBeGreaterThan(0);
        await expect(keyMoves, 'the moves of the keys').toBe(3);
        await expect(perfMoves, 'the drag moves nothing').toHaveBeenCalledTimes(3);
        if (engine === 'chromium') {
          await expect(median(mounts), `the mounts ${mounts.join(', ')} ms`).toBeLessThanOrEqual(
            CI_LIMITS.mount,
          );
          await expect(median(moves), `the moves ${moves.join(', ')} ms`).toBeLessThanOrEqual(
            CI_LIMITS.move,
          );
          await expect(
            drag.p95,
            'the frames of the drag at the 95th percentile',
          ).toBeLessThanOrEqual(CI_LIMITS.p95);
          await expect(drag.frames, 'the frames of the drag').toBeGreaterThan(CI_LIMITS.frames);
        }
      }
      await offForAxe(canvasElement);
    });
  },
};

/**
 * A drop onto the fullest column of a board with no height, while the page scrolls (spec §3.4
 * "Tự cuộn", "Chỗ cho thẻ"), in a window of 1280 × 720, with the end of "Tiếp cận" near the top of
 * the window. A real drop of its last card that moves onto "Tiềm năng", in the middle of the
 * window, puts it there. Then a held drag at the bottom of the window over "Tiềm năng" scrolls the
 * page, and only the page: the row and the bodies of the columns stay put. Back in the middle of
 * the window, the slot is there, inside the window and the body; the card after it is moved down
 * for it, and the last card of the column, moved down too, stays inside the body, as the room the
 * drag gives the column holds it. The drop puts the card at the slot. Then the board goes, and
 * axe checks the page of the bench (`offForAxe`).
 */
export const KanbanFullColumnTarget: Story = {
  tags: ['no-visual'],
  args: { bench: false, layout: 'page' },
  parameters: { stage: 'page' },
  beforeEach: [letGo],
  render: renderBench,
  play: async ({ args, canvasElement }) => {
    if (args.bench) return;
    perfMoves.mockClear();
    const page = document.scrollingElement as HTMLElement;
    const real = await realUserEventFor('KanbanFullColumnTarget: the real drop onto "Tiềm năng"');
    try {
      await atSize(1280, 720, async () => {
        await pressBench(canvasElement, 'mount');
        const root = rootOf(canvasElement);
        const prospect = column(root, 'Tiềm năng');
        const contact = column(root, 'Tiếp cận');
        const prospectBody = bodyOf(prospect);
        page.scrollTop += box(cardsOf(contact).at(-1)!).top - 200;
        await afterLayout();

        if (real) {
          const item = movableOf(contact).at(-1)!;
          const card = keyOf(item);
          const from = cardsOf(contact).indexOf(item);
          const keys = cardsOf(prospect).map(keyOf);
          const j = cardsOf(prospect).findIndex((each) => box(each).top > window.innerHeight / 2);
          await dropAt(real, item, prospect, slotPoint(prospect, j));
          await waitFor(
            () =>
              expect(perfMoves).toHaveBeenLastCalledWith({
                card,
                from: { column: 'c1', index: from },
                to: { column: 'c0', index: j, after: keys[j - 1], before: keys[j] },
              }),
            WAIT,
          );
          await landed(root);
          await waitFor(() => expect(keyOf(cardsOf(prospect)[j])).toBe(card), WAIT);
        }

        // A held drag at the bottom of the window, over "Tiềm năng": the page scrolls, alone.
        const item = movableOf(contact).at(-1)!;
        const card = keyOf(item);
        const from = cardsOf(contact).indexOf(item);
        const height = item.offsetHeight;
        const row = root.querySelector<HTMLElement>('.flg-kanban-scroller')!;
        const bodies = all(root, '.flg-kanban-column-body');
        const rowAt = row.scrollLeft;
        const pageAt = page.scrollTop;
        const drag = pressHeld(item);
        await drag.to({ x: middleX(prospect), y: window.innerHeight - 8 });
        await lifted(root);
        const sideways: number[] = [];
        const scrolledBodies = new Set<number>();
        await frameUntil(
          () => {
            sideways.push(row.scrollLeft);
            bodies.forEach((body, i) => {
              if (body.scrollTop !== 0) scrolledBodies.add(i);
            });
            return page.scrollTop - pageAt > 200;
          },
          'the page scrolls 200px down',
          15_000,
        );
        await expect(new Set(sideways), 'the row keeps its place').toEqual(new Set([rowAt]));
        await expect([...scrolledBodies], 'no body of a column scrolls').toEqual([]);

        // Back in the middle of the window: the slot, the card after it, the end of the column.
        await drag.to({ x: middleX(prospect), y: window.innerHeight / 2 });
        await standsStill(page, 'the page stops');
        // The slot slides to its place, and the cards to their shifts.
        await settled(prospect);
        await expect(prospect).toHaveAttribute('data-drop', 'target');
        const { slot, index: k, items } = afterSlot(prospect);
        await expect(slot).toHaveAttribute('data-active');
        await inside(slot, { top: 0, bottom: window.innerHeight }, 'the slot in the window');
        await inside(slot, box(prospectBody), 'the slot in the body');
        await expect(k, 'a card after the slot').toBeGreaterThan(0);
        await expect(items[k]!.style.getPropertyValue('--flg-kanban-shift')).toBe(
          `${height + 8}px`,
        );
        await expect(items[k - 1]!.style.getPropertyValue('--flg-kanban-shift')).toBe('');
        const keys = items.map(keyOf);
        await waitFor(
          () => inside(items.at(-1)!, box(prospectBody), 'the last card of "Tiềm năng"'),
          WAIT,
        );

        drag.up();
        await waitFor(
          () =>
            expect(perfMoves).toHaveBeenLastCalledWith({
              card,
              from: { column: 'c1', index: from },
              to: { column: 'c0', index: k, after: keys[k - 1], before: keys[k] },
            }),
          WAIT,
        );
        await landed(root);
        await waitFor(() => expect(keyOf(cardsOf(prospect)[k])).toBe(card), WAIT);
        await offForAxe(canvasElement);
      });
    } finally {
      page.scrollTop = 0;
    }
  },
};

/**
 * A drag on a board in the `main` of an AppShell (spec §3.4 "Tự cuộn"), in a window of
 * 1280 × 720. The `main` is not a box that scrolls: the document scrolls under the sticky header.
 * A card of "Tiếp cận" held at the bottom of the window over "Tiềm năng" scrolls the page, and
 * neither the `main` nor the sidebar, and the header stays at the top; held over the header, in
 * the top 40px of the window, it scrolls the page back. Back in the middle of the window, the slot
 * is below the header and inside the window, and the drop puts the card at the slot. Then the
 * board goes (`offForAxe`), and axe checks the shell with the rules of a page.
 */
export const KanbanInAppShell: Story = {
  tags: ['no-visual'],
  args: { bench: false, layout: 'shell' },
  parameters: { stage: 'page', a11y: { config: { rules: PAGE_RULES } } },
  beforeEach: [letGo],
  render: renderBench,
  play: async ({ args, canvasElement }) => {
    if (args.bench) return;
    perfMoves.mockClear();
    const page = document.scrollingElement as HTMLElement;
    try {
      await atSize(1280, 720, async () => {
        await pressBench(canvasElement, 'mount');
        const root = rootOf(canvasElement);
        const main = canvasElement.querySelector<HTMLElement>('.flg-app-shell-main')!;
        const header = canvasElement.querySelector<HTMLElement>('.flg-app-shell-header')!;
        const sidebar = canvasElement.querySelector<HTMLElement>('.flg-app-shell-sidebar-body')!;
        await expect(getComputedStyle(main).overflowY, 'the main is no scroller').toBe('visible');
        const prospect = column(root, 'Tiềm năng');
        const contact = column(root, 'Tiếp cận');
        page.scrollTop += box(cardsOf(contact)[0]!).top - 300;
        await afterLayout();

        const item = movableOf(contact)[0]!;
        const card = keyOf(item);
        const from = cardsOf(contact).indexOf(item);
        const sidebarAt = sidebar.scrollTop;
        const pageAt = page.scrollTop;
        const drag = pressHeld(item);
        await drag.to({ x: middleX(prospect), y: window.innerHeight - 8 });
        await lifted(root);
        await frameUntil(
          () => page.scrollTop - pageAt > 200,
          'the page scrolls 200px down',
          15_000,
        );
        await expect(main.scrollTop).toBe(0);
        await expect(sidebar.scrollTop).toBe(sidebarAt);
        await expect(box(header).top, 'the header stays at the top').toBe(0);

        // Over the header, in the top 40px of the window: the page scrolls back.
        const down = page.scrollTop;
        await drag.to({ x: middleX(prospect), y: 20 });
        await frameUntil(
          () => down - page.scrollTop > 100,
          'the page scrolls 100px back up',
          15_000,
        );

        await drag.to({ x: middleX(prospect), y: window.innerHeight / 2 });
        await standsStill(page, 'the page stops');
        // The slot slides to its place, and the cards to their shifts.
        await settled(prospect);
        await expect(prospect).toHaveAttribute('data-drop', 'target');
        const { slot, index: k, items } = afterSlot(prospect);
        await expect(slot).toHaveAttribute('data-active');
        await inside(
          slot,
          { top: box(header).bottom, bottom: window.innerHeight },
          'the slot below the header',
        );
        await expect(k, 'a card after the slot').toBeGreaterThan(0);
        const keys = items.map(keyOf);

        drag.up();
        await waitFor(
          () =>
            expect(perfMoves).toHaveBeenLastCalledWith({
              card,
              from: { column: 'c1', index: from },
              to: { column: 'c0', index: k, after: keys[k - 1], before: keys[k] },
            }),
          WAIT,
        );
        await landed(root);
        await waitFor(() => expect(keyOf(cardsOf(prospect)[k])).toBe(card), WAIT);
        await offForAxe(canvasElement);
      });
    } finally {
      page.scrollTop = 0;
    }
  },
};
