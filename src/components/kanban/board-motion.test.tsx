import { act, fireEvent, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import { StrictMode, createElement, createRef, useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations } from '../../../tests/fake-animations';
import { DEAL_COLUMNS, MovingBoard } from '../../../tests/kanban-deals';
import type {
  DealColumn,
  MovingBoardControls,
  MovingBoardProps,
} from '../../../tests/kanban-deals';
import { registerModal } from '../../internal/modal-stack';
import { resetDevWarnings } from '../../internal/warn';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanKey } from './Kanban';
import { BoardMotion } from './board-motion';
import { cardItems, columnSections, listOf, moveMenuOf } from './kanban-dom';
import { layoutSignature, readBoard } from './kanban-structure';
import type { Board } from './kanban-structure';

// Which cards of a board fly to another column, from where to where, and what ends a flight (spec
// phase 10 §3.6). How far the cards of a list slide is in `list-motion.test.tsx`; what is seen of
// it all is in `MotionBoard.stories.tsx`.
//
// jsdom has no layout: the columns are 272px wide and 12px apart from x 0, a collapsed one 44px.
// The body of a column is from y 60 to `bodyBottom`, and its cards are 88px high and 8px apart from
// y 100, or 88px lower under an empty cell. A copy that flies is `flown` of the way.

const COLUMN_WIDTH = 272;
const CARD_HEIGHT = 88;
const CARD_STEP = 96;
const LIST_TOP = 100;

let web: ReturnType<typeof fakeAnimations>;
let showing: Set<Element>;
let bodyBottom: number;
/** The body of a column ends below its cards instead, as on a board that is given no height. */
let hasNoHeight: boolean;
let flown: number;
/** How far the body of the column with this name is scrolled. */
let scrolled: Record<string, number>;

/** How many animations there were before the last change. */
let before: number;

/** What was ever put in motion: what, and how. */
const all = () =>
  web.animate.mock.calls.map(([frames, options], at) => ({
    element: web.animate.mock.contexts[at] as unknown as HTMLElement,
    frames,
    options,
    animation: web.animations[at]!,
  }));
/** What the last change put in motion. */
const ran = () => all().slice(before);

const lengths = (value: unknown) => String(value).split(' ').map(Number.parseFloat);

/** Where a copy is that flies. */
function copyBox(copy: Element): DOMRect {
  const last = all().findLast(({ element }) => element === copy);
  if (!last) return new DOMRect();
  const [[x = 0, y = 0], [toX = 0, toY = 0]] = last.frames.map(({ translate }) =>
    lengths(translate),
  ) as [number[], number[]];
  const width = Number.parseFloat((copy as HTMLElement).style.width);
  return new DOMRect(x + flown * (toX - x), y + flown * (toY - y), width, CARD_HEIGHT);
}

/** Where a column ends, or the row of them, which is as tall as the tallest one. */
function bottomOf(element: Element): number {
  if (!hasNoHeight) return bodyBottom;
  const sections = element.matches('section')
    ? [element]
    : [...element.querySelectorAll('section')];
  const counts = sections.map((one) => one.querySelectorAll('ol > li.flg-kanban-card').length);
  return LIST_TOP + Math.max(...counts) * CARD_STEP;
}

function leftOf(section: Element): number {
  let left = 0;
  for (const sibling of section.parentElement!.children) {
    if (sibling === section) return left;
    left += (sibling.matches('.flg-kanban-strip') ? 44 : COLUMN_WIDTH) + 12;
  }
  return left;
}

const nameOf = (item: Element) => item.querySelector('.flg-kanban-card-title')!.textContent;

beforeEach(() => {
  resetDevWarnings();
  web = fakeAnimations();
  before = 0;
  showing = new Set();
  bodyBottom = 1000;
  hasNoHeight = false;
  flown = 0;
  scrolled = {};
  HTMLElement.prototype.checkVisibility = () => true;
  HTMLElement.prototype.showPopover = function (this: HTMLElement) {
    showing.add(this);
  };
  HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
    showing.delete(this);
  };
  Element.prototype.scrollIntoView = () => {};
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('.flg-kanban, .flg-kanban-scroller'))
      return new DOMRect(0, 0, 2000, bottomOf(this));
    if (this.parentElement?.matches('.flg-kanban-drag')) return copyBox(this);
    const section = this.closest('section.flg-kanban-column');
    if (!section) return new DOMRect();
    const left = leftOf(section);
    if (this === section)
      return new DOMRect(
        left,
        0,
        section.matches('.flg-kanban-strip') ? 44 : COLUMN_WIDTH,
        bottomOf(section),
      );
    if (this.matches('.flg-kanban-column-body')) {
      return new DOMRect(left, 60, COLUMN_WIDTH, bottomOf(section) - 60);
    }
    const cell = section.querySelector('.flg-kanban-empty');
    const title = section.querySelector('.flg-kanban-column-title')?.textContent ?? '';
    const top = LIST_TOP - (scrolled[title] ?? 0);
    if (this === cell) return new DOMRect(left + 10, top, 252, 88);
    const list = section.querySelector('ol.flg-kanban-cards')!;
    const listTop = top + (cell ? 88 : 0);
    if (this === list) return new DOMRect(left + 10, listTop, 252, 400);
    const at = [...list.querySelectorAll(':scope > li.flg-kanban-card')].indexOf(this);
    return at < 0
      ? new DOMRect()
      : new DOMRect(left + 10, listTop + at * CARD_STEP, 252, CARD_HEIGHT);
  });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
  web.remove();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-flg-sliding');
});

// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only. A
// namespace import, so that the missing export is undefined rather than an error on React 18.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

const THEME = {
  '--flg-duration-normal': '300ms',
  '--flg-duration-exit': '180ms',
  '--flg-stagger': '26ms',
  '--flg-ease': 'ease',
  '--flg-ease-spring': 'linear(0, 1.1, 1)',
  '--flg-ease-spring-fade': 'linear(0, 1, 1)',
  '--flg-ease-exit': 'ease-in',
} as CSSProperties;

const N1 = 'Gia hạn hợp đồng 2027';
const root = () => document.querySelector<HTMLElement>('.flg-kanban')!;
/** The cards of the board, without those that only fade. */
const items = () =>
  [...document.querySelectorAll<HTMLElement>('ol > li.flg-kanban-card')].filter(
    (one) => !one.closest('[data-flg-leaving]'),
  );
const item = (name: string) => items().find((one) => nameOf(one) === name)!;
/** The copies that fly, each in a popover of its own. */
const copies = () => [
  ...document.querySelectorAll<HTMLElement>('.flg-kanban-drag[data-flg-leaving] > *'),
];
const landing = () => items().filter((one) => one.hasAttribute('data-landing'));
/** The cards of the lists that are put in motion, and where each starts: what opens has a clip, too. */
const inLists = (property: 'translate' | 'clipPath') =>
  Object.fromEntries(
    ran()
      .filter(({ element, frames: [from] }) => element.closest('ol') && from![property])
      .filter(({ frames: [from] }) => property === 'clipPath' || !from!.clipPath)
      .map(({ element, frames }) => [nameOf(element), frames[0]![property]]),
  );
const slid = () => inLists('translate');
const opened = () => Object.keys(inLists('clipPath')).filter((name) => item(name));
/** The cards that fade where they were. */
const faded = () =>
  [...document.querySelectorAll('[data-flg-shell] li.flg-kanban-card')].map(nameOf);
/** The last flight: from where to where. */
const flight = () => {
  const last = ran().findLast(({ element }) => element.parentElement?.matches('.flg-kanban-drag'));
  return last?.frames.map(({ translate }) => translate);
};

/** No copy is on the page, and every card is seen in its place. */
const nothingLeft = () => {
  expect(document.querySelector('[data-flg-leaving], [data-landing]')).toBeNull();
};

/** Once what moves has begun, which is after the commit and before the page is drawn. */
const begun = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));

function show(props: MovingBoardProps = {}, { theme = THEME, strict = true } = {}) {
  const controls = createRef<MovingBoardControls>();
  const Mode = strict ? StrictMode : ({ children }: { children: ReactNode }) => children;
  const element = (more: MovingBoardProps = {}) => (
    <Mode>
      <div style={theme}>
        <MovingBoard {...props} {...more} controls={controls} />
      </div>
    </Mode>
  );
  const view = render(element());
  return {
    ...view,
    controls: controls.current!,
    again: async (more: MovingBoardProps) => {
      view.rerender(element(more));
      await begun();
    },
    /** What the app changes, in one commit. */
    change: async (what: (app: MovingBoardControls) => void) => {
      before = web.animations.length;
      act(() => what(controls.current!));
      await begun();
    },
  };
}

/** The app moves a card. */
const moveTo = (value: string, column: string, index?: number) => (app: MovingBoardControls) => {
  app.removeCard(value);
  app.addCard(column, { value, title: value === 'n1' ? N1 : value }, index);
};

/** A card of an app with `children` in it, which goes from Prospect to Contact, above another one. */
function OneMoves({ children }: { children: ReactNode }) {
  const [hasMoved, setMoved] = useState(false);
  const one = (
    <KanbanCard key="p1" value="p1" title="p1">
      {children}
    </KanbanCard>
  );
  return (
    <div style={THEME}>
      <button type="button" onClick={() => setMoved(true)}>
        Move
      </button>
      <Kanban aria-label="Board">
        <KanbanColumn value="prospect" title="Prospect">
          {hasMoved ? null : one}
        </KanbanColumn>
        <KanbanColumn value="contact" title="Contact">
          {hasMoved ? one : null}
          <KanbanCard value="c1" title="c1" />
        </KanbanColumn>
      </Kanban>
    </div>
  );
}

const P1 = '10px 100px';
/** The place at `index` of Contact, the second column. */
const contactAt = (index: number) => `294px ${LIST_TOP + index * CARD_STEP}px`;

describe('a card that goes to another column', () => {
  it('flies there as a copy over the board, while the card itself is not seen', async () => {
    const { change } = show();
    await change(moveTo('p1', 'contact'));
    expect(copies()).toHaveLength(1);
    const [copy] = copies();
    expect(nameOf(copy!)).toBe('p1');
    expect(flight()).toEqual([P1, contactAt(2)]);
    expect(copy!.style.width).toBe('252px');
    // It is the card as it lies in its column: not lifted, nor tilted, as the one that is dragged.
    expect(copy).not.toHaveAttribute('data-floating');
    expect(copy).not.toHaveAttribute('data-landing');
    const popover = copy!.parentElement!;
    expect(showing.has(popover)).toBe(true);
    expect(popover.parentElement).toBe(root());
    for (const [name, value] of [
      ['popover', 'manual'],
      ['aria-hidden', 'true'],
      ['inert', ''],
    ] as const) {
      expect(popover).toHaveAttribute(name, value);
    }
    expect(landing()).toEqual([item('p1')]);
    const { options, animation } = ran().find(({ element }) => element === copy)!;
    expect(options).toMatchObject({ duration: 300, easing: 'ease', fill: 'forwards' });

    animation.finish();
    await begun();
    expect(copies()).toEqual([]);
    expect(landing()).toEqual([]);
    expect(document.querySelectorAll('[data-flg-leaving]')).toHaveLength(0);
  });

  it('leaves its column at once, where the others close up, and opens no gap in the new one', async () => {
    const { change } = show();
    await change(moveTo('p1', 'contact', 0));
    expect(slid()).toEqual({ p2: '0px 96px', c1: '0px -96px', c2: '0px -96px' });
    expect(opened()).toEqual([]);
    expect(faded()).toEqual([]);
  });

  it('flies on a board that is only read', async () => {
    function Lanes() {
      const [at, setAt] = useState(0);
      return (
        <div style={THEME}>
          <button type="button" onClick={() => setAt(1)}>
            Move
          </button>
          <Kanban aria-label="Board">
            {['Prospect', 'Contact'].map((title, column) => (
              <KanbanColumn key={title} value={title} title={title}>
                {at === column ? <KanbanCard value="p1" title="p1" /> : null}
              </KanbanColumn>
            ))}
          </Kanban>
        </div>
      );
    }
    render(<Lanes />);
    fireEvent.click(screen.getByText('Move'));
    await begun();
    expect(flight()).toEqual([P1, contactAt(0)]);
    expect(document.querySelectorAll('.flg-kanban-drag')).toHaveLength(1);
  });

  it('flies when the keys move it, and keeps the focus', async () => {
    show();
    act(() => item('p1').focus());
    fireEvent.keyDown(item('p1'), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
    await begun();
    expect(flight()![0]).toBe(P1);
    expect(copies()).toHaveLength(1);
    expect(item('p1')).toHaveFocus();
    expect(landing()).toEqual([item('p1')]);
    // The mark of a card just moved, and the handle of one with the focus, are on it at both ends.
    expect(copies()[0]).toHaveAttribute('data-marked');
    expect(copies()[0]).toHaveAttribute('data-focus');
  });

  it('is told by its key with the type: 1 is not "1"', async () => {
    const lanes: KanbanKey[][] = [[1, 'a'], ['1'], []];
    function Lanes() {
      const [now, setNow] = useState(lanes);
      return (
        <div style={THEME}>
          <button type="button" onClick={() => setNow([[1, 'a'], [], ['1']])}>
            Move
          </button>
          <Kanban aria-label="Board">
            {now.map((cards, at) => (
              <KanbanColumn key={at} value={at} title={`Column ${at}`}>
                {cards.map((key) => (
                  <KanbanCard
                    key={`${typeof key}${key}`}
                    value={key}
                    title={`${typeof key} ${key}`}
                  />
                ))}
              </KanbanColumn>
            ))}
          </Kanban>
        </div>
      );
    }
    render(<Lanes />);
    fireEvent.click(screen.getByText('Move'));
    await begun();
    expect(copies().map(nameOf)).toEqual(['string 1']);
    expect(flight()).toEqual(['294px 100px', '578px 100px']);
  });
});

describe('nothing flies', () => {
  const nothing = () => {
    expect(copies()).toEqual([]);
    expect(landing()).toEqual([]);
  };

  it('at 0ms, where nothing is put in motion, nor anything added', async () => {
    const { change } = show({}, { theme: { ...THEME, '--flg-duration-normal': '0ms' } as never });
    await change(moveTo('p1', 'contact'));
    nothing();
    expect(ran()).toEqual([]);
    expect(document.querySelector('[data-flg-leaving], [data-flg-sliding]')).toBeNull();
  });

  it('when more than 8 cards cross, come or go over the whole board: no card of it moves', async () => {
    const { change } = show();
    await change((app) => {
      for (const value of ['p1', 'p2', 'n2', 'n3', 'n4']) moveTo(value, 'contact')(app);
      for (const value of ['x1', 'x2']) app.addCard('won', { value, title: value });
      app.removeCard('w2');
    });
    // 8 of them: all of it moves.
    expect(copies()).toHaveLength(5);
    expect(opened()).toEqual(['x1', 'x2']);
    await change((app) => {
      for (const value of ['p1', 'p2', 'n2', 'n3', 'n4']) moveTo(value, 'prospect')(app);
      for (const value of ['x3', 'x4', 'x5']) app.addCard('won', { value, title: value });
      app.removeCard('x1');
    });
    nothing();
    expect(ran()).toEqual([]);
  });

  it('to a column that is collapsed, or from one', async () => {
    const { change } = show();
    await change(moveTo('p1', 'lost'));
    nothing();
    expect(slid()).toEqual({ p2: '0px 96px' });
    await change(moveTo('l1', 'prospect', 0));
    nothing();
    expect(opened()).toEqual(['l1']);
  });

  it('to a column that loads, or from one', async () => {
    const { change } = show();
    await change((app) => app.setLoading('contact', true));
    await change(moveTo('p1', 'contact'));
    nothing();
    expect(faded()).toEqual([]);
    await change(moveTo('c1', 'prospect', 0));
    nothing();
    expect(opened()).toEqual(['c1']);
  });

  it('when neither its old place nor its new one is seen', async () => {
    bodyBottom = 190;
    const { change } = show();
    await change(moveTo('p2', 'contact'));
    nothing();
  });

  it('under a dialog that is open, or that still fades: it opens as a new card does', async () => {
    const { change } = show();
    const dialog = document.createElement('dialog');
    const unregister = registerModal({ dialog, host: document.createElement('div') });
    await change(moveTo('p1', 'contact', 0));
    nothing();
    expect(opened()).toEqual(['p1']);
    expect(slid()).toEqual({ p2: '0px 96px', c1: '0px -96px', c2: '0px -96px' });
    unregister();

    const copy = document.createElement('div');
    copy.className = 'flg-dialog';
    copy.setAttribute('data-flg-leaving', '');
    document.body.append(copy);
    await change(moveTo('p2', 'contact', 0));
    nothing();
    expect(opened()).toEqual(['p2']);
    copy.remove();
    await change(moveTo('p2', 'prospect', 0));
    expect(copies()).toHaveLength(1);
  });

  it.each([
    ['a page of its own', <iframe title="Map" />],
    ['a film', <video muted />],
    ['an element of the app, deep in it', <p>{createElement('x-part')}</p>],
  ])('with %s in the card, which a copy would start again: it opens, too', async (_, content) => {
    render(<OneMoves>{content}</OneMoves>);
    before = web.animations.length;
    fireEvent.click(screen.getByText('Move'));
    await begun();
    nothing();
    expect(document.querySelectorAll('iframe, video, x-part')).toHaveLength(1);
    expect(opened()).toEqual(['p1']);
    expect(slid()).toEqual({ c1: '0px -96px' });
  });

  it('but on a board inside the open dialog it does', async () => {
    const { change, container } = show();
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    dialog.append(container);
    const unregister = registerModal({ dialog, host: document.createElement('div') });
    await change(moveTo('p1', 'contact'));
    expect(copies()).toHaveLength(1);
    unregister();
  });

  it('for a card whose value another card has, which the board never moves', async () => {
    const twice: DealColumn[] = [
      { value: 'prospect', title: 'Prospect', cards: [{ value: 'x', title: 'first' }] },
      { value: 'contact', title: 'Contact', cards: [{ value: 'x', title: 'second' }] },
    ];
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Lanes() {
      const [first, setFirst] = useState(true);
      return (
        <div style={THEME}>
          <button type="button" onClick={() => setFirst((now) => !now)}>
            Change
          </button>
          <Kanban aria-label="Board">
            {twice.map(({ value, title, cards }, at) => (
              <KanbanColumn key={value} value={value} title={title}>
                {(at > 0 || first ? cards : []).map((card) => (
                  <KanbanCard key={card.value} value={card.value} title={card.title} />
                ))}
              </KanbanColumn>
            ))}
          </Kanban>
        </div>
      );
    }
    render(<Lanes />);
    // Alone by now, then one of two again.
    for (let change = 0; change < 2; change += 1) {
      fireEvent.click(screen.getByText('Change'));
      await begun();
      nothing();
      expect(ran()).toEqual([]);
    }
  });

  it('while nothing of the layout changes: the board is not even measured', async () => {
    const { change } = show();
    const measured = vi.mocked(Element.prototype.getBoundingClientRect);
    measured.mockClear();
    await change((app) => app.setSummary('contact', '12'));
    expect(measured).not.toHaveBeenCalled();
    expect(ran()).toEqual([]);
  });
});

describe('what is seen of a flight', () => {
  // The body of a column is from y 60 to 190 here: half a card more than the first one.
  beforeEach(() => void (bodyBottom = 190));
  const frames = () => ran().find(({ element }) => element === copies()[0])!.frames;

  it('is cut where its card is, and its shadow is not', async () => {
    const { change } = show();
    scrolled = { 'Tiếp cận': 120 };
    await change(moveTo('p1', 'contact'));
    expect(frames()).toEqual([
      { translate: P1, clipPath: 'inset(-24px)' },
      { translate: '294px 172px', clipPath: 'inset(-24px -24px 70px -24px)' },
    ]);
  });

  it('ends at the edge that is the nearest to a card of which nothing is seen', async () => {
    const { change } = show();
    // Below what is seen of the column, then above it.
    await change(moveTo('p1', 'contact'));
    expect(flight()).toEqual([P1, '294px 102px']);
    scrolled = { 'Đàm phán': 300 };
    await change(moveTo('c1', 'negotiation', 0));
    expect(flight()).toEqual(['294px 100px', '578px 60px']);
  });

  it('begins at the edge that is the nearest to where nothing was seen of its card', async () => {
    const { change } = show();
    await change(moveTo('p2', 'contact', 0));
    expect(flight()).toEqual(['10px 102px', '294px 100px']);
  });

  it('is kept inside what scrolls around the board', async () => {
    const { change, container } = show();
    container.style.overflowY = 'auto';
    vi.spyOn(container, 'scrollHeight', 'get').mockReturnValue(900);
    container.getBoundingClientRect = () => new DOMRect(0, 150, 500, 400);
    await change(moveTo('p1', 'contact', 0));
    expect(frames()).toEqual([
      { translate: P1, clipPath: 'inset(50px -24px -2px -10px)' },
      { translate: '294px 100px', clipPath: 'inset(50px 46px -2px -24px)' },
    ]);
  });
});

describe('a canvas in a card that flies', () => {
  it('is drawn in the copy, at first and in each frame, as the app draws in it only later', async () => {
    const drawImage = vi.fn();
    const pens = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ drawImage } as never);
    const nextFrame = () => act(async () => void (await new Promise(requestAnimationFrame)));
    render(
      <OneMoves>
        <canvas width={60} height={12} />
        {/* One with no size cannot be drawn: the browser throws. */}
        <canvas width={0} />
      </OneMoves>,
    );
    fireEvent.click(screen.getByText('Move'));
    await begun();
    const [real] = item('p1').querySelectorAll('canvas');
    const [copied] = copies()[0]!.querySelectorAll('canvas');
    expect(drawImage).toHaveBeenCalledWith(real, 0, 0);
    expect(new Set(pens.mock.contexts)).toEqual(new Set([copied]));

    drawImage.mockClear();
    // The app gives it another size as it draws.
    real!.width = 80;
    await nextFrame();
    await nextFrame();
    expect(drawImage).toHaveBeenCalledWith(real, 0, 0);
    expect(copied!.width).toBe(80);

    for (const animation of web.animations) animation.finish();
    await begun();
    expect(copies()).toEqual([]);
    drawImage.mockClear();
    await nextFrame();
    await nextFrame();
    expect(drawImage).not.toHaveBeenCalled();
  });
});

describe('a flight under way', () => {
  /** p1 on its way to the end of Contact. */
  const inTheAir = async (props: MovingBoardProps = {}) => {
    const view = show(props);
    await view.change(moveTo('p1', 'contact'));
    expect(copies()).toHaveLength(1);
    return { ...view, first: ran().find(({ element }) => element === copies()[0])!.animation };
  };

  it('goes on from where it is seen when its card is moved again', async () => {
    const { change, first } = await inTheAir();
    flown = 0.5;
    await change(moveTo('p1', 'negotiation', 0));
    expect(first.cancel).toHaveBeenCalled();
    expect(copies()).toHaveLength(1);
    expect(flight()).toEqual(['152px 196px', '578px 100px']);
    expect(landing()).toEqual([item('p1')]);

    // Within its column too: there it does not slide as well.
    flown = 0.5;
    await change((app) => app.addCard('negotiation', { value: 'x', title: 'x' }, 0));
    expect(copies()).toHaveLength(1);
    expect(flight()).toEqual(['365px 148px', '578px 196px']);
    const slide = ran().find(({ element }) => element === item('p1'));
    expect(slide!.animation.cancel).toHaveBeenCalled();
  });

  it('goes on as it was when its card stays where it is', async () => {
    const { change, first } = await inTheAir();
    flown = 0.5;
    await change((app) => app.removeCard('n4'));
    await change((app) => app.addCard('contact', { value: 'x', title: 'x' }));
    expect(first.cancel).not.toHaveBeenCalled();
    expect(copies()).toHaveLength(1);
    expect(flight()).toBeUndefined();
    expect(landing()).toEqual([item('p1')]);
  });

  it('goes beside that of another card', async () => {
    const { change, first } = await inTheAir();
    await change(moveTo('n2', 'contact'));
    expect(first.cancel).not.toHaveBeenCalled();
    expect(copies().map(nameOf)).toEqual(['p1', 'n2']);
    first.finish();
    await begun();
    expect(copies().map(nameOf)).toEqual(['n2']);
    expect(landing()).toEqual([item('n2')]);
  });

  it('ends at once at a press, before the app hears of it; what slides goes on', async () => {
    const heard = vi.fn(() => nothingLeft());
    await inTheAir({ onPointerDown: heard });
    fireEvent.pointerDown(root(), { button: 0 });
    expect(heard).toHaveBeenCalledOnce();
    expect(heard).toHaveReturned();
    nothingLeft();
    const slide = ran().find(({ element }) => element === item('p2'))!;
    expect(slide.animation.cancel).not.toHaveBeenCalled();
  });

  it.each<[string, (app: MovingBoardControls) => void]>([
    ['its card is deleted', (app) => app.removeCard('p1')],
    ['its column loads', (app) => app.setLoading('contact', true)],
    ['its card goes into a collapsed column', moveTo('p1', 'lost')],
    [
      'the board shows other data',
      (app) => {
        for (let at = 0; at < 9; at += 1) app.addCard('won', { value: `x${at}`, title: 'x' });
      },
    ],
  ])('ends when %s', async (_, what) => {
    const { change } = await inTheAir();
    await change(what);
    expect(copies()).toEqual([]);
    expect(document.querySelector('[data-landing]')).toBeNull();
  });

  it('ends when its column is collapsed, or the board goes', async () => {
    const columns = DEAL_COLUMNS.map((column) => ({ ...column, collapsible: true }));
    const { change, unmount } = await inTheAir({ columns });
    fireEvent.click(screen.getByRole('button', { name: /Collapse.*Tiếp cận/ }));
    await begun();
    nothingLeft();
    await change(moveTo('n2', 'prospect'));
    const { animation } = ran().find(({ element }) => element === copies()[0])!;
    unmount();
    expect(animation.cancel).toHaveBeenCalled();
    nothingLeft();
  });

  it.skipIf(Activity === undefined)('ends when an Activity hides the board', async () => {
    const Hideable = Activity!;
    const controls = createRef<MovingBoardControls>();
    const page = (mode: 'hidden' | 'visible') => (
      <div style={THEME}>
        <Hideable mode={mode}>
          <MovingBoard controls={controls} />
        </Hideable>
      </div>
    );
    const { rerender } = render(page('visible'));
    act(() => moveTo('p1', 'contact')(controls.current!));
    await begun();
    expect(copies()).toHaveLength(1);
    rerender(page('hidden'));
    await begun();
    nothingLeft();
    rerender(page('visible'));
    await begun();
    nothingLeft();
  });

  it('goes on when the board stops moving cards', async () => {
    function Lanes() {
      const [step, setStep] = useState(0);
      return (
        <div style={THEME}>
          <button type="button" onClick={() => setStep((now) => now + 1)}>
            Next
          </button>
          <Kanban aria-label="Board" onCardMove={step < 2 ? () => {} : undefined}>
            {['Prospect', 'Contact'].map((title, column) => (
              <KanbanColumn key={title} value={title} title={title}>
                {Math.min(step, 1) === column ? <KanbanCard value="p1" title="p1" /> : null}
              </KanbanColumn>
            ))}
          </Kanban>
        </div>
      );
    }
    render(<Lanes />);
    fireEvent.click(screen.getByText('Next'));
    await begun();
    fireEvent.click(screen.getByText('Next'));
    await begun();
    expect(root()).not.toHaveAttribute('data-movable');
    expect(copies()).toHaveLength(1);
    const { animation } = ran().findLast(({ element }) => element === copies()[0])!;
    animation.finish();
    await begun();
    nothingLeft();
  });

  it('takes the mark of a card just moved that comes, or goes, while it flies', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    show();
    act(() => item('p1').focus());
    fireEvent.keyDown(item('p1'), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(copies()[0]).toHaveAttribute('data-marked');
    await act(() => vi.advanceTimersByTimeAsync(1100));
    expect(item('p1')).not.toHaveAttribute('data-moved');
    expect(copies()[0]).not.toHaveAttribute('data-marked');
    vi.useRealTimers();
  });
});

describe('the other cards', () => {
  it('fade where they were and close up when one is deleted, and open for one that is new', async () => {
    const { change } = show();
    await change((app) => app.removeCard('n2'));
    expect(faded()).toEqual(['n2']);
    expect(slid()).toMatchObject({ n3: '0px 96px', n4: '0px 96px' });
    await change((app) => app.addCard('contact', { value: 'x', title: 'x' }, 1));
    expect(opened()).toEqual(['x']);
    expect(slid()).toEqual({ c2: '0px -96px' });
  });

  it('fade where they were too when the cell of an empty column comes in their place', async () => {
    const { change } = show();
    await change((app) => {
      app.removeCard('p1');
      app.removeCard('p2');
    });
    const gone = [...document.querySelectorAll<HTMLElement>('[data-flg-shell] li.flg-kanban-card')];
    expect(gone.map(nameOf)).toEqual(['p1', 'p2']);
    // Within a copy of the list, which is 88px lower by now.
    expect(gone.map(({ style }) => style.top)).toEqual(['-88px', '8px']);
  });

  it('come in one after another once their column has loaded, but for the one that flies there', async () => {
    const columns = DEAL_COLUMNS.map((column) =>
      column.value === 'contact' ? { ...column, loading: true } : column,
    );
    const { change } = show({ columns });
    await change((app) => {
      app.setLoading('contact', false);
      moveTo('p1', 'contact', 1)(app);
    });
    const come = ran().filter(
      ({ element, frames }) => element.closest('ol') && frames[0]!.opacity === 0,
    );
    expect(come.map(({ element, options }) => [nameOf(element), options.delay])).toEqual([
      ['c1', 0],
      ['c2', 26],
    ]);
    expect(copies().map(nameOf)).toEqual(['p1']);
  });

  it('never move more than 60 at once, of those that are seen', async () => {
    bodyBottom = 10_000;
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(10_000);
    const cards = (lane: string) =>
      Array.from({ length: 40 }, (_, at) => ({ value: `${lane}${at}`, title: `${lane}${at}` }));
    const columns = ['a', 'b', 'c'].map((lane) => ({
      value: lane,
      title: lane,
      cards: cards(lane),
    }));
    const { change } = show({ columns });
    await change((app) => {
      moveTo('a0', 'c')(app);
      app.removeCard('b0');
    });
    expect(copies()).toHaveLength(1);
    expect(Object.keys(slid()).filter((name) => item(name))).toHaveLength(59);
  });

  it('move beside a column that loads, or has loaded, however many cards that is', async () => {
    const many = Array.from({ length: 12 }, (_, at) => `x${at}`);
    const lane = (name: string, cards: string[], loading?: boolean) => (
      <KanbanColumn key={name} value={name} title={name} loading={loading}>
        {cards.map((one) => (
          <KanbanCard key={one} value={one} title={one} />
        ))}
      </KanbanColumn>
    );
    const board = (isLoading: boolean, first: string[]) => (
      <div style={THEME}>
        <Kanban aria-label="Board">
          {lane('A', first)}
          {lane('B', isLoading ? [] : many, isLoading)}
        </Kanban>
      </div>
    );
    const { rerender } = render(board(true, ['a', 'b']));
    rerender(board(false, ['b']));
    await begun();
    expect(faded()).toEqual(['a']);
    expect(slid()).toMatchObject({ b: '0px 96px' });
    expect(ran().map(({ element }) => nameOf(element))).toContain('x0');
    before = web.animations.length;
    rerender(board(true, ['c', 'b']));
    await begun();
    expect(opened()).toEqual(['c']);
    expect(slid()).toMatchObject({ b: '0px -96px' });
  });

  it('do not use up those 60 for cards that are out of sight', async () => {
    bodyBottom = 10_000;
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(10_000);
    const columns = ['a', 'b', 'c'].map((lane) => ({
      value: lane,
      title: lane,
      cards: Array.from({ length: 40 }, (_, at) => ({
        value: `${lane}${at}`,
        title: `${lane}${at}`,
      })),
    }));
    scrolled.a = 20_000;
    const { change } = show({ columns });
    await change((app) => ['a0', 'b0', 'c0'].forEach((name) => app.removeCard(name)));
    const seen = Object.keys(slid()).filter((name) => item(name) && !name.startsWith('a'));
    expect(seen).toHaveLength(60);
  });

  it('go to their places before an arrow key looks for the card beside one', async () => {
    const { change } = show();
    act(() => item('c1').focus());
    await change(moveTo('p1', 'contact', 0));
    expect(slid()).toMatchObject({ c1: '0px -96px' });
    fireEvent.keyDown(item('c1'), { key: 'ArrowDown' });
    expect(item('c2')).toHaveFocus();
    for (const { element, animation } of ran()) {
      if (element.closest('ol')) expect(animation.cancel).toHaveBeenCalled();
    }
    expect(copies()).toEqual([]);
  });

  it.each([
    ['a card', () => item('n2').querySelector('a')!, {}],
    ['a card, going back', () => item('n2').querySelector('a')!, { shiftKey: true }],
    ['a control of the app in a card', () => screen.getByText('Gọi'), {}],
    ['one, going back', () => screen.getByText('Gọi'), { shiftKey: true }],
    ['the strip of a column', () => screen.getByRole('button', { name: /^Chốt thua/ }), {}],
  ])('go to their places before Tab leaves %s', async (_, from, held) => {
    const { change } = show();
    act(() => from().focus());
    await change(moveTo('p1', 'negotiation', 0));
    expect(slid()).toMatchObject({ n3: '0px -96px' });
    expect(copies()).toHaveLength(1);
    // The browser moves the focus, and scrolls to where it finds it: the board cancels nothing.
    expect(fireEvent.keyDown(from(), { key: 'Tab', ...held })).toBe(true);
    for (const { element, animation } of ran()) {
      if (element.closest('ol')) expect(animation.cancel).toHaveBeenCalled();
    }
    expect(copies()).toEqual([]);
  });
});

describe('changes that come close together', () => {
  /** Columns whose app answers a change of its own in a layout effect, before the page is drawn. */
  async function showAnswered(start: string[][], next: string[][], answer: string[][]) {
    function Lanes() {
      const [lanes, setLanes] = useState(start);
      useLayoutEffect(() => {
        if (lanes === next) setLanes(answer);
      }, [lanes]);
      return (
        <div style={THEME}>
          <button type="button" onClick={() => setLanes(next)}>
            Move
          </button>
          <Kanban aria-label="Board">
            {lanes.map((cards, at) => (
              <KanbanColumn key={at} value={at} title={`Column ${at}`}>
                {cards.map((key) => (
                  <KanbanCard key={key} value={key} title={key} />
                ))}
              </KanbanColumn>
            ))}
          </Kanban>
        </div>
      );
    }
    render(<Lanes />);
    fireEvent.click(screen.getByText('Move'));
    await begun();
  }

  it('move the cards once, from where they were seen before the first', async () => {
    // `a` has just gone, and comes back elsewhere.
    await showAnswered(
      [['a', 'b'], ['c'], ['d']],
      [['b'], ['c'], ['d']],
      [['b'], ['a', 'c'], ['d']],
    );
    expect(copies().map(nameOf)).toEqual(['a']);
    expect(flight()).toEqual([P1, '294px 100px']);
    expect(slid()).toEqual({ b: '0px 96px', c: '0px -96px' });
    expect(faded()).toEqual([]);
    expect(opened()).toEqual([]);
  });

  it('let a card that leaves in the second fly from where it was seen, too', async () => {
    // `a` has just gone, which puts `b` in its place before the page is drawn.
    await showAnswered([['a', 'b'], ['c'], ['d']], [['b'], ['c'], ['d']], [[], ['b', 'c'], ['d']]);
    expect(copies().map(nameOf)).toEqual(['b']);
    expect(flight()).toEqual([`10px ${LIST_TOP + CARD_STEP}px`, contactAt(0)]);
    expect(faded()).toEqual(['a']);
  });

  it('let it fly from there also where the column ended below, as tall as its cards', async () => {
    hasNoHeight = true;
    await showAnswered(
      [['a', 'b', 'c'], ['d'], []],
      [['b', 'c'], ['d'], []],
      [['b'], ['c', 'd'], []],
    );
    expect(copies().map(nameOf)).toEqual(['c']);
    expect(flight()).toEqual([`10px ${LIST_TOP + 2 * CARD_STEP}px`, contactAt(0)]);
    // Nor is it cut: all of it was seen.
    const [from] = ran().findLast(({ element }) => element === copies()[0])!.frames;
    expect(from).not.toHaveProperty('clipPath');
  });

  it('move none when more than 8 cards cross, come or go in all of them together', async () => {
    const some = (name: string) => Array.from({ length: 5 }, (_, at) => `${name}${at}`);
    await showAnswered(
      [['a'], ['b']],
      [['a'], [...some('x'), 'b']],
      [some('y'), [...some('x'), 'a']],
    );
    expect(ran()).toEqual([]);
    nothingLeft();
  });
});

describe('beside a drag', () => {
  const POINTER = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' };
  const at = (x: number, y: number) => ({ clientX: x, clientY: y });
  const pressOn = (name: string, x: number, y: number) =>
    fireEvent.pointerDown(item(name), { ...POINTER, buttons: 1, ...at(x, y) });
  const moveOn = (x: number, y: number) =>
    fireEvent.pointerMove(document, { ...POINTER, buttons: 1, ...at(x, y) });
  const letGo = (x: number, y: number) =>
    fireEvent.pointerUp(document, { ...POINTER, buttons: 0, ...at(x, y) });
  /** The card that the drag holds up, or lets fly home. */
  const floating = () => document.querySelector<HTMLElement>('[data-floating]');
  /** What moves but for the card of the drag. */
  const others = () => ran().filter(({ element }) => element !== floating());
  /** Takes p1 to the top of Contact and lets it go there. */
  const dropOnContact = async () => {
    pressOn('p1', 40, 120);
    moveOn(60, 120);
    moveOn(320, 101);
    before = web.animations.length;
    letGo(320, 101);
    await begun();
  };

  it('a drop moves no card but the one that was dropped, also when the app answers late', async () => {
    let answer = () => {};
    show({ answer: (apply) => void (answer = apply) });
    await dropOnContact();
    act(() => answer());
    await begun();
    expect(item('p1').closest('section')).toHaveAccessibleName(/Tiếp cận/);
    expect(floating()).not.toBeNull();
    expect(copies()).toEqual([]);
    expect(others()).toEqual([]);

    ran()
      .findLast(({ element }) => element === floating())!
      .animation.finish();
    await begun();
    expect(floating()).toBeNull();
  });

  it('a move that the app makes after the card has flown home flies', async () => {
    const { change } = show();
    await dropOnContact();
    expect(copies()).toEqual([]);
    expect(others()).toEqual([]);
    ran().at(-1)!.animation.finish();
    await begun();
    await change(moveTo('p1', 'prospect', 0));
    expect(flight()).toEqual(['294px 100px', P1]);
  });

  it('nothing moves while a card is dragged, nor in the change that ends the drag quietly', async () => {
    const { change } = show();
    pressOn('p1', 40, 120);
    moveOn(60, 120);
    await change(moveTo('n2', 'contact'));
    expect(ran()).toEqual([]);
    expect(floating()).not.toBeNull();
    await change((app) => app.removeCard('p1'));
    expect(floating()).toBeNull();
    expect(ran()).toEqual([]);
    expect(faded()).toEqual([]);
  });

  it('puts the cards in their places as a drag starts, which holds its card where it was drawn', async () => {
    const { change } = show();
    await change((app) => app.removeCard('p1'));
    const [slide] = ran().filter(({ element }) => element === item('p2'));
    // Half way: drawn 48px below its place until it is put there.
    vi.spyOn(item('p2'), 'getBoundingClientRect').mockImplementation(() => {
      const isThere = slide!.animation.cancel.mock.calls.length > 0;
      return new DOMRect(10, isThere ? 100 : 148, 252, CARD_HEIGHT);
    });
    pressOn('p2', 30, 160);
    expect(slide!.animation.cancel).not.toHaveBeenCalled();
    moveOn(36, 160);
    expect(slide!.animation.cancel).toHaveBeenCalled();
    // It has come along by the 6px of the pointer, from where it was drawn.
    expect(floating()!.style.getPropertyValue('translate')).toBe('16px 148px');
  });

  it.each(['p1', 'p2'])('ends a flight that began after the press on %s', async (pressed) => {
    const { change } = show();
    pressOn(pressed, 40, 120);
    await change(moveTo('p1', 'contact'));
    expect(copies()).toHaveLength(1);
    moveOn(60, 120);
    // The one that is held up is a copy of the card as it is seen.
    expect(nameOf(floating()!)).toBe(pressed);
    expect(floating()).not.toHaveAttribute('data-landing');
    expect(copies()).toEqual([]);
    expect(landing()).toEqual([]);
  });

  it('asks again whether the board is free by the time that the cards would move', async () => {
    const { controls } = show();
    pressOn('p2', 40, 220);
    act(() => moveTo('p1', 'contact')(controls));
    // The drag starts before they have moved: with a move of the pointer that had waited.
    moveOn(60, 220);
    expect(floating()).not.toBeNull();
    before = web.animations.length;
    await begun();
    expect(ran()).toEqual([]);
    nothingLeft();
  });
});

describe('what only fades on the board', () => {
  it('is not taken for a part of it', async () => {
    const { change } = show();
    await change((app) => app.removeCard('p1'));
    expect(faded()).toEqual(['p1']);
    const [prospect] = columnSections(root());
    expect(cardItems(prospect!)).toEqual([item('p2')]);
    expect(listOf(prospect!)!.querySelectorAll('.flg-kanban-slot')).toHaveLength(1);
    // The copy of a move menu, as of a board that stopped moving cards and does so again: it comes
    // before the new menu there.
    const menu = moveMenuOf(root())!;
    const copy = menu.cloneNode() as HTMLElement;
    copy.setAttribute('data-flg-leaving', '');
    root().prepend(copy);
    expect(moveMenuOf(root())).toBe(menu);
    copy.remove();
  });
});

describe('the focus, while a card that had it fades', () => {
  const press = (name: string) => act(() => item(name).querySelector('a')?.focus());
  const link = (name: string) => item(name).querySelector('a');

  it('goes to the card in its place when it is deleted', async () => {
    const { change } = show();
    press('n2');
    await change((app) => app.removeCard('n2'));
    expect(faded()).toEqual(['n2']);
    expect(link('n3')).toHaveFocus();
    // That card goes as well, while the first one still fades.
    await change((app) => app.removeCard('n3'));
    expect(faded().sort()).toEqual(['n2', 'n3']);
    expect(link('n4')).toHaveFocus();
  });

  it('goes there from a control of the app in it', async () => {
    const { change } = show();
    act(() => screen.getByRole('button', { name: 'Gọi' }).focus());
    await change((app) => app.removeCard('n2'));
    expect(faded()).toEqual(['n2']);
    expect(link('n3')).toHaveFocus();
  });

  it('goes there from its open move menu', async () => {
    const { change } = show();
    act(() => item('p1').focus());
    fireEvent.keyDown(item('p1'), { key: 'F10', shiftKey: true });
    await begun();
    expect(moveMenuOf(root())!.contains(document.activeElement)).toBe(true);
    await change((app) => app.removeCard('p1'));
    expect(faded()).toEqual(['p1']);
    expect(item('p2')).toHaveFocus();
  });

  it('goes to the column when it was the last one there', async () => {
    const { change } = show({
      columns: [{ ...DEAL_COLUMNS[0]!, cards: [{ value: 'p1', title: 'p1' }] }],
    });
    act(() => item('p1').focus());
    await change((app) => app.removeCard('p1'));
    expect(faded()).toEqual(['p1']);
    expect(columnSections(root())[0]).toHaveFocus();
  });
});

describe('columns that come, go and change places', () => {
  const lanes = (...names: string[]) => names.map((name) => name.split(' '));
  /** A board of the columns that its steps say: the name of each, then those of its cards. */
  async function showSteps(...steps: string[][][]) {
    const board = (step: string[][]) => (
      <div style={THEME}>
        <Kanban aria-label="Board">
          {step.map(([name, ...cards]) => (
            <KanbanColumn key={name} value={name!} title={name!}>
              {cards.map((one) => (
                <KanbanCard key={one} value={one} title={one} />
              ))}
            </KanbanColumn>
          ))}
        </Kanban>
      </div>
    );
    const { rerender } = render(board(steps[0]!));
    for (const step of steps.slice(1)) {
      before = web.animations.length;
      rerender(board(step));
      await begun();
    }
  }

  it('take their cards along, which move in no other way', async () => {
    await showSteps(lanes('A a b', 'B c', 'C d'), lanes('C d', 'A a b', 'B c'));
    expect(ran()).toEqual([]);
    nothingLeft();
  });

  it('let a card fly out of one that goes, and into one that comes', async () => {
    await showSteps(lanes('A a b', 'B c'), lanes('B c', 'C b'));
    // `a` is gone with its column: nothing is left there for it to fade in.
    expect(copies().map(nameOf)).toEqual(['b']);
    expect(flight()).toEqual(['10px 196px', '294px 100px']);
    expect(faded()).toEqual([]);
    expect(slid()).toEqual({});
  });
});

it('the cards move once the board has given its focus, also when a dialog closes with the move', async () => {
  // A page under a modal dialog takes no focus.
  let isInert = false;
  const focus = HTMLElement.prototype.focus;
  const focused = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
    if (isInert) return;
    focused(nameOf(this));
    focus.call(this);
  });
  /**
   * What the dialog does as it closes, in the layout effects that come after those of the board.
   */
  function Dialog({ isOpen }: { isOpen: boolean }) {
    useLayoutEffect(() => {
      isInert = isOpen;
    }, [isOpen]);
    return null;
  }
  function Asking() {
    const [isOpen, setOpen] = useState(false);
    const [answer, setAnswer] = useState<() => void>();
    return (
      <div style={THEME}>
        <MovingBoard
          answer={(apply) => {
            setAnswer(() => apply);
            setOpen(true);
          }}
        />
        <button
          type="button"
          onClick={() => {
            answer!();
            setOpen(false);
          }}
        >
          Move
        </button>
        <Dialog isOpen={isOpen} />
      </div>
    );
  }
  render(<Asking />);
  act(() => item('p1').focus());
  fireEvent.keyDown(item('p1'), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
  expect(isInert).toBe(true);
  focused.mockClear();
  fireEvent.click(screen.getByText('Move'));
  await begun();
  expect(focused.mock.calls).toEqual([['p1']]);
  expect(item('p1')).toHaveFocus();
  expect(copies().map(nameOf)).toEqual(['p1']);
  expect(web.animate.mock.invocationCallOrder[0]).toBeGreaterThan(
    focused.mock.invocationCallOrder[0]!,
  );
});

it('the cards stay when the board is busy by the time that they would move', async () => {
  let isBusy = false;
  const board = (...lanes: string[][]) =>
    readBoard(
      lanes.map((cards, at) => (
        <KanbanColumn key={at} value={at} title={`Column ${at}`}>
          {cards.map((one) => (
            <KanbanCard key={one} value={one} title={one} />
          ))}
        </KanbanColumn>
      )),
      () => {},
    );
  const view = (now: Board) => (
    <div className="flg-kanban" style={THEME}>
      <BoardMotion board={now} when={layoutSignature(now)} root={root} busy={() => isBusy}>
        <div className="flg-kanban-scroller">
          {now.columns.map(({ reactKey, cards }) => (
            <section key={reactKey} className="flg-kanban-column">
              <div className="flg-kanban-column-body">
                <ol className="flg-kanban-cards">
                  {cards.map(({ key }) => (
                    <li key={key} className="flg-kanban-card">
                      <span className="flg-kanban-card-title">{key}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ))}
        </div>
      </BoardMotion>
    </div>
  );
  const { rerender } = render(view(board(['a', 'b'], ['c'])));
  rerender(view(board(['b'], ['c', 'a'])));
  await begun();
  expect(copies().map(nameOf)).toEqual(['a']);
  before = web.animations.length;
  rerender(view(board(['b', 'a'], ['c'])));
  isBusy = true;
  await begun();
  expect(ran()).toEqual([]);
  nothingLeft();
});
