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
      (element.matches('li.flg-kanban-slot') && element.style.cssText !== ''),
  );
  expect(styled).toEqual([]);
  expect(showing.has(popover)).toBe(false);
  expect(popover.childElementCount).toBe(0);
}

describe('a drag', () => {
  it('starts after 4px with a mouse anywhere on the card, and with a finger only on the handle', () => {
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

    // A pen is a mouse.
    press(sub(), 600, 230, 'pen');
    move(606, 230, 'pen');
    expect(root()).toHaveAttribute('data-dragging');
    release(606, 230, 'pen');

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

  it('focuses the card of a handle that a finger presses', () => {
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
