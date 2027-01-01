import { act, fireEvent, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import { createRef, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEAL_COLUMNS, MovingBoard } from '../../../tests/kanban-deals';
import type { DealColumn, MovingBoardControls } from '../../../tests/kanban-deals';
import { TABBABLE_KIND_ATTRIBUTES } from '../../internal/focus';
import { resetDevWarnings } from '../../internal/warn';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanCanMove, KanbanCardLinkProps, KanbanProps } from './Kanban';
import { W_CAN_MOVE_THROWS } from './kanban-move';
import { defaultKanbanLabels } from './labels';

// Dragging a card with a pointer (spec §3.4, §3.7, §3.12): what starts a drag, what it measures
// and when, what it writes to the DOM while the pointer moves, every way it ends, and the floating
// card. jsdom has no layout: the board is laid out below by hand (columns 272px wide 12px apart
// from x 0, a collapsed strip 44px wide, the list of each column at y 100, cards 88px tall 8px
// apart). It has no Popover API either: the popovers show and hide by the stand-ins below. What
// needs a layout engine or a real pointer (the looks, a trusted drag, auto-scroll) is proven in the
// stories.
//
// `item(name)` finds the first card with that title: the copy in the floating card comes later in
// the document, after the row of columns.

// The animation frames of a drag (its coalesced moves, a measure that waits a frame), run by hand.
let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
const runFrames = () => {
  const due = [...frames.values()];
  frames.clear();
  act(() => due.forEach((callback) => callback(0)));
};

let showing: Set<Element>;
/** How far the page has scrolled the board up. */
let pageScroll: number;
let sheet: HTMLStyleElement;

const COLUMN_WIDTH = 272;
const STRIP_WIDTH = 44;
const COLUMN_GAP = 12;
const BOARD_BOTTOM = 1000;
const BODY_TOP = 60;
const LIST_TOP = 100;
const CARD_HEIGHT = 88;
const CARD_STEP = 96;
const HEAD_HEIGHT = 55;
const EMPTY_HEIGHT = 88;

const box = (left: number, top: number, right: number, bottom: number) =>
  ({
    left,
    top,
    right,
    bottom,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    toJSON: () => ({}),
  }) as DOMRect;

/** The left and right of a column or strip: the row lays them out from x 0, 12px apart. */
function spanOf(section: Element): [number, number] {
  let left = 0;
  for (const sibling of Array.from(section.parentElement!.children)) {
    const width = sibling.classList.contains('flg-kanban-strip') ? STRIP_WIDTH : COLUMN_WIDTH;
    if (sibling === section) return [left, left + width];
    left += width + COLUMN_GAP;
  }
  return [0, 0];
}
const cardIndex = (li: Element) =>
  Array.from(li.parentElement!.children)
    .filter((child) => child.matches('li.flg-kanban-card'))
    .indexOf(li);
/** The offset of a list in its body: after the empty cell, when the column has one. */
const listOffset = (list: Element) =>
  list.previousElementSibling?.matches('.flg-kanban-empty') ? 4 + EMPTY_HEIGHT : 4;

beforeEach(() => {
  resetDevWarnings();
  vi.restoreAllMocks();
  frames = new Map();
  nextFrame = 1;
  showing = new Set();
  pageScroll = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(nextFrame, callback);
    return nextFrame++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  HTMLElement.prototype.showPopover = function showPopover(this: HTMLElement) {
    showing.add(this);
  };
  HTMLElement.prototype.hidePopover = function hidePopover(this: HTMLElement) {
    showing.delete(this);
  };
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':popover-open' ? showing.has(this) : matches.call(this, selector);
  });
  Element.prototype.scrollIntoView = () => {};
  sheet = document.createElement('style');
  sheet.textContent = '.flg-kanban-cards { row-gap: 8px }';
  document.head.append(sheet);

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const y = -pageScroll;
    if (this.matches('.flg-kanban, .flg-kanban-scroller')) return box(0, y, 2000, BOARD_BOTTOM + y);
    const section = this.closest('section.flg-kanban-column');
    if (!section) return box(0, 0, 0, 0);
    const [left, right] = spanOf(section);
    if (this === section) return box(left, y, right, BOARD_BOTTOM + y);
    const body = section.querySelector<HTMLElement>(':scope > .flg-kanban-column-body');
    if (this === body) return box(left, BODY_TOP + y, right, BOARD_BOTTOM + y);
    const scrolled = body?.scrollTop ?? 0;
    if (this.matches('ol.flg-kanban-cards')) {
      const top = LIST_TOP + listOffset(this) - 4 + y - scrolled;
      return box(left + 10, top, right - 10, top + 400);
    }
    if (this.matches('li.flg-kanban-card')) {
      const top = LIST_TOP + y - scrolled + cardIndex(this) * CARD_STEP;
      return box(left + 10, top, right - 10, top + CARD_HEIGHT);
    }
    return box(0, 0, 0, 0);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('li.flg-kanban-card')) return cardIndex(this) * CARD_STEP;
    if (this.matches('ol.flg-kanban-cards')) return listOffset(this);
    if (this.matches('.flg-kanban-empty')) return 4;
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('li.flg-kanban-card')) return CARD_HEIGHT;
    if (this.matches('.flg-kanban-column-head')) return HEAD_HEIGHT;
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.matches('li.flg-kanban-card') ? COLUMN_WIDTH - 20 : 0;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  sheet.remove();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-flg-kanban-cursor');
});

// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only. A
// namespace import, so that the missing export is undefined rather than an error on React 18.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

const N1 = 'Gia hạn hợp đồng 2027';
const noMove = () => {};
const root = () => document.querySelector<HTMLElement>('.flg-kanban')!;
const popoverOf = (board: HTMLElement = root()) =>
  board.querySelector<HTMLElement>(':scope > .flg-kanban-drag')!;
const item = (name: string, scope: ParentNode = document) =>
  [...scope.querySelectorAll<HTMLElement>('li.flg-kanban-card')].find(
    (li) => li.querySelector('.flg-kanban-card-title')?.textContent === name,
  )!;
const handleOf = (li: HTMLElement) => li.querySelector<HTMLElement>(':scope > .flg-kanban-handle')!;
const link = (name: string) => screen.getByRole('link', { name });
const region = (name: string) => screen.getByRole('region', { name });
const slotOf = (section: HTMLElement) =>
  section.querySelector<HTMLElement>(':scope > .flg-kanban-column-body > ol > li.flg-kanban-slot')!;
const labelOf = (section: HTMLElement) =>
  section.querySelector<HTMLElement>(':scope > .flg-kanban-refusal > .flg-kanban-refusal-label')!;
const shift = (li: HTMLElement) => li.style.getPropertyValue('--flg-kanban-shift');
const cursor = () => document.documentElement.getAttribute('data-flg-kanban-cursor');
const live = () => root().querySelector(':scope > [aria-live="polite"]')!.textContent;
const activeSlots = () => [...document.querySelectorAll('li.flg-kanban-slot[data-active]')];
/** Lets the live region take the sentence, which it sets a task after it clears. */
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));

const POINTER = { pointerId: 1, isPrimary: true, button: 0 };
type Kind = 'mouse' | 'pen' | 'touch';
/** A press as a browser sends it: `pointerdown`, then (not for a finger) `mousedown`. */
const press = (target: Element, x: number, y: number, pointerType: Kind = 'mouse') => {
  fireEvent.pointerDown(target, { ...POINTER, pointerType, buttons: 1, clientX: x, clientY: y });
  if (pointerType !== 'touch') fireEvent.mouseDown(target, { button: 0, clientX: x, clientY: y });
};
const move = (x: number, y: number, pointerType: Kind = 'mouse') =>
  fireEvent.pointerMove(document, { ...POINTER, pointerType, buttons: 1, clientX: x, clientY: y });
const release = (x: number, y: number, pointerType: Kind = 'mouse') =>
  fireEvent.pointerUp(document, { ...POINTER, pointerType, buttons: 0, clientX: x, clientY: y });

/**
 * Presses the card named `name` 22px from its left and 20px from its top (on its head, or on `on`),
 * and moves the pointer 5px to the right, past the threshold. The middle of the floating card is
 * then 76px above the pointer, in the coordinates of a list at y 100.
 */
function lift(name: string, on?: Element, pointerType: Kind = 'mouse') {
  const li = item(name);
  const { left, top } = li.getBoundingClientRect();
  const at = { x: left + 22, y: top + 20 };
  press(on ?? li.querySelector('.flg-kanban-card-head')!, at.x, at.y, pointerType);
  move(at.x + 5, at.y, pointerType);
  return at;
}
/** Moves the pointer to (`x`, `y`), runs the frame, and lets go there. */
function dropOn(x: number, y: number) {
  move(x, y);
  runFrames();
  release(x, y);
}

// Where the pointer is over each column, and the y that puts the floating card (held 20px below its
// top) before the first card of a list, between the first and the second, and after the second.
const PROSPECT = 100;
const CONTACT = 300;
const NEGOTIATION = 600;
const WON = 900;
const LOST = 1150;
const AFTER_LAST = 1500;
const BEFORE_FIRST = 110;
const BETWEEN = 166;
const AFTER_SECOND = 260;

/** The deal columns with a link on every card, so that a `renderLink` counts every card render. */
const LINKED: readonly DealColumn[] = DEAL_COLUMNS.map((column) => ({
  ...column,
  cards: column.cards.map((card) => ({ ...card, href: `#deal-${card.value}` })),
}));

/** The deal columns written straight into a Kanban, with the props given. */
function DealBoard(props: Omit<KanbanProps, 'children'>) {
  return (
    <Kanban aria-label="Pipeline" {...props}>
      {DEAL_COLUMNS.map((column) => (
        <KanbanColumn
          key={column.value}
          value={column.value}
          title={column.title}
          collapsible={column.collapsible}
          defaultCollapsed={column.defaultCollapsed}
        >
          {column.cards.map((card) => (
            <KanbanCard
              key={card.value}
              value={card.value}
              title={card.title}
              href={card.href}
              locked={card.locked}
              description={card.description}
            />
          ))}
        </KanbanColumn>
      ))}
    </Kanban>
  );
}

// React 18 warns about a layout effect in a server render, which is the test's jsdom.
const onServer = (element: ReactElement): string => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(element);
  const others = error.mock.calls.filter(
    ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
  );
  error.mockRestore();
  expect(others).toEqual([]);
  return html;
};

/** Every layout read the drag may make, counted. */
const reads = () => [
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.calls.length,
  (
    Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')!.get as unknown as {
      mock: { calls: unknown[] };
    }
  ).mock.calls.length,
  (
    Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!.get as unknown as {
      mock: { calls: unknown[] };
    }
  ).mock.calls.length,
];

/** Nothing of a drag is left on the page; `popover` is the floating card's, kept from before. */
function expectNothingLeft(popover: HTMLElement) {
  expect(document.querySelector('.flg-kanban[data-dragging]')).toBeNull();
  expect(document.querySelector('[data-dragging-source]')).toBeNull();
  expect(document.querySelector('[data-drop]')).toBeNull();
  expect(document.querySelector('[data-reason]')).toBeNull();
  expect(cursor()).toBeNull();
  expect(activeSlots()).toEqual([]);
  const styled = [...document.querySelectorAll<HTMLElement>('[style]')].filter(
    (element) =>
      element.style.getPropertyValue('--flg-kanban-shift') !== '' ||
      element.style.getPropertyValue('--flg-kanban-head-height') !== '' ||
      element.style.getPropertyValue('--flg-kanban-room') !== '' ||
      (element.matches('li.flg-kanban-slot') && element.style.cssText !== ''),
  );
  expect(styled).toEqual([]);
  expect(showing.has(popover)).toBe(false);
  expect(popover.childElementCount).toBe(0);
}

describe('a drag', () => {
  it('starts after 4px with a mouse anywhere on the card, and with a finger or a pen only on the handle', () => {
    const { unmount } = render(<MovingBoard />);
    const sub = () => item('n2').querySelector('.flg-kanban-card-sub')!;
    // A mouse on the line under the title: 3px is a press, 5px a drag.
    press(sub(), 600, 230);
    move(603, 230);
    expect(root()).not.toHaveAttribute('data-dragging');
    move(605, 230);
    expect(root()).toHaveAttribute('data-dragging');
    expect(item('n2')).toHaveAttribute('data-dragging-source');
    expect(cursor()).toBe('grabbing');
    expect(showing.has(popoverOf())).toBe(true);
    expect(popoverOf().children).toHaveLength(1);
    expect(popoverOf().firstElementChild).toHaveAttribute('data-floating');
    release(605, 230);
    expect(root()).not.toHaveAttribute('data-dragging');

    // A pen is a finger: a tablet scrolls under it on the card, so only its handle drags (PR #69
    // review).
    press(sub(), 600, 230, 'pen');
    move(600, 250, 'pen');
    expect(root()).not.toHaveAttribute('data-dragging');
    release(600, 250, 'pen');
    press(handleOf(item('n2')), 820, 205, 'pen');
    move(820, 210, 'pen');
    expect(root()).toHaveAttribute('data-dragging');
    release(820, 210, 'pen');

    // A finger on the card leaves it to the browser, which scrolls; on the handle it drags.
    press(sub(), 600, 230, 'touch');
    move(600, 250, 'touch');
    expect(root()).not.toHaveAttribute('data-dragging');
    release(600, 250, 'touch');
    press(handleOf(item('n2')), 820, 205, 'touch');
    move(820, 210, 'touch');
    expect(root()).toHaveAttribute('data-dragging');
    release(820, 210, 'touch');

    // A control of the app's in the card, and a locked card, keep their press.
    press(screen.getByRole('button', { name: 'Gọi' }), 700, 260);
    move(710, 260);
    expect(root()).not.toHaveAttribute('data-dragging');
    release(710, 260);
    press(item('w1').querySelector('.flg-kanban-card-head')!, 880, 120);
    move(890, 120);
    expect(root()).not.toHaveAttribute('data-dragging');
    release(890, 120);
    unmount();

    // A card whose value another card had first never moves; nor does a card of a read-only board.
    const twice = render(
      <Kanban aria-label="B" onCardMove={noMove}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="x" title="X1" />
          <KanbanCard value="x" title="X2" />
        </KanbanColumn>
      </Kanban>,
    );
    press(item('X2').querySelector('.flg-kanban-card-head')!, 30, 220);
    move(40, 220);
    expect(root()).not.toHaveAttribute('data-dragging');
    release(40, 220);
    twice.unmount();
    render(
      <Kanban aria-label="B">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="r" title="R" href="#r" />
        </KanbanColumn>
      </Kanban>,
    );
    press(item('R').querySelector('.flg-kanban-card-head')!, 30, 120);
    move(40, 120);
    expect(root()).not.toHaveAttribute('data-dragging');
    expect(cursor()).toBeNull();
    release(40, 120);
  });

  it('focuses the card of a handle that a finger or a pen presses', () => {
    render(<MovingBoard />);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    // A finger on the card itself is the browser's: it scrolls, and nothing takes the focus.
    press(item('n2').querySelector('.flg-kanban-card-sub')!, 600, 230, 'touch');
    release(600, 230, 'touch');
    expect(focus).not.toHaveBeenCalled();
    press(handleOf(item('n2')), 820, 205, 'touch');
    expect(document.activeElement).toBe(link('n2'));
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    expect(focus.mock.contexts[0]).toBe(link('n2'));
    release(820, 205, 'touch');
    // A pen too, whose `mousedown` may come only after it is lifted (Safari).
    act(() => link(N1).focus());
    focus.mockClear();
    fireEvent.pointerDown(handleOf(item('n2')), {
      ...POINTER,
      pointerType: 'pen',
      buttons: 1,
      clientX: 820,
      clientY: 205,
    });
    expect(document.activeElement).toBe(link('n2'));
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    release(820, 205, 'pen');
  });

  it('presses a card without scrolling', () => {
    render(<MovingBoard />);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    fireEvent.mouseDown(item('n2').querySelector('.flg-kanban-card-sub')!, { button: 0 });
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    expect(focus.mock.contexts[0]).toBe(link('n2'));
  });

  it('leaves a press inside a board drawn in a card to that board', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Kanban aria-label="Outer" onCardMove={outer}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="o1" title="o1">
            <Kanban aria-label="Inner" onCardMove={inner}>
              <KanbanColumn value="x" title="X">
                <KanbanCard value="i1" title="i1" />
              </KanbanColumn>
              <KanbanColumn value="y" title="Y" />
            </Kanban>
          </KanbanCard>
        </KanbanColumn>
        <KanbanColumn value="b" title="B" />
      </Kanban>,
    );
    const [outerRoot, innerRoot] = [...document.querySelectorAll<HTMLElement>('.flg-kanban')];
    const head = item('i1').querySelector('.flg-kanban-card-head')!;
    fireEvent.mouseDown(head, { button: 0 });
    expect(document.activeElement).toBe(item('i1'));
    press(head, 40, 120);
    move(45, 120);
    expect(innerRoot).toHaveAttribute('data-dragging');
    expect(outerRoot).not.toHaveAttribute('data-dragging');
    move(400, 120);
    runFrames();
    release(400, 120);
    expect(outer).not.toHaveBeenCalled();
    expect(innerRoot).not.toHaveAttribute('data-dragging');
  });

  it('measures once, and only after a scroll', () => {
    render(<MovingBoard />);
    lift(N1);
    const before = reads();
    for (let step = 0; step < 20; step += 1) {
      move(CONTACT + step * 40, BEFORE_FIRST + (step % 3) * 70);
      runFrames();
    }
    expect(reads()).toEqual(before);

    // A column that scrolls is read again for its scroll alone.
    const scrollTop = vi.spyOn(Element.prototype, 'scrollTop', 'get');
    fireEvent.scroll(region('Chốt thắng').querySelector('.flg-kanban-column-body')!);
    expect(scrollTop).toHaveBeenCalled();
    expect(reads().slice(1)).toEqual(before.slice(1));
    release(WON, BETWEEN);
  });

  it('renders once when it starts and once when it ends', () => {
    const renderLink = vi.fn((props: KanbanCardLinkProps) => <a {...props}>{props.children}</a>);
    const keyHelp = vi.fn(defaultKanbanLabels.keyHelp);
    // An app that keeps the element of every card whose data did not change (spec §3.12).
    function App() {
      const [columns, setColumns] = useState(LINKED);
      const elements = useMemo(() => new WeakMap<object, ReactElement>(), []);
      return (
        <Kanban
          aria-label="Pipeline"
          labels={{ keyHelp }}
          onCardMove={(move) =>
            setColumns((now) =>
              now.map((column) => {
                const card = now
                  .find((c) => c.value === move.from.column)!
                  .cards.find((c) => c.value === move.card)!;
                let cards = column.cards;
                if (column.value === move.from.column) cards = cards.filter((c) => c !== card);
                if (column.value === move.to.column) {
                  cards = [...cards.slice(0, move.to.index), card, ...cards.slice(move.to.index)];
                }
                return cards === column.cards ? column : { ...column, cards };
              }),
            )
          }
        >
          {columns.map((column) => (
            <KanbanColumn
              key={column.value}
              value={column.value}
              title={column.title}
              collapsible={column.collapsible}
              defaultCollapsed={column.defaultCollapsed}
            >
              {column.cards.map((card) => {
                let element = elements.get(card);
                if (!element) {
                  element = (
                    <KanbanCard
                      key={card.value}
                      value={card.value}
                      title={card.title}
                      href={card.href}
                      locked={card.locked}
                      renderLink={renderLink}
                    />
                  );
                  elements.set(card, element);
                }
                return element;
              })}
            </KanbanColumn>
          ))}
        </Kanban>
      );
    }
    render(<App />);
    const n1 = item(N1);
    const { left, top } = n1.getBoundingClientRect();
    press(n1.querySelector('.flg-kanban-card-head')!, left + 22, top + 20);
    const roots = keyHelp.mock.calls.length;
    const cards = renderLink.mock.calls.length;
    move(left + 27, top + 20);
    expect(keyHelp.mock.calls.length - roots).toBe(1);
    expect(renderLink.mock.calls.length - cards).toBe(0);
    for (const x of [PROSPECT, CONTACT, NEGOTIATION, WON, LOST, WON]) {
      move(x, BETWEEN);
      runFrames();
    }
    expect(keyHelp.mock.calls.length - roots).toBe(1);
    expect(renderLink.mock.calls.length - cards).toBe(0);
    release(WON, BETWEEN);
    expect(keyHelp.mock.calls.length - roots).toBe(2);
    // Only the card that moved renders, in its new column.
    expect(renderLink.mock.calls.slice(cards).map(([props]) => props.href)).toEqual(['#deal-n1']);
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
  });

  it('opens the slot between two cards, and moves the cards out of its way', () => {
    render(<MovingBoard />);
    lift(N1);
    move(WON, BETWEEN);
    runFrames();
    const won = region('Chốt thắng');
    expect(slotOf(won)).toHaveAttribute('data-active');
    expect(slotOf(won).style.top).toBe('96px');
    expect(slotOf(won).style.height).toBe('88px');
    expect(shift(item('w1'))).toBe('');
    expect(shift(item('w2'))).toBe('96px');
    expect(['n2', 'n3', 'n4'].map((name) => shift(item(name)))).toEqual([
      '-96px',
      '-96px',
      '-96px',
    ]);
    expect(shift(item(N1))).toBe('');
    expect(won).toHaveAttribute('data-drop', 'target');
    expect(region('Đàm phán')).not.toHaveAttribute('data-drop');
    expect(activeSlots()).toEqual([slotOf(won)]);

    // Another target takes off the shifts that are no longer needed.
    move(CONTACT, BEFORE_FIRST);
    runFrames();
    const contact = region('Tiếp cận');
    expect(shift(item('w2'))).toBe('');
    expect(won).not.toHaveAttribute('data-drop');
    expect(slotOf(won)).not.toHaveAttribute('data-active');
    expect(slotOf(won).style.top).toBe('');
    expect(contact).toHaveAttribute('data-drop', 'target');
    expect(slotOf(contact).style.top).toBe('0px');
    expect([shift(item('c1')), shift(item('c2'))]).toEqual(['96px', '96px']);
    expect(['n2', 'n3', 'n4'].map((name) => shift(item(name)))).toEqual([
      '-96px',
      '-96px',
      '-96px',
    ]);
    release(CONTACT, BEFORE_FIRST);
  });

  it('gives the other open columns room for the card at their end, before it measures', () => {
    const lists = () => [...document.querySelectorAll<HTMLElement>('ol.flg-kanban-cards')];
    /** The columns whose list has room for the dragged card, by name, with the room. */
    const rooms = (of = lists()) =>
      of
        .filter((list) => list.style.getPropertyValue('--flg-kanban-room') !== '')
        .map((list) => [
          list.closest('section')!.querySelector('.flg-kanban-column-title')!.textContent,
          list.style.getPropertyValue('--flg-kanban-room'),
        ]);
    // What there was as each box and each offset that the drag reads was read, but the card's own.
    const seen: unknown[] = [];
    const rects = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    const layout = rects.getMockImplementation()!;
    rects.mockImplementation(function (this: HTMLElement) {
      if (!this.matches('li.flg-kanban-card')) seen.push(rooms());
      return layout.call(this);
    });
    const tops = vi.mocked(
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')!.get!,
    );
    const offset = tops.getMockImplementation()!;
    tops.mockImplementation(function (this: HTMLElement) {
      seen.push(rooms());
      return offset.call(this);
    });
    const controls = createRef<MovingBoardControls>();
    const loading = DEAL_COLUMNS.map((column) =>
      column.value === 'contact' ? { ...column, loading: true } : column,
    );
    const { unmount } = render(<MovingBoard columns={loading} controls={controls} />);
    seen.length = 0;
    lift('n2');
    // The card's own column has its place; Tiếp cận is loading, Chốt thua a strip: no slot opens.
    const room = `${CARD_HEIGHT + 8}px`;
    const roomed = [
      ['Tiềm năng', room],
      ['Chốt thắng', room],
    ];
    expect(rooms()).toEqual(roomed);
    expect(seen.length).toBeGreaterThan(0);
    for (const read of seen) expect(read).toEqual(roomed);
    // A column that stops loading has it from the measure that follows.
    act(() => controls.current!.setLoading('contact', false));
    runFrames();
    expect(rooms()).toEqual([...roomed.slice(0, 1), ['Tiếp cận', room], ...roomed.slice(1)]);
    release(WON, BETWEEN);
    expect(rooms()).toEqual([]);

    // Esc, a cancel and the board going take it off too.
    lift('n3');
    expect(rooms()).not.toEqual([]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(rooms()).toEqual([]);
    release(WON, BETWEEN);
    lift('n3');
    expect(rooms()).not.toEqual([]);
    fireEvent.pointerCancel(document, { ...POINTER, pointerType: 'mouse' });
    expect(rooms()).toEqual([]);
    lift('n3');
    const kept = lists();
    expect(rooms(kept)).not.toEqual([]);
    unmount();
    expect(rooms(kept)).toEqual([]);
    release(WON, BETWEEN);

    // A sorted board opens no slot, so it makes no room.
    render(<DealBoard order="sorted" onCardMove={noMove} />);
    lift(N1);
    move(WON, BETWEEN);
    runFrames();
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    expect(rooms()).toEqual([]);
    release(WON, BETWEEN);
  });

  it('lights a refusing column with its reason', () => {
    const canMove = vi.fn<KanbanCanMove>((_card, _from, to) =>
      to === 'prospect' ? 'Cần lý do' : true,
    );
    const { unmount } = render(<MovingBoard canMove={canMove} />);
    lift(N1);
    expect(canMove.mock.calls.map(([, from, to]) => `${from}>${to}`)).toEqual([
      'negotiation>prospect',
      'negotiation>contact',
      'negotiation>won',
      'negotiation>lost',
    ]);
    move(PROSPECT, BETWEEN);
    runFrames();
    const prospect = region('Tiềm năng');
    expect(prospect).toHaveAttribute('data-drop', 'refused');
    expect(labelOf(prospect)).toHaveAttribute('data-reason', 'Cần lý do');
    expect(prospect.style.getPropertyValue('--flg-kanban-head-height')).toBe('55px');
    expect(cursor()).toBe('not-allowed');
    expect(slotOf(prospect)).not.toHaveAttribute('data-active');
    // The slot is back at the card's old place.
    expect(activeSlots()).toEqual([slotOf(region('Đàm phán'))]);
    move(WON, BETWEEN);
    runFrames();
    expect(cursor()).toBe('grabbing');
    move(PROSPECT, BEFORE_FIRST);
    runFrames();
    expect(canMove).toHaveBeenCalledTimes(4);
    release(PROSPECT, BEFORE_FIRST);
    unmount();

    // `false` refuses with the board's own words.
    render(<MovingBoard canMove={(_card, _from, to) => to !== 'prospect'} />);
    lift(N1);
    move(PROSPECT, BETWEEN);
    runFrames();
    expect(labelOf(region('Tiềm năng'))).toHaveAttribute(
      'data-reason',
      defaultKanbanLabels.cannotDrop,
    );
    release(PROSPECT, BETWEEN);
  });

  it('refuses a column whose canMove throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <MovingBoard
        canMove={(_card, _from, to) => {
          if (to === 'prospect') throw new Error('no rule');
          return true;
        }}
      />,
    );
    lift(N1);
    move(PROSPECT, BETWEEN);
    runFrames();
    const prospect = region('Tiềm năng');
    expect(prospect).toHaveAttribute('data-drop', 'refused');
    expect(labelOf(prospect)).toHaveAttribute('data-reason', defaultKanbanLabels.cannotDrop);
    expect(
      warn.mock.calls.filter(([text]) => String(text).includes(W_CAN_MOVE_THROWS)),
    ).toHaveLength(1);
    // The drag goes on.
    move(WON, BETWEEN);
    runFrames();
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    release(WON, BETWEEN);
  });

  it('lights a strip and a sorted column without a slot', () => {
    const { unmount } = render(<MovingBoard />);
    lift(N1);
    move(LOST, BETWEEN);
    runFrames();
    const strip = region('Chốt thua, 2 cards');
    expect(strip).toHaveAttribute('data-drop', 'target');
    expect(strip.querySelector('.flg-kanban-strip-button')!.firstElementChild).toHaveClass(
      'flg-kanban-strip-slot',
    );
    expect(activeSlots()).toEqual([]);
    release(LOST, BETWEEN);
    unmount();

    render(<MovingBoard order="sorted" />);
    lift(N1);
    move(WON, BETWEEN);
    runFrames();
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    expect(slotOf(region('Chốt thắng'))).not.toHaveAttribute('data-active');
    expect(shift(item('w2'))).toBe('');
    // Its own column is no target on a sorted board.
    move(NEGOTIATION, AFTER_SECOND);
    runFrames();
    expect(region('Đàm phán')).not.toHaveAttribute('data-drop');
    expect(document.querySelector('[data-drop]')).toBeNull();
    release(NEGOTIATION, AFTER_SECOND);
  });
});

describe('the end of a drag', () => {
  it('drops: calls onCardMove once, says it, and follows', async () => {
    const onCardMove = vi.fn();
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    render(<MovingBoard onCardMove={onCardMove} />);
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove).toHaveBeenCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 0 },
      to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
    });
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(link(N1));
    expect(scrolled).not.toHaveBeenCalled();
    await settle();
    expect(live()).toBe(`${N1} moved to Chốt thắng, position 2 of 3`);
    expect(document.querySelector('li[data-moved]')).toBeNull();
  });

  it('drops into another column and onto a strip without scrolling', () => {
    const { unmount } = render(<MovingBoard />);
    const n1 = item(N1);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(item(N1)).not.toBe(n1);
    expect(focus.mock.calls.length).toBeGreaterThan(1);
    expect(focus.mock.calls.every((args) => args.length === 1 && args[0]?.preventScroll)).toBe(
      true,
    );
    expect(focus.mock.contexts.at(-1)).toBe(link(N1));
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(link(N1));
    unmount();
    focus.mockClear();

    render(<MovingBoard />);
    lift('n2');
    dropOn(LOST, BETWEEN);
    const strip = screen.getByRole('button', { name: 'Chốt thua, 3 cards' });
    expect(document.activeElement).toBe(strip);
    expect(focus.mock.calls.length).toBeGreaterThan(1);
    expect(focus.mock.calls.every((args) => args.length === 1 && args[0]?.preventScroll)).toBe(
      true,
    );
  });

  it('moves nothing when dropped where it was, outside, on a refusal, or cancelled', () => {
    const onCardMove = vi.fn();
    render(
      <MovingBoard onCardMove={onCardMove} canMove={(_card, _from, to) => to !== 'prospect'} />,
    );
    const negotiation = region('Đàm phán');
    // Outside every column, and on a column that refuses: the slot is back at the old place, and
    // no card of the column moves.
    for (const [x, y] of [
      [AFTER_LAST, BETWEEN],
      [PROSPECT, BETWEEN],
    ] as const) {
      lift(N1);
      move(x, y);
      runFrames();
      expect(activeSlots()).toEqual([slotOf(negotiation)]);
      expect(slotOf(negotiation).style.top).toBe('0px');
      expect(['n2', 'n3', 'n4'].map((name) => shift(item(name)))).toEqual(['', '', '']);
      release(x, y);
    }
    // Where it was.
    const at = lift(N1);
    dropOn(at.x + 5, at.y + 4);
    expect(onCardMove).not.toHaveBeenCalled();

    // Esc, a `pointercancel` and a lost capture end it with no move.
    const ends: Array<() => void> = [
      () => fireEvent.keyDown(document, { key: 'Escape' }),
      () => fireEvent.pointerCancel(document, { ...POINTER, pointerType: 'mouse' }),
      () =>
        act(() => {
          root().dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 1 }));
        }),
    ];
    for (const end of ends) {
      lift(N1);
      move(WON, BETWEEN);
      runFrames();
      expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
      end();
      expect(root()).not.toHaveAttribute('data-dragging');
      release(WON, BETWEEN);
    }
    expect(onCardMove).not.toHaveBeenCalled();
  });

  it('tears everything down on every end', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const scrollListenersLeft = () =>
      add.mock.calls.filter(
        ([type, listener]) =>
          type === 'scroll' &&
          !remove.mock.calls.some(([gone, removed]) => gone === 'scroll' && removed === listener),
      );
    const onCardMove = vi.fn();
    const controls = createRef<MovingBoardControls>();
    const refuse: KanbanCanMove = (_card, _from, to) => (to === 'prospect' ? 'Cần lý do' : true);
    const { unmount } = render(
      <MovingBoard onCardMove={onCardMove} controls={controls} canMove={refuse} />,
    );
    const popover = popoverOf();
    /** Lifts `name` and leaves it over Chốt thắng, with Tiềm năng refusing it. */
    const hold = (name = 'n2') => {
      lift(name);
      move(PROSPECT, BETWEEN);
      runFrames();
      expect(region('Tiềm năng')).toHaveAttribute('data-drop', 'refused');
      move(WON, BETWEEN);
      runFrames();
      expect(document.querySelector('[data-dragging-source]')).not.toBeNull();
      expect(showing.has(popoverOf())).toBe(true);
    };

    hold();
    release(WON, BETWEEN);
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expectNothingLeft(popover);
    onCardMove.mockClear();

    hold('n3');
    fireEvent.keyDown(document, { key: 'Escape' });
    expectNothingLeft(popover);
    release(WON, BETWEEN);

    hold('n3');
    fireEvent.pointerCancel(document, { ...POINTER, pointerType: 'mouse' });
    expectNothingLeft(popover);

    // The card leaves the data.
    hold('n3');
    act(() => controls.current!.removeCard('n3'));
    expectNothingLeft(popover);
    release(WON, BETWEEN);
    expect(onCardMove).not.toHaveBeenCalled();
    expect(scrollListenersLeft()).toEqual([]);

    // The board goes.
    hold('n4');
    unmount();
    expectNothingLeft(popover);
    release(WON, BETWEEN);
    expect(onCardMove).not.toHaveBeenCalled();
    expect(scrollListenersLeft()).toEqual([]);

    // The app stops moving cards.
    const moves = vi.fn();
    const { rerender } = render(<DealBoard onCardMove={moves} canMove={refuse} />);
    const second = popoverOf();
    hold(N1);
    rerender(<DealBoard canMove={refuse} />);
    expectNothingLeft(second);
    release(WON, BETWEEN);
    expect(moves).not.toHaveBeenCalled();
    expect(scrollListenersLeft()).toEqual([]);
  });
});

describe('while a card is dragged', () => {
  it('keeps the floating card out of the scroll boxes, and asks them for no look', () => {
    render(<MovingBoard />);
    const popover = popoverOf();
    expect(popover).not.toBeNull();
    expect(popover.getAttribute('popover')).toBe('manual');
    expect(popover.getAttribute('aria-hidden')).toBe('true');
    expect(popover.inert).toBe(true);
    const scroller = root().querySelector(':scope > .flg-kanban-scroller')!;
    const observer = new MutationObserver(() => {});
    observer.observe(scroller, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [...TABBABLE_KIND_ATTRIBUTES],
    });
    lift('p1');
    for (const x of [CONTACT, NEGOTIATION, WON, LOST, PROSPECT, WON]) {
      move(x, BETWEEN);
      runFrames();
    }
    expect(observer.takeRecords()).toEqual([]);
    observer.disconnect();
    const clone = popover.firstElementChild as HTMLElement;
    expect(clone).toHaveAttribute('data-floating');
    expect(clone.querySelector('.flg-kanban-card-title')).toHaveTextContent('p1');
    expect(clone.hasAttribute('tabindex')).toBe(false);
    expect(clone.querySelector('[tabindex]')).toBeNull();
    for (const name of ['id', 'aria-describedby', 'aria-labelledby']) {
      expect(clone.hasAttribute(name)).toBe(false);
      expect(clone.querySelector(`[${name}]`)).toBeNull();
    }
    expect(clone.style.width).toBe('252px');
    release(WON, BETWEEN);
  });

  it('leaves the mark of a card just moved off its floating card', () => {
    render(<MovingBoard />);
    // Moved by the keys a moment ago: the card is washed with the mark for a second (spec §3.7).
    fireEvent.keyDown(link('n2'), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
    const moved = item('n2');
    expect(moved).toHaveAttribute('data-moved');
    lift('n2');
    const clone = popoverOf().firstElementChild as HTMLElement;
    expect(clone).toHaveAttribute('data-floating');
    // The copy is a still picture: a mark on it would outlast the card's own.
    expect(clone).not.toHaveAttribute('data-moved');
    expect(clone.querySelector('[data-moved]')).toBeNull();
    expect(moved).toHaveAttribute('data-moved');
    release(AFTER_LAST, BETWEEN);
  });

  it('draws in its floating card what a canvas in the card shows', () => {
    const drawImage = vi.fn();
    const pens = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ drawImage } as never);
    render(<MovingBoard />);
    // One that fades with an overlay is not in the copy, and is not taken for the one that is.
    item('n2').insertAdjacentHTML(
      'beforeend',
      '<div data-flg-leaving=""><canvas></canvas></div><canvas id="chart"></canvas>',
    );
    lift('n2');
    const twins = popoverOf().querySelectorAll('canvas');
    expect(twins).toHaveLength(1);
    expect(drawImage.mock.calls).toEqual([[document.querySelector('#chart'), 0, 0]]);
    expect(pens.mock.contexts).toEqual([twins[0]]);
    release(AFTER_LAST, BETWEEN);
    pens.mockRestore();
  });

  it('leaves what fades in a card off its floating card', () => {
    render(<MovingBoard />);
    // A dialog in the card has just closed, and its copy (internal/leaving.ts) is still there.
    const fading = document.createElement('div');
    fading.setAttribute('data-flg-leaving', '');
    item('n2').append(fading);
    lift('n2');
    const clone = popoverOf().firstElementChild as HTMLElement;
    expect(clone).toHaveAttribute('data-floating');
    // It would stay as long as the drag does, as large as the page.
    expect(clone.querySelector('[data-flg-leaving]')).toBeNull();
    expect(fading.isConnected).toBe(true);
    release(AFTER_LAST, BETWEEN);
  });

  it('keeps the menu shut and the keys off while dragging', () => {
    const onCardMove = vi.fn();
    render(<MovingBoard onCardMove={onCardMove} />);
    const menu = root().querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
    fireEvent.keyDown(link(N1), { key: 'F10', shiftKey: true });
    expect(showing.has(menu)).toBe(true);
    lift('n2');
    expect(showing.has(menu)).toBe(false);
    expect(
      fireEvent.keyDown(link('n2'), { key: 'ArrowRight', ctrlKey: true, shiftKey: true }),
    ).toBe(true);
    fireEvent.keyDown(link('n2'), { key: 'F10', shiftKey: true });
    expect(showing.has(menu)).toBe(false);
    expect(onCardMove).not.toHaveBeenCalled();
    move(AFTER_LAST, BETWEEN);
    runFrames();
    release(AFTER_LAST, BETWEEN);
    expect(onCardMove).not.toHaveBeenCalled();
  });

  it('cancels Enter and Space while dragging, so that the dragged card does not open', () => {
    const onKeyUp = vi.fn();
    render(<MovingBoard onKeyUp={onKeyUp} />);
    // At rest they are the card's: its link opens, its button is pressed.
    expect(fireEvent.keyDown(link(N1), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(link(N1), { key: ' ' })).toBe(true);
    expect(fireEvent.keyUp(link(N1), { key: ' ' })).toBe(true);
    lift(N1);
    expect(root()).toHaveAttribute('data-dragging');
    expect(fireEvent.keyDown(link(N1), { key: 'Enter' })).toBe(false);
    expect(fireEvent.keyDown(link(N1), { key: ' ' })).toBe(false);
    // A button takes Space when it is let go (Chromium, WebKit), even after the drop.
    move(WON, BETWEEN);
    runFrames();
    release(WON, BETWEEN);
    expect(root()).not.toHaveAttribute('data-dragging');
    // Held on, it repeats: still the drag's.
    expect(fireEvent.keyDown(link(N1), { key: ' ', repeat: true })).toBe(false);
    expect(fireEvent.keyUp(link(N1), { key: ' ' })).toBe(false);
    // Only that one: the next Space is the card's again, and the app hears every key.
    expect(fireEvent.keyDown(link(N1), { key: ' ' })).toBe(true);
    expect(fireEvent.keyUp(link(N1), { key: ' ' })).toBe(true);
    expect(onKeyUp).toHaveBeenCalledTimes(3);
    // A Space of a drag whose release the board missed (let go elsewhere) leaves the next one alone.
    lift('n2');
    fireEvent.keyDown(link('n2'), { key: ' ' });
    release(AFTER_LAST, BETWEEN);
    expect(fireEvent.keyDown(link('n2'), { key: ' ' })).toBe(true);
    expect(fireEvent.keyUp(link('n2'), { key: ' ' })).toBe(true);
  });

  it('survives an app that renders with new inline callbacks during a drag', () => {
    const renderLink = vi.fn((props: KanbanCardLinkProps) => <a {...props}>{props.children}</a>);
    const moves = vi.fn();
    const asks = vi.fn();
    let bump = () => {};
    function App() {
      const [tick, setTick] = useState(0);
      bump = () => setTick((n) => n + 1);
      const columns = useMemo(
        () =>
          LINKED.map((column) => (
            <KanbanColumn
              key={column.value}
              value={column.value}
              title={column.title}
              collapsible={column.collapsible}
              defaultCollapsed={column.defaultCollapsed}
            >
              {column.cards.map((card) => (
                <KanbanCard
                  key={card.value}
                  value={card.value}
                  title={card.title}
                  href={card.href}
                  locked={card.locked}
                  renderLink={renderLink}
                />
              ))}
            </KanbanColumn>
          )),
        [],
      );
      return (
        <Kanban
          aria-label="Pipeline"
          data-tick={tick}
          onCardMove={(move) => moves(tick, move)}
          canMove={() => {
            asks();
            return true;
          }}
        >
          {columns}
        </Kanban>
      );
    }
    render(<App />);
    lift(N1);
    const before = reads();
    const cards = renderLink.mock.calls.length;
    expect(asks).toHaveBeenCalledTimes(4);
    for (let tick = 1; tick <= 5; tick += 1) {
      act(() => bump());
      move(CONTACT + tick * 100, BETWEEN);
      runFrames();
    }
    expect(root()).toHaveAttribute('data-tick', '5');
    expect(root()).toHaveAttribute('data-dragging');
    expect(reads()).toEqual(before);
    expect(asks).toHaveBeenCalledTimes(4);
    expect(renderLink).toHaveBeenCalledTimes(cards);
    dropOn(WON, BETWEEN);
    expect(moves).toHaveBeenCalledTimes(1);
    expect(moves).toHaveBeenCalledWith(5, expect.objectContaining({ card: 'n1' }));
  });

  it.each([
    ['at the next frame', true],
    ['at a drop before that frame', false],
  ])('measures again when a card changes size during the drag, %s', (_when, framed) => {
    // jsdom has no ResizeObserver: these hand their notices to the test.
    interface Watcher {
      observed: Element[];
      notice: () => void;
      disconnect: () => void;
    }
    const watchers: Watcher[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        record: Watcher;
        constructor(callback: ResizeObserverCallback) {
          const self = this as unknown as ResizeObserver;
          this.record = {
            observed: [],
            notice: () => act(() => callback([], self)),
            disconnect: vi.fn(),
          };
          watchers.push(this.record);
        }
        observe(element: Element) {
          this.record.observed.push(element);
        }
        unobserve() {}
        disconnect() {
          this.record.disconnect();
        }
      },
    );
    const onCardMove = vi.fn();
    render(<MovingBoard onCardMove={onCardMove} />);
    const before = watchers.length;
    lift(N1);
    // One more, on the lists of the open columns.
    expect(watchers).toHaveLength(before + 1);
    const { observed, notice, disconnect } = watchers.at(-1)!;
    expect(observed).toEqual([...root().querySelectorAll('.flg-kanban-column-body > ol')]);
    expect(observed).toHaveLength(4);
    // The first notice gives the sizes at the start: no change, nothing measured.
    move(WON, 320);
    runFrames();
    const still = reads();
    notice();
    runFrames();
    expect(reads()).toEqual(still);
    // An update makes w1 200px taller: w2 is lower, and the place under the pointer is between
    // them now, not after w2 (spec §3.4).
    const tall = item('w1');
    const below = (li: Element) =>
      li.parentElement === tall.parentElement && cardIndex(li) > cardIndex(tall);
    const grow = <T,>(
      name: 'getBoundingClientRect' | 'offsetTop' | 'offsetHeight',
      by: (li: HTMLElement, was: T) => T,
    ) => {
      const spy =
        name === 'getBoundingClientRect'
          ? vi.spyOn(HTMLElement.prototype, name)
          : vi.spyOn(HTMLElement.prototype, name, 'get');
      const was = spy.getMockImplementation()! as (this: HTMLElement) => T;
      spy.mockImplementation(function (this: HTMLElement) {
        return by(this, was.call(this)) as never;
      });
    };
    grow<DOMRect>('getBoundingClientRect', (li, was) =>
      li === tall
        ? box(was.left, was.top, was.right, was.bottom + 200)
        : below(li)
          ? box(was.left, was.top + 200, was.right, was.bottom + 200)
          : was,
    );
    grow<number>('offsetTop', (li, was) => (below(li) ? was + 200 : was));
    grow<number>('offsetHeight', (li, was) => (li === tall ? was + 200 : was));
    // Before the notice, the old heights: after w2.
    expect(activeSlots()).toHaveLength(1);
    const after = (activeSlots()[0] as HTMLElement).style.top;
    notice();
    // Not measured in the notice.
    expect(reads()).toEqual(still);
    if (framed) {
      runFrames();
      expect(reads()[0]).toBeGreaterThan(still[0]!);
      expect((activeSlots()[0] as HTMLElement).style.top).not.toBe(after);
    }
    release(WON, 320);
    expect(onCardMove).toHaveBeenCalledWith(
      expect.objectContaining({ to: { column: 'won', index: 1, after: 'w1', before: 'w2' } }),
    );
    // The drag's end lets go of the lists.
    expect(disconnect).toHaveBeenCalled();
  });

  it('measures again when the layout changes, and ends when its card goes', () => {
    let collapse: (next: boolean) => void = () => {};
    function App() {
      const [collapsed, setCollapsed] = useState(false);
      collapse = setCollapsed;
      return (
        <Kanban aria-label="Pipeline" onCardMove={noMove}>
          {DEAL_COLUMNS.map((column) => (
            <KanbanColumn
              key={column.value}
              value={column.value}
              title={column.title}
              collapsible
              {...(column.value === 'won'
                ? { collapsed, onCollapsedChange: setCollapsed }
                : { defaultCollapsed: column.defaultCollapsed })}
            >
              {column.cards.map((card) => (
                <KanbanCard key={card.value} value={card.value} title={card.title} />
              ))}
            </KanbanColumn>
          ))}
        </Kanban>
      );
    }
    const { unmount } = render(<App />);
    lift(N1);
    move(870, BETWEEN);
    runFrames();
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    const before = reads();
    act(() => collapse(true));
    // Measured at the next frame, not in the commit.
    expect(reads()).toEqual(before);
    runFrames();
    expect(reads()[0]).toBeGreaterThan(before[0]!);
    const strip = region('Chốt thắng, 2 cards');
    expect(strip).toHaveAttribute('data-drop', 'target');
    expect(activeSlots()).toEqual([]);
    expect(root()).toHaveAttribute('data-dragging');
    release(870, BETWEEN);
    unmount();

    const onCardMove = vi.fn();
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard onCardMove={onCardMove} controls={controls} />);
    lift('n2');
    move(WON, BETWEEN);
    runFrames();
    act(() => controls.current!.removeCard('n2'));
    expect(root()).not.toHaveAttribute('data-dragging');
    expect(document.querySelector('[data-drop]')).toBeNull();
    move(WON, AFTER_SECOND);
    runFrames();
    release(WON, AFTER_SECOND);
    expect(onCardMove).not.toHaveBeenCalled();
  });

  it('moves the card it holds when the app puts a card above it mid-drag', () => {
    const p9 = { value: 'p9', title: 'p9' };
    const expected = {
      card: 'n2',
      from: { column: 'negotiation', index: 2 },
      to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
    };
    const onCardMove = vi.fn();
    const controls = createRef<MovingBoardControls>();
    const { unmount } = render(
      <MovingBoard onCardMove={onCardMove} controls={controls} answer="never" />,
    );
    lift('n2');
    move(WON, BETWEEN);
    runFrames();
    act(() => controls.current!.addCard('negotiation', p9, 0));
    runFrames();
    expect(item('n2')).toHaveAttribute('data-dragging-source');
    release(WON, BETWEEN);
    expect(onCardMove.mock.calls).toEqual([[expected]]);
    unmount();

    // Dropped before the frame that would measure again: measured at the drop.
    onCardMove.mockClear();
    render(<MovingBoard onCardMove={onCardMove} controls={controls} answer="never" />);
    lift('n2');
    move(WON, BETWEEN);
    runFrames();
    act(() => controls.current!.addCard('negotiation', p9, 0));
    release(WON, BETWEEN);
    expect(onCardMove.mock.calls).toEqual([[expected]]);
  });

  it('follows the board when the page scrolls under the pointer', () => {
    render(<MovingBoard />);
    lift(N1);
    move(WON, BETWEEN);
    runFrames();
    const won = region('Chốt thắng');
    expect(slotOf(won).style.top).toBe('96px');
    expect(shift(item('w2'))).toBe('96px');
    // The page scrolls the board up 200px; the pointer stays, so it is over a lower place.
    pageScroll = 200;
    fireEvent.scroll(document);
    expect(slotOf(won).style.top).toBe('192px');
    expect(shift(item('w2'))).toBe('');
    release(WON, BETWEEN);
  });

  it('drags in one board and leaves the other alone', () => {
    render(
      <>
        <MovingBoard aria-label="One" />
        <MovingBoard aria-label="Two" />
      </>,
    );
    const [one, two] = [...document.querySelectorAll<HTMLElement>('.flg-kanban')] as [
      HTMLElement,
      HTMLElement,
    ];
    lift(N1);
    move(WON, BETWEEN);
    runFrames();
    expect(one).toHaveAttribute('data-dragging');
    expect(one.querySelector('[data-drop]')).not.toBeNull();
    expect(two).not.toHaveAttribute('data-dragging');
    expect(two.querySelector('[data-drop], [data-dragging-source], [data-active]')).toBeNull();
    expect(showing.has(popoverOf(one))).toBe(true);
    expect(showing.has(popoverOf(two))).toBe(false);
    expect(popoverOf(two).childElementCount).toBe(0);
    release(WON, BETWEEN);
  });

  it('leaves the checked radio of a dragged card checked', () => {
    // The copy of a card is a picture: its radios join no group of the page, so the copy of a
    // checked one, put on the page, does not uncheck the card's own.
    render(
      <form>
        <Kanban aria-label="B" onCardMove={noMove}>
          <KanbanColumn value="a" title="A">
            <KanbanCard value="r" title="R">
              <input type="radio" name="score" value="1" aria-label="1" />
              <input type="radio" name="score" value="2" aria-label="2" defaultChecked />
            </KanbanCard>
          </KanbanColumn>
          <KanbanColumn value="b" title="B" />
        </Kanban>
      </form>,
    );
    const radios = () =>
      [...item('R').querySelectorAll<HTMLInputElement>('input[type="radio"]')].map(
        (radio) => radio.checked,
      );
    expect(radios()).toEqual([false, true]);
    lift('R');
    move(CONTACT, BETWEEN);
    runFrames();
    expect(popoverOf().querySelectorAll('input[type="radio"]')).toHaveLength(2);
    expect(radios()).toEqual([false, true]);
    expect(popoverOf().querySelector('[name], [form]')).toBeNull();
    move(AFTER_LAST, BETWEEN);
    runFrames();
    release(AFTER_LAST, BETWEEN);
    expect(radios()).toEqual([false, true]);
    expect(new FormData(document.querySelector('form')!).get('score')).toBe('2');
  });

  it.skipIf(Activity === undefined)(
    'ends a drag that an Activity hid, and takes the keys again when it shows',
    () => {
      const Hideable = Activity!;
      const onCardMove = vi.fn();
      const page = (mode: 'visible' | 'hidden') => (
        <Hideable mode={mode}>
          <MovingBoard onCardMove={onCardMove} />
        </Hideable>
      );
      const { rerender } = render(page('visible'));
      lift(N1);
      move(WON, BETWEEN);
      runFrames();
      expect(root()).toHaveAttribute('data-dragging');
      rerender(page('hidden'));
      rerender(page('visible'));
      expect(root()).not.toHaveAttribute('data-dragging');
      expect(document.querySelector('[data-drop], [data-dragging-source]')).toBeNull();
      release(WON, BETWEEN);
      expect(onCardMove).not.toHaveBeenCalled();
      // The move keys work again.
      link(N1).focus();
      fireEvent.keyDown(link(N1), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
      expect(onCardMove).toHaveBeenCalledTimes(1);
      expect(onCardMove).toHaveBeenCalledWith(
        expect.objectContaining({ card: 'n1', to: expect.objectContaining({ column: 'won' }) }),
      );
    },
  );
});

describe('the parts of a drag in the server HTML', () => {
  it('writes the floating card, slot and popover into the server HTML, closed', () => {
    const host = document.createElement('div');
    host.innerHTML = onServer(<MovingBoard />);
    const board = host.querySelector<HTMLElement>('.flg-kanban')!;
    const popover = board.querySelector(':scope > .flg-kanban-drag')!;
    expect(popover.getAttribute('popover')).toBe('manual');
    expect(popover.getAttribute('aria-hidden')).toBe('true');
    expect(popover.childElementCount).toBe(0);
    const lists = [...board.querySelectorAll('ol.flg-kanban-cards')];
    expect(lists).toHaveLength(4);
    for (const list of lists) {
      const slots = list.querySelectorAll(':scope > li.flg-kanban-slot');
      expect(slots).toHaveLength(1);
      expect(list.lastElementChild).toBe(slots[0]);
      expect(slots[0]!.getAttribute('aria-hidden')).toBe('true');
      expect(slots[0]!.hasAttribute('data-active')).toBe(false);
    }
    const open = [...board.querySelectorAll('section.flg-kanban-column:not(.flg-kanban-strip)')];
    expect(open).toHaveLength(4);
    for (const section of open) {
      const layer = section.querySelector(':scope > .flg-kanban-refusal')!;
      expect(layer.getAttribute('aria-hidden')).toBe('true');
      const label = layer.querySelector(':scope > .flg-kanban-refusal-label')!;
      expect(label.querySelector('svg')).not.toBeNull();
      expect(label.hasAttribute('data-reason')).toBe(false);
    }
    const strips = [...board.querySelectorAll('section.flg-kanban-strip')];
    expect(strips).toHaveLength(1);
    expect(strips[0]!.querySelector('.flg-kanban-strip-button')!.firstElementChild).toHaveClass(
      'flg-kanban-strip-slot',
    );

    host.innerHTML = onServer(
      <Kanban aria-label="B">
        {DEAL_COLUMNS.map((column) => (
          <KanbanColumn
            key={column.value}
            value={column.value}
            title={column.title}
            collapsible={column.collapsible}
            defaultCollapsed={column.defaultCollapsed}
          >
            {column.cards.map((card) => (
              <KanbanCard key={card.value} value={card.value} title={card.title} />
            ))}
          </KanbanColumn>
        ))}
      </Kanban>,
    );
    expect(
      host.querySelector(
        '.flg-kanban-drag, .flg-kanban-slot, .flg-kanban-refusal, .flg-kanban-strip-slot',
      ),
    ).toBeNull();
  });
});

describe('auto-scroll', () => {
  // jsdom scrolls a box as far as it is told, with no clamp at either end: each test stops a
  // scroller by moving the pointer out of its zone, or by ending the drag. jsdom has no
  // `document.scrollingElement` either; a test that wants one defines it. The page is put back.
  afterEach(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    Reflect.deleteProperty(document, 'scrollingElement');
    view.innerWidth = jsdomView.width;
    view.innerHeight = jsdomView.height;
    document.documentElement.style.removeProperty('overflow-y');
    document.body.style.removeProperty('overflow-y');
  });

  // jsdom's viewport, 1024 by 768, which a test may change for its board.
  const view = document.defaultView!;
  const jsdomView = { width: view.innerWidth, height: view.innerHeight };
  const scrollerOf = () => root().querySelector<HTMLElement>(':scope > .flg-kanban-scroller')!;
  const bodyOf = (name: string) =>
    region(name).querySelector<HTMLElement>(':scope > .flg-kanban-column-body')!;

  /** Gives the elements that `place` has a box for that box, over the layout of the board. */
  function placeBoxes(place: (element: HTMLElement) => DOMRect | null) {
    const rects = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    const board = rects.getMockImplementation()!;
    rects.mockImplementation(function (this: HTMLElement) {
      return place(this) ?? board.call(this);
    });
  }

  /** Makes the elements of `tall` overflow: 2000px of content in 940px. */
  function overflowing(tall: Set<Element>) {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return tall.has(this) ? 2000 : 0;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return tall.has(this) ? 940 : 0;
    });
  }

  it('scrolls the row of columns while the pointer is near its side', () => {
    render(<MovingBoard />);
    // The row shows 1000px of the board; Chốt thắng runs from 852 to 1124, the strip after it
    // from 1136 to 1180.
    placeBoxes((element) =>
      element.matches('.flg-kanban-scroller') ? box(0, 0, 1000, BOARD_BOTTOM) : null,
    );
    const scroller = scrollerOf();
    lift(N1);
    // 10px from the right side of the row: 15px a frame.
    move(990, BETWEEN);
    runFrames();
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    for (let frame = 1; frame <= 9; frame += 1) {
      runFrames();
      expect(scroller.scrollLeft).toBe(frame * 15);
    }
    // 135px on, the pointer is in the gap after Chốt thắng, which holds; 150px on, it is over
    // the strip, with no move of the pointer: the target follows each frame that scrolled.
    expect(region('Chốt thắng')).toHaveAttribute('data-drop', 'target');
    runFrames();
    expect(scroller.scrollLeft).toBe(150);
    expect(region('Chốt thắng')).not.toHaveAttribute('data-drop');
    expect(region('Chốt thua, 2 cards')).toHaveAttribute('data-drop', 'target');

    // Out of the zone, it stops.
    move(500, BETWEEN);
    runFrames();
    const stopped = scroller.scrollLeft;
    runFrames();
    runFrames();
    expect(scroller.scrollLeft).toBe(stopped);
    expect(frames.size).toBe(0);
    release(500, BETWEEN);
  });

  it('reads no layout while the pointer moves near an edge', () => {
    render(<MovingBoard />);
    const scroller = scrollerOf();
    lift(N1);
    const rects = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    const before = reads();
    const read = rects.mock.calls.length;
    let scrolls = 0;
    // Twenty moves inside the 40px zone of the right side of the row (at x 2000), a frame each.
    for (let step = 0; step < 20; step += 1) {
      move(1965 + step, BETWEEN);
      runFrames();
      // The browser tells of the scroll in a later frame; here, every fourth.
      if (step % 4 === 3) {
        fireEvent.scroll(scroller);
        scrolls += 1;
      }
    }
    expect(scroller.scrollLeft).toBeGreaterThan(0);
    // The box of the root, once per `scroll` event, and nothing else.
    expect(rects.mock.contexts.slice(read)).toEqual(Array.from({ length: scrolls }, root));
    expect(reads().slice(1)).toEqual(before.slice(1));
    move(500, BETWEEN);
    runFrames();
    release(500, BETWEEN);
  });

  it('scrolls the body of the target column, and switches with the target', () => {
    const tall = new Set<Element>();
    overflowing(tall);
    // A viewport that shows the whole board, so that each body scrolls from its own bottom.
    view.innerWidth = 2000;
    view.innerHeight = BOARD_BOTTOM;
    render(<MovingBoard />);
    const won = bodyOf('Chốt thắng');
    const negotiation = bodyOf('Đàm phán');
    tall.add(won);
    tall.add(negotiation);
    lift('n2');
    // 10px from the bottom of the body of Chốt thắng (at y 1000): 15px a frame.
    move(WON, 990);
    runFrames();
    runFrames();
    runFrames();
    expect(won.scrollTop).toBe(30);
    expect(negotiation.scrollTop).toBe(0);

    // Another column that overflows: the old scroller stops, the new one runs.
    move(NEGOTIATION, 990);
    runFrames();
    const stopped = won.scrollTop;
    runFrames();
    runFrames();
    expect(won.scrollTop).toBe(stopped);
    expect(negotiation.scrollTop).toBeGreaterThan(0);

    // A target column that does not overflow scrolls no body.
    move(CONTACT, 990);
    runFrames();
    const tops = [won.scrollTop, negotiation.scrollTop, bodyOf('Tiếp cận').scrollTop];
    runFrames();
    runFrames();
    expect([won.scrollTop, negotiation.scrollTop, bodyOf('Tiếp cận').scrollTop]).toEqual(tops);
    move(CONTACT, BETWEEN);
    runFrames();
    release(CONTACT, BETWEEN);
  });

  it('scrolls the page when the board has no height', () => {
    // A page in quirks mode scrolls its body: the page is what `scrollingElement` says.
    Object.defineProperty(document, 'scrollingElement', {
      configurable: true,
      value: document.body,
    });
    const { unmount } = render(<MovingBoard />);
    lift(N1);
    // 10px from the bottom of the viewport, over a column that does not overflow.
    move(WON, window.innerHeight - 10);
    runFrames();
    runFrames();
    runFrames();
    expect(document.scrollingElement!.scrollTop).toBe(30);
    expect(bodyOf('Chốt thắng').scrollTop).toBe(0);
    move(WON, BETWEEN);
    runFrames();
    const stopped = document.scrollingElement!.scrollTop;
    runFrames();
    expect(document.scrollingElement!.scrollTop).toBe(stopped);
    release(WON, BETWEEN);
    unmount();
    document.body.scrollTop = 0;

    // A box around the board that scrolls up and down takes the page's place, found once.
    const tall = new Set<Element>();
    overflowing(tall);
    render(
      <div data-testid="frame" style={{ overflowY: 'auto' }}>
        <MovingBoard />
      </div>,
    );
    const frame = screen.getByTestId('frame');
    tall.add(frame);
    placeBoxes((element) => (element === frame ? box(0, 0, 2000, 500) : null));
    const heights = vi.mocked(
      Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!.get!,
    );
    lift(N1);
    const looks = heights.mock.contexts.filter((element) => element === frame).length;
    expect(looks).toBe(1);
    // 10px from the bottom of the box.
    move(WON, 490);
    runFrames();
    runFrames();
    runFrames();
    expect(frame.scrollTop).toBe(30);
    expect(document.body.scrollTop).toBe(0);
    expect(heights.mock.contexts.filter((element) => element === frame)).toHaveLength(looks);
    move(WON, BETWEEN);
    runFrames();
    release(WON, BETWEEN);
  });

  it('scrolls from the edges of the viewport what runs past them', () => {
    // A viewport smaller than the board: the board runs 2000px wide and 1000px tall from 0, 0,
    // so the bottom of every column body and the right of the row are out of reach.
    view.innerWidth = 1024;
    view.innerHeight = 600;
    const tall = new Set<Element>();
    overflowing(tall);
    const { unmount } = render(<MovingBoard />);
    const scroller = scrollerOf();
    const won = bodyOf('Chốt thắng');
    tall.add(won);
    lift(N1);
    // 10px from the bottom of the viewport, over the body of Chốt thắng (60 to 1000): it scrolls.
    move(WON, 590);
    runFrames();
    runFrames();
    runFrames();
    expect(won.scrollTop).toBe(30);
    expect(document.documentElement.scrollTop).toBe(0);
    // 10px from the right side of the viewport, over the row (0 to 2000): it scrolls.
    move(1014, BETWEEN);
    runFrames();
    runFrames();
    runFrames();
    expect(scroller.scrollLeft).toBe(30);
    move(500, BETWEEN);
    runFrames();
    release(500, BETWEEN);
    unmount();

    // A box around the board that runs past the bottom of the viewport, from 0 to 1500.
    render(
      <div data-testid="frame" style={{ overflowY: 'auto' }}>
        <MovingBoard />
      </div>,
    );
    const frame = screen.getByTestId('frame');
    tall.add(frame);
    placeBoxes((element) => (element === frame ? box(0, 0, 2000, 1500) : null));
    lift(N1);
    move(WON, 590);
    runFrames();
    runFrames();
    runFrames();
    expect(frame.scrollTop).toBe(30);
    move(WON, BETWEEN);
    runFrames();
    release(WON, BETWEEN);
  });

  it('leaves alone a page that does not carry the board', () => {
    // The pointer 10px from the bottom of a viewport 217px tall, at y 207: over Chốt thắng, just
    // above the middle of w2, so the slot is at 96px. A board moved up by the 30px that two frames
    // of a page scroll would count puts it at 192px.
    view.innerHeight = 217;
    const won = () => region('Chốt thắng');
    const drawn = () => [won().getAttribute('data-drop'), slotOf(won()).style.top];
    /** Holds the pointer in the bottom zone of the viewport for a few frames. */
    const hold = () => {
      lift(N1);
      move(WON, view.innerHeight - 10);
      runFrames();
      expect(drawn()).toEqual(['target', '96px']);
      runFrames();
      runFrames();
      runFrames();
      expect(document.documentElement.scrollTop).toBe(0);
      expect(drawn()).toEqual(['target', '96px']);
      move(WON, BETWEEN);
      runFrames();
      release(WON, BETWEEN);
    };

    // In a box fixed to the viewport (a modal Dialog sits in the top layer, `position: fixed`):
    // a script could scroll the page under it, and the board would not move.
    const fixed = render(
      <div style={{ position: 'fixed' }}>
        <MovingBoard />
      </div>,
    );
    hold();
    fixed.unmount();

    // On a page whose scroll is locked: lock-scroll.ts writes `overflow: hidden` on `<html>`, and a
    // page may lock `<body>` instead. jsdom does not expand that shorthand into `overflow-y`, which
    // browsers do, so the longhand is written here.
    for (const locked of [document.documentElement, document.body]) {
      locked.style.overflowY = 'hidden';
      const { unmount } = render(<MovingBoard />);
      hold();
      unmount();
      locked.style.removeProperty('overflow-y');
    }

    // A board whose own root is fixed to the viewport, with nothing fixed around it.
    const own = render(<MovingBoard style={{ position: 'fixed' }} />);
    expect(getComputedStyle(root()).position).toBe('fixed');
    hold();
    own.unmount();
  });

  it('stops every scroller on every end', () => {
    const { unmount } = render(<MovingBoard />);
    const scroller = scrollerOf();
    const page = document.documentElement;
    const positions = () => [scroller.scrollLeft, page.scrollTop];
    const corner = { x: 1990, y: window.innerHeight - 10 };
    /** Lifts n3 and holds it in the corner of the row and the viewport, where both scroll. */
    const hold = () => {
      lift('n3');
      move(corner.x, corner.y);
      runFrames();
      runFrames();
      const then = positions();
      runFrames();
      const now = positions();
      expect(now[0]).toBeGreaterThan(then[0]!);
      expect(now[1]).toBeGreaterThan(then[1]!);
    };
    /** Nothing scrolls any more: a round of frames (the looks of the commit) leaves none. */
    const stopped = () => {
      runFrames();
      expect(frames.size).toBe(0);
      const now = positions();
      runFrames();
      expect(positions()).toEqual(now);
    };

    for (const end of [
      () => release(corner.x, corner.y),
      () => fireEvent.keyDown(document, { key: 'Escape' }),
      () => fireEvent.pointerCancel(document, { ...POINTER, pointerType: 'mouse' }),
    ]) {
      hold();
      end();
      expect(root()).not.toHaveAttribute('data-dragging');
      stopped();
      release(corner.x, corner.y);
    }
    // The board goes.
    hold();
    unmount();
    stopped();
    release(corner.x, corner.y);
  });

  it('marks the board in the move that starts the drag, before the first frame of a scroller', () => {
    // A narrow board's row snaps, and stops under `data-dragging` (spec §3.4 "Màn hẹp"). A drag
    // that starts in a zone scrolls the row from the next frame: if the row still snapped then, the
    // snap would take that step back, and the scroller would rest until the pointer moved again.
    render(<MovingBoard />);
    const li = item(N1);
    const { left, top } = li.getBoundingClientRect();
    press(li.querySelector('.flg-kanban-card-head')!, left + 22, top + 20);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const acting = env.IS_REACT_ACT_ENVIRONMENT;
    // The move as a browser sends it: `act` would render the drag before it returns in any case.
    env.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          ...POINTER,
          pointerType: 'mouse',
          buttons: 1,
          clientX: left + 27,
          clientY: top + 20,
          bubbles: true,
          cancelable: true,
        }),
      );
      expect(root()).toHaveAttribute('data-dragging');
    } finally {
      env.IS_REACT_ACT_ENVIRONMENT = acting;
    }
    release(left + 27, top + 20);
  });
});

describe('the flight back to place', () => {
  interface Flight {
    element: Element;
    keyframes: Keyframe[];
    options: KeyframeAnimationOptions;
    cancel: ReturnType<typeof vi.fn>;
    finish: ReturnType<typeof vi.fn>;
    /** Ends it as the engine does when its time is up. */
    land: () => Promise<void>;
  }
  // jsdom has no Web Animations: `animate` records each flight, which lands when the test says.
  let flights: Flight[];
  let computed: typeof getComputedStyle;
  beforeEach(() => {
    flights = [];
    computed = globalThis.getComputedStyle;
    Element.prototype.animate = function animate(
      this: Element,
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) {
      let done = () => {};
      let abort: (reason: unknown) => void = () => {};
      const finished = new Promise<void>((resolve, reject) => {
        done = resolve;
        abort = reject;
      });
      const flight: Flight = {
        element: this,
        keyframes: keyframes as Keyframe[],
        options: options as KeyframeAnimationOptions,
        cancel: vi.fn(() => abort(new DOMException('The flight was cut short', 'AbortError'))),
        finish: vi.fn(() => done()),
        land: () =>
          act(async () => {
            done();
            await finished;
          }),
      };
      flights.push(flight);
      return { finished, cancel: flight.cancel, finish: flight.finish } as unknown as Animation;
    };
  });
  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'animate');
  });

  /**
   * The motion tokens of the theme as the board reads them (with the space a browser may keep in
   * front), and the tilt that CSS gives the floating card. Stubbed: jsdom keeps no space inside
   * the value of a custom property.
   */
  function motion(duration: string, rotate = '2.5deg') {
    const tokens: Record<string, string> = {
      '--flg-duration-normal': ` ${duration}`,
      '--flg-ease': ' cubic-bezier(0.2, 0, 0, 1)',
    };
    vi.stubGlobal('getComputedStyle', (element: Element, pseudo?: string | null) => {
      if (element.matches('.flg-kanban')) {
        return { getPropertyValue: (name: string) => tokens[name] ?? '' };
      }
      return element.matches('[data-floating]') ? { rotate } : computed(element, pseudo);
    });
  }
  const boxOf = (element: Element) => {
    const { left, top } = element.getBoundingClientRect();
    return `${left}px ${top}px`;
  };

  it('flies the floating card to the card after the drop', async () => {
    motion('200ms');
    const { unmount } = render(<MovingBoard />);
    const popover = popoverOf();
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(flights).toHaveLength(1);
    const [flight] = flights as [Flight];
    expect(flight.element).toBe(popover.firstElementChild);
    expect(flight.element).toHaveAttribute('data-floating');
    expect(flight.options).toEqual({
      duration: 200,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
      fill: 'forwards',
    });
    // From where the pointer let it go (held 22px from its left and 20px from its top), tilted,
    // to the box of the card in its new column, straight: 862, 196.
    const landing = item(N1);
    expect(landing.closest('section')).toBe(region('Chốt thắng'));
    expect(flight.keyframes).toEqual([
      { translate: '878px 146px', rotate: '2.5deg' },
      { translate: '862px 196px', rotate: '0deg' },
    ]);
    expect(boxOf(landing)).toBe('862px 196px');
    // The real card waits under it, hidden, until it lands.
    expect([...document.querySelectorAll('[data-landing]')]).toEqual([landing]);
    expect(showing.has(popover)).toBe(true);
    await flight.land();
    expect(document.querySelector('[data-landing]')).toBeNull();
    expect(popover.childElementCount).toBe(0);
    expect(showing.has(popover)).toBe(false);

    // A drag that moves nothing (Esc) flies back to the card's own place.
    lift('n2');
    move(WON, BETWEEN);
    runFrames();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(flights).toHaveLength(2);
    expect(flights[1]!.keyframes[1]).toEqual({ translate: boxOf(item('n2')), rotate: '0deg' });
    expect(item('n2').closest('section')).toBe(region('Đàm phán'));
    expect(item('n2')).toHaveAttribute('data-landing');
    await flights[1]!.land();
    release(WON, BETWEEN);
    unmount();

    // A duration in seconds.
    motion('0.2s');
    render(<MovingBoard />);
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(flights[2]!.options.duration).toBe(200);
    await flights[2]!.land();
  });

  it('starts the flight from the tilt the floating card has', async () => {
    // Forced colours and reduced motion take the tilt off the floating card (`rotate: none`).
    motion('200ms', 'none');
    render(<MovingBoard />);
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(flights).toHaveLength(1);
    expect(flights[0]!.keyframes[0]).toEqual({ translate: '878px 146px', rotate: 'none' });
    expect(flights[0]!.keyframes[1]).toEqual({ translate: '862px 196px', rotate: '0deg' });
    await flights[0]!.land();
  });

  it('flies on to the card that the app moves during the flight', async () => {
    motion('200ms');
    let answer = () => {};
    render(
      <MovingBoard
        answer={(apply) => {
          answer = apply;
        }}
      />,
    );
    const popover = popoverOf();
    lift(N1);
    dropOn(WON, BETWEEN);
    // No answer yet: the copy flies to the card's old place (spec §3.4).
    expect(flights).toHaveLength(1);
    const old = item(N1);
    expect(old.closest('section')).toBe(region('Đàm phán'));
    expect(flights[0]!.keyframes[1]).toEqual({ translate: boxOf(old), rotate: '0deg' });
    // Half way, as the engine computes the copy then.
    const tokens = globalThis.getComputedStyle;
    vi.stubGlobal('getComputedStyle', (element: Element, pseudo?: string | null) =>
      element.matches('[data-floating]')
        ? { translate: '870px 160px', rotate: '1.25deg' }
        : tokens(element, pseudo),
    );
    // The answer comes in a later commit (after a `startTransition`, an `await`, a timer): the
    // copy flies on from where it is to the card's new place, which stays hidden until it lands.
    act(() => answer());
    const moved = item(N1);
    expect(moved.closest('section')).toBe(region('Chốt thắng'));
    expect(flights[0]!.cancel).toHaveBeenCalledTimes(1);
    expect(flights).toHaveLength(2);
    expect(flights[1]!.element).toBe(flights[0]!.element);
    expect(flights[1]!.keyframes).toEqual([
      { translate: '870px 160px', rotate: '1.25deg' },
      { translate: boxOf(moved), rotate: '0deg' },
    ]);
    expect([...document.querySelectorAll('[data-landing]')]).toEqual([moved]);
    // The flight cut short ends nothing.
    await settle();
    expect(popover.childElementCount).toBe(1);
    expect(showing.has(popover)).toBe(true);
    await flights[1]!.land();
    expect(document.querySelector('[data-landing]')).toBeNull();
    expect(popover.childElementCount).toBe(0);
    expect(showing.has(popover)).toBe(false);
  });

  it('flies on when a late answer moves the card within its column, and stops for a board that stops moving cards', async () => {
    motion('200ms');
    let answer = () => {};
    const { unmount } = render(
      <MovingBoard
        answer={(apply) => {
          answer = apply;
        }}
      />,
    );
    // n2, second in "Đàm phán", to after n3: the same element, at another place.
    lift('n2');
    dropOn(NEGOTIATION, AFTER_SECOND);
    expect(flights).toHaveLength(1);
    const kept = item('n2');
    const before = boxOf(kept);
    expect(flights[0]!.keyframes[1]).toEqual({ translate: before, rotate: '0deg' });
    act(() => answer());
    expect(item('n2')).toBe(kept);
    expect(boxOf(kept)).not.toBe(before);
    expect(flights).toHaveLength(2);
    expect(flights[1]!.keyframes[1]).toEqual({ translate: boxOf(kept), rotate: '0deg' });
    expect(kept).toHaveAttribute('data-landing');
    await flights[1]!.land();
    unmount();

    // A board that stops moving cards during a flight takes the copy off at once.
    const controls = { stop: () => {} };
    function Stopping() {
      const [moves, setMoves] = useState(true);
      controls.stop = () => setMoves(false);
      return <DealBoard onCardMove={moves ? () => {} : undefined} />;
    }
    render(<Stopping />);
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(flights).toHaveLength(3);
    expect(item(N1)).toHaveAttribute('data-landing');
    act(() => controls.stop());
    expect(flights[2]!.cancel).toHaveBeenCalledTimes(1);
    expect(flights).toHaveLength(3);
    expect(document.querySelector('[data-landing]')).toBeNull();
  });

  it('does not fly at 0ms, nor where there is no card to land on', () => {
    motion('0ms');
    const { unmount } = render(<MovingBoard />);
    const popover = popoverOf();
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(flights).toEqual([]);
    expect(popover.childElementCount).toBe(0);
    expect(showing.has(popover)).toBe(false);
    expect(document.querySelector('[data-landing]')).toBeNull();
    unmount();

    motion('200ms');
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard controls={controls} />);
    const second = popoverOf();
    // Onto a strip: the card is in a column that draws no card.
    lift('n2');
    dropOn(LOST, BETWEEN);
    expect(region('Chốt thua, 3 cards')).toBeInTheDocument();
    expect(flights).toEqual([]);
    expect(second.childElementCount).toBe(0);
    expect(showing.has(second)).toBe(false);
    // A card that leaves the data mid-drag ends it quietly.
    lift('n3');
    move(WON, BETWEEN);
    runFrames();
    act(() => controls.current!.removeCard('n3'));
    expect(flights).toEqual([]);
    expect(second.childElementCount).toBe(0);
    expect(showing.has(second)).toBe(false);
    release(WON, BETWEEN);
    expect(flights).toEqual([]);
    expect(document.querySelector('[data-landing]')).toBeNull();
  });

  it('does not fly on a board that stops moving cards as the drag ends', () => {
    motion('200ms');
    // The app takes `onCardMove` away in its answer to the drop: the floating card goes with
    // the popover, and nothing is left waiting for it.
    function Stopping() {
      const [moves, setMoves] = useState(true);
      return <DealBoard onCardMove={moves ? () => setMoves(false) : undefined} />;
    }
    render(<Stopping />);
    lift(N1);
    dropOn(WON, BETWEEN);
    expect(root()).not.toHaveAttribute('data-movable');
    expect(root().querySelector(':scope > .flg-kanban-drag')).toBeNull();
    expect(flights).toEqual([]);
    expect(document.querySelector('[data-landing]')).toBeNull();
  });

  it('ends a flight at a new press', async () => {
    motion('200ms');
    render(<MovingBoard />);
    const popover = popoverOf();
    lift(N1);
    dropOn(WON, BETWEEN);
    const [flight] = flights as [Flight];
    const landing = item(N1);
    expect(landing).toHaveAttribute('data-landing');
    const w2 = item('w2');
    const { left, top } = w2.getBoundingClientRect();
    press(w2.querySelector('.flg-kanban-card-head')!, left + 22, top + 20);
    expect(flight.cancel.mock.calls.length + flight.finish.mock.calls.length).toBe(1);
    expect(landing).not.toHaveAttribute('data-landing');
    expect(popover.childElementCount).toBe(0);
    expect(showing.has(popover)).toBe(false);
    // The press drags as any other, and the flight it ended takes nothing of it.
    move(left + 27, top + 20);
    expect(root()).toHaveAttribute('data-dragging');
    const clone = popover.firstElementChild;
    expect(clone).toHaveAttribute('data-floating');
    expect(clone).not.toBe(flight.element);
    await settle();
    expect(popover.firstElementChild).toBe(clone);
    expect(showing.has(popover)).toBe(true);
    release(left + 27, top + 20);
  });

  it('takes the floating card off after a drag let go before it rendered', () => {
    render(<MovingBoard />);
    const popover = popoverOf();
    // A flick: the release comes before React has rendered the start of the drag.
    act(() => {
      const at = lift(N1);
      release(at.x + 5, at.y);
    });
    expect(root()).not.toHaveAttribute('data-dragging');
    expect(document.querySelector('[data-dragging-source]')).toBeNull();
    expect(popover.childElementCount).toBe(0);
    expect(showing.has(popover)).toBe(false);
  });
});
