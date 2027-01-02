import { act, fireEvent, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import {
  ViewTransition,
  createRef,
  startTransition,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactElement, ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { DEAL_COLUMNS, MovingBoard } from '../../../tests/kanban-deals';
import type { MovingBoardControls } from '../../../tests/kanban-deals';
import { IS_REACT_19 } from '../../internal/react-version';
import { resetDevWarnings } from '../../internal/warn';
import { Kanban, KanbanCard, KanbanColumn, MOVED_MS } from './Kanban';
import type { KanbanCardLinkProps, KanbanOrder, KanbanProps } from './Kanban';
import { defaultKanbanLabels } from './labels';

const apple = () => vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
const noMove = () => {};
const root = () => document.querySelector<HTMLElement>('.flg-kanban')!;
/** The `<li>` of the card named `name` (its title text). */
const item = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('li.flg-kanban-card')].find(
    (li) => li.querySelector('.flg-kanban-card-title')?.textContent === name,
  )!;
const handleOf = (li: HTMLElement) => li.querySelector<HTMLElement>(':scope > .flg-kanban-handle');
const helpOf = () => root().querySelector<HTMLElement>(':scope > p.flg-visually-hidden')!;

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

beforeEach(() => {
  resetDevWarnings();
  vi.restoreAllMocks();
});

describe('a movable board', () => {
  it('makes a plain card its own focus point', () => {
    render(<MovingBoard />);
    const plain = item('p1');
    const title = plain.querySelector('.flg-kanban-card-title')!;
    expect(plain.getAttribute('tabindex')).toBe('0');
    expect(plain.getAttribute('aria-labelledby')).toBe(title.id);
    expect(plain.getAttribute('aria-describedby')).toBe(helpOf().id);
    expect(plain.querySelector('[tabindex="0"]')).toBeNull();
  });

  it('leaves a plain card of a read-only board without a stop', () => {
    render(
      <Kanban aria-label="B">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="p" title="P" />
        </KanbanColumn>
      </Kanban>,
    );
    const li = item('P');
    expect(li.hasAttribute('tabindex')).toBe(false);
    expect(li.hasAttribute('aria-labelledby')).toBe(false);
    expect(li.hasAttribute('aria-describedby')).toBe(false);
  });

  it('gives the focus to a neighbour when the board stops moving a plain card that has it', () => {
    // The `<li>` stays, but it is no longer a stop: the browser takes the focus off it (jsdom
    // leaves it there). The focus goes as it does for a focus point that leaves.
    const board = (movable: boolean) => (
      <Kanban aria-label="B" onCardMove={movable ? noMove : undefined}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="p" title="P" />
          <KanbanCard value="l" title="L" href="#l" />
        </KanbanColumn>
        <KanbanColumn value="c" title="C">
          <KanbanCard value="q" title="Q" />
        </KanbanColumn>
      </Kanban>
    );
    const { rerender } = render(board(true));
    item('P').focus();
    expect(document.activeElement).toBe(item('P'));
    rerender(board(false));
    expect(item('P').hasAttribute('tabindex')).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'L' }));

    // With the focus already dropped to the page when the `tabindex` goes, as a browser may do it.
    rerender(board(true));
    item('Q').focus();
    const remove = Element.prototype.removeAttribute;
    const blur = vi.spyOn(Element.prototype, 'removeAttribute').mockImplementation(function (
      this: Element,
      name: string,
    ) {
      remove.call(this, name);
      if (name === 'tabindex' && this === document.activeElement) (this as HTMLElement).blur();
    });
    rerender(board(false));
    blur.mockRestore();
    // No card of C takes the focus: its section does.
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'C' }));
  });

  it('walks down from a link card to the plain card after it', () => {
    render(
      <Kanban aria-label="B" onCardMove={noMove}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="l" title="L" href="#l" />
          <KanbanCard value="p" title="P" />
        </KanbanColumn>
      </Kanban>,
    );
    const link = screen.getByRole('link', { name: 'L' });
    link.focus();
    fireEvent.keyDown(link, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(item('P'));
    fireEvent.keyDown(item('P'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(link);
  });

  it('describes a link and a button title as it does a plain card', () => {
    render(
      <Kanban aria-label="B" onCardMove={noMove}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="l" title="L" href="#l" />
          <KanbanCard value="s" title="S" onSelect={noMove} />
        </KanbanColumn>
      </Kanban>,
    );
    for (const name of ['L', 'S']) {
      const title = item(name).querySelector('.flg-kanban-card-title')!;
      expect(title.getAttribute('aria-describedby')).toBe(helpOf().id);
      expect(item(name).hasAttribute('tabindex')).toBe(false);
    }
  });

  it('gives each movable card a handle, last in the card', () => {
    render(<MovingBoard />);
    const li = item('Gia hạn hợp đồng 2027');
    expect(li.hasAttribute('data-movable')).toBe(true);
    const handle = li.querySelector('button.flg-kanban-handle')!;
    expect(handle).toBe(li.lastElementChild);
    expect(handle.parentElement).toBe(li);
    expect(handle.getAttribute('type')).toBe('button');
    expect(handle.getAttribute('tabindex')).toBe('-1');
    expect(handle.getAttribute('aria-haspopup')).toBe('menu');
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    expect(handle.hasAttribute('aria-controls')).toBe(false);
    expect(handle.getAttribute('aria-label')).toBe('Move Gia hạn hợp đồng 2027');
    const icons = handle.querySelectorAll('svg');
    expect(icons).toHaveLength(1);
    expect(icons[0]!.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByRole('button', { name: /^Move / })).toHaveLength(
      document.querySelectorAll('.flg-kanban-handle').length,
    );
  });

  it('gives a locked card, a duplicate of a locked one and a read-only card no handle', () => {
    const { rerender } = render(<MovingBoard />);
    const locked = item('w1');
    expect(handleOf(locked)).toBeNull();
    expect(locked.hasAttribute('data-locked')).toBe(true);
    expect(locked.hasAttribute('data-movable')).toBe(false);
    // Still a stop, and told only that it is locked.
    expect(locked.getAttribute('tabindex')).toBe('0');
    expect(locked.getAttribute('aria-describedby')).toBe(
      locked.querySelector('.flg-kanban-card-lock .flg-visually-hidden')!.id,
    );
    expect(locked.querySelector('.flg-visually-hidden')!.textContent).toBe('Locked');

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    rerender(
      <Kanban aria-label="B" onCardMove={noMove}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="x" title="first" locked />
          <KanbanCard value="x" title="second" />
        </KanbanColumn>
      </Kanban>,
    );
    warn.mockRestore();
    expect(handleOf(item('first'))).toBeNull();
    expect(handleOf(item('second'))).toBeNull();

    rerender(
      <Kanban aria-label="B">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="x" title="first" />
        </KanbanColumn>
      </Kanban>,
    );
    expect(document.querySelector('.flg-kanban-handle')).toBeNull();
    expect(item('first').hasAttribute('data-movable')).toBe(false);
  });

  it('keeps links from dragging', () => {
    const boardLink = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    const cardLink = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    const board = (movable: boolean) => (
      <Kanban aria-label="B" renderLink={boardLink} onCardMove={movable ? noMove : undefined}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="l" title="L" href="#l" />
          <KanbanCard value="m" title="M" href="#m" renderLink={cardLink} />
        </KanbanColumn>
      </Kanban>
    );
    const { rerender } = render(board(true));
    for (const name of ['L', 'M']) {
      const link = item(name).querySelector('a.flg-kanban-card-title')!;
      expect(link.getAttribute('draggable')).toBe('false');
    }
    expect(boardLink.mock.calls.at(-1)![0].draggable).toBe(false);
    expect(cardLink.mock.calls.at(-1)![0].draggable).toBe(false);

    boardLink.mockClear();
    cardLink.mockClear();
    rerender(board(false));
    expect(boardLink).toHaveBeenCalled();
    expect(cardLink).toHaveBeenCalled();
    expect(Object.keys(boardLink.mock.calls.at(-1)![0])).not.toContain('draggable');
    expect(Object.keys(cardLink.mock.calls.at(-1)![0])).not.toContain('draggable');
    expect(item('L').querySelector('a')!.hasAttribute('draggable')).toBe(false);
  });

  describe('the key help', () => {
    it('is hidden, after the columns, and read by every focus point', () => {
      render(<MovingBoard />);
      const help = helpOf();
      expect(help.parentElement).toBe(root());
      expect(help.previousElementSibling).toBe(root().querySelector('.flg-kanban-scroller'));
      expect(help.textContent).toBe(defaultKanbanLabels.keyHelp('Control', false));
      const link = item('n3').querySelector('.flg-kanban-card-title')!;
      expect(link.getAttribute('aria-describedby')).toBe(help.id);
      expect(item('c1').getAttribute('aria-describedby')).toBe(help.id);
    });

    it('says so for a sorted board', () => {
      render(<MovingBoard order="sorted" />);
      expect(helpOf().textContent).toBe(defaultKanbanLabels.keyHelp('Control', true));
    });

    it('is said in the words of an Apple system after mount', () => {
      apple();
      render(<MovingBoard />);
      expect(helpOf().textContent).toBe(defaultKanbanLabels.keyHelp('Command', false));
      expect(helpOf().textContent).toMatch(/^Press Command\+Shift/);
    });

    it('is the same on the server and in the render that hydrates it', async () => {
      apple();
      const html = onServer(<MovingBoard />);
      expect(html).toContain('Press Control+Shift');
      expect(html).not.toContain('Command');
      const host = document.createElement('div');
      host.innerHTML = html;
      document.body.append(host);
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      let tree!: Root;
      await act(async () => {
        tree = hydrateRoot(host, <MovingBoard />);
      });
      onTestFinished(() => {
        act(() => tree.unmount());
        host.remove();
      });
      expect(error).not.toHaveBeenCalled();
      expect(
        host.querySelector(':scope > .flg-kanban > p.flg-visually-hidden')!.textContent,
      ).toMatch(/^Press Command\+Shift/);
    });
  });

  it('has a live region of its own, and the attributes that say so', () => {
    const { rerender } = render(<MovingBoard />);
    expect(root().querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(root().querySelector(':scope > [aria-live="polite"]')).not.toBeNull();
    expect(root().hasAttribute('data-movable')).toBe(true);
    expect(root().getAttribute('data-order')).toBe('manual');
    rerender(<MovingBoard order="sorted" />);
    expect(root().getAttribute('data-order')).toBe('sorted');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    rerender(<MovingBoard order={'alphabetical' as KanbanOrder} />);
    warn.mockRestore();
    expect(root().getAttribute('data-order')).toBe('manual');

    rerender(
      <Kanban aria-label="B">
        <KanbanColumn value="a" title="A" />
      </Kanban>,
    );
    expect(root().querySelector('[aria-live]')).toBeNull();
    expect(root().querySelector(':scope > p')).toBeNull();
    expect(root().hasAttribute('data-movable')).toBe(false);
    expect(root().hasAttribute('data-order')).toBe(false);
  });

  it('gives each of two boards its own description and live region', () => {
    render(
      <>
        <MovingBoard />
        <MovingBoard />
      </>,
    );
    const roots = [...document.querySelectorAll<HTMLElement>('.flg-kanban')];
    expect(roots).toHaveLength(2);
    const ids = roots.map((r) => r.querySelector<HTMLElement>(':scope > p')!.id);
    expect(new Set(ids).size).toBe(2);
    roots.forEach((board, n) => {
      expect(board.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
      const described = [...board.querySelectorAll('li.flg-kanban-card')].flatMap((li) =>
        [li, ...li.querySelectorAll('.flg-kanban-card-title')]
          .map((e) => e.getAttribute('aria-describedby'))
          .filter((d) => d !== null && d === ids[n]),
      );
      expect(described.length).toBeGreaterThan(0);
      for (const li of board.querySelectorAll('li.flg-kanban-card:not([data-locked])')) {
        const own = [li, ...li.querySelectorAll('.flg-kanban-card-title')].map((e) =>
          e.getAttribute('aria-describedby'),
        );
        expect(own).toContain(ids[n]);
        expect(own).not.toContain(ids[1 - n]);
      }
    });
  });

  describe('a press on a card', () => {
    const press = (target: Element, init: MouseEventInit = { button: 0 }) =>
      fireEvent.mouseDown(target, init);

    it('is cancelled and gives the focus to the focus point', () => {
      render(<MovingBoard />);
      const link = screen.getByRole('link', { name: 'n2' });
      // `fireEvent` returns false when the event was cancelled.
      expect(press(item('n2').querySelector('.flg-kanban-card-sub')!)).toBe(false);
      expect(document.activeElement).toBe(link);
      (document.activeElement as HTMLElement).blur();
      expect(press(handleOf(item('n2'))!)).toBe(false);
      expect(document.activeElement).toBe(link);
      (document.activeElement as HTMLElement).blur();
      expect(press(handleOf(item('n2'))!.querySelector('svg')!)).toBe(false);
      expect(document.activeElement).toBe(link);
    });

    it('gives the focus to the card itself when it is a plain one', () => {
      render(<MovingBoard />);
      expect(press(item('p1').querySelector('.flg-kanban-card-head')!)).toBe(false);
      expect(document.activeElement).toBe(item('p1'));
    });

    it('is left alone on a control of the app, and with the other buttons', () => {
      render(<MovingBoard />);
      const before = screen.getByRole('button', { name: 'Gọi' });
      const stay = item('c1');
      stay.focus();
      expect(press(before)).toBe(true);
      expect(document.activeElement).toBe(stay);
      expect(press(item('n2').querySelector('.flg-kanban-card-sub')!, { button: 2 })).toBe(true);
      expect(document.activeElement).toBe(stay);
    });

    it('is left alone on a read-only board', () => {
      render(
        <Kanban aria-label="B">
          <KanbanColumn value="a" title="A">
            <KanbanCard value="l" title="L" href="#l" description="D" />
          </KanbanColumn>
        </Kanban>,
      );
      expect(press(item('L').querySelector('.flg-kanban-card-sub')!)).toBe(true);
      expect(document.activeElement).toBe(document.body);
    });

    it('passes the press to the onMouseDown of the app first', () => {
      const seen = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
      render(<MovingBoard onMouseDown={seen} />);
      const card = item('n2').querySelector('.flg-kanban-card-sub')!;
      expect(press(card)).toBe(false);
      expect(seen).toHaveBeenCalledTimes(1);
      // The app cancelled it, so the board leaves the focus where it was.
      expect(document.activeElement).toBe(document.body);
    });
  });

  it('renders a card again only when its own props change, on a movable board too', () => {
    const spy = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    let flip = () => {};
    let bump = () => {};
    function App() {
      const [open, setOpen] = useState(true);
      const [tick, setTick] = useState(0);
      flip = () => setOpen((o) => !o);
      bump = () => setTick((t) => t + 1);
      const negotiation = useMemo(
        () => (
          <KanbanColumn value="negotiation" title="Negotiation">
            <KanbanCard value="n1" title="n1" href="#n1" renderLink={spy} />
            <KanbanCard value="n2" title="n2" />
          </KanbanColumn>
        ),
        [],
      );
      const props: KanbanProps = {
        'aria-label': 'B',
        onCardMove: () => {},
        canMove: () => true,
        labels: { moveCard: (name) => `Move ${name}` },
      };
      return (
        <Kanban {...props} data-tick={tick}>
          {negotiation}
          <KanbanColumn
            value="lost"
            title="Lost"
            collapsible
            collapsed={!open}
            onCollapsedChange={() => {}}
          >
            <KanbanCard value="l1" title="l1" />
          </KanbanColumn>
        </Kanban>
      );
    }
    render(<App />);
    const first = spy.mock.calls.length;
    expect(first).toBeGreaterThan(0);
    act(() => flip());
    expect(spy).toHaveBeenCalledTimes(first);
    act(() => bump());
    expect(spy).toHaveBeenCalledTimes(first);
  });

  it('shows the same cards as the fixture says', () => {
    render(<MovingBoard />);
    expect(DEAL_COLUMNS.map((c) => c.value)).toEqual([
      'prospect',
      'contact',
      'negotiation',
      'won',
      'lost',
    ]);
    expect(screen.getByRole('link', { name: 'Gia hạn hợp đồng 2027' })).toHaveAttribute(
      'href',
      '#deal-n1',
    );
  });
});

// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only. A
// namespace import, so that the missing export is undefined rather than an error on React 18.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

const N1 = 'Gia hạn hợp đồng 2027';
const link = (name: string) => screen.getByRole('link', { name });
const region = (name: string) => screen.getByRole('region', { name });
const live = () => root().querySelector(':scope > [aria-live="polite"]')!.textContent;
/** The live region once the sentence of the last press is set (a task after it is cleared). */
const said = () => {
  act(() => void vi.advanceTimersByTime(0));
  return live();
};
const marked = () => [...document.querySelectorAll<HTMLElement>('li[data-moved]')];
/**
 * Presses `key` with Shift and Control, the move keys away from Apple systems, on `target`; false
 * when the board cancelled it.
 */
const moveKey = (target: Element, key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(target, { key, ctrlKey: true, shiftKey: true, ...init });

describe('move keys', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('moves with Control+Shift and the arrows', () => {
    const onCardMove = vi.fn();
    const { unmount } = render(<MovingBoard answer="never" onCardMove={onCardMove} />);
    expect(moveKey(link('n2'), 'ArrowUp')).toBe(false);
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n2',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'negotiation', index: 0, after: null, before: 'n1' },
    });
    expect(said()).toBe('n2 moved to Đàm phán, position 1 of 4');
    unmount();

    onCardMove.mockClear();
    render(<MovingBoard answer="never" onCardMove={onCardMove} />);
    expect(moveKey(link('n2'), 'ArrowRight')).toBe(false);
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n2',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
    });
    expect(said()).toBe('n2 moved to Chốt thắng, position 2 of 3');

    // One more modifier is not the move key: no move, and the key is the page's.
    onCardMove.mockClear();
    expect(moveKey(link('n2'), 'ArrowDown', { altKey: true })).toBe(true);
    expect(moveKey(link('n2'), 'ArrowDown', { metaKey: true })).toBe(true);
    expect(onCardMove).not.toHaveBeenCalled();
    // A strip has no move key.
    const strip = screen.getByRole('button', { name: 'Chốt thua, 2 cards' });
    expect(moveKey(strip, 'ArrowLeft')).toBe(true);
    expect(onCardMove).not.toHaveBeenCalled();

    // On an Apple system the key is Command+Shift, and Control+Shift is left alone.
    apple();
    expect(moveKey(link('n2'), 'ArrowDown')).toBe(true);
    expect(onCardMove).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(link('n2'), { key: 'ArrowDown', metaKey: true, shiftKey: true })).toBe(
      false,
    );
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove.mock.calls[0]![0].to).toEqual({
      column: 'negotiation',
      index: 2,
      after: 'n3',
      before: 'n4',
    });
    expect(
      fireEvent.keyDown(link('n2'), {
        key: 'ArrowDown',
        metaKey: true,
        ctrlKey: true,
        shiftKey: true,
      }),
    ).toBe(true);
    expect(onCardMove).toHaveBeenCalledTimes(1);
  });

  it('says why a card stays', () => {
    const onCardMove = vi.fn();
    const canMove = vi.fn((_card: unknown, from: unknown, to: unknown) =>
      from === 'negotiation' && (to === 'won' || to === 'lost') ? 'Cần lý do' : true,
    );
    const { unmount } = render(<MovingBoard onCardMove={onCardMove} canMove={canMove} />);
    // The first column has nothing on its left: the key is still the board's, and nothing is said.
    expect(moveKey(item('p1'), 'ArrowLeft')).toBe(false);
    expect(said()).toBe('');
    expect(moveKey(link('n2'), 'ArrowRight')).toBe(false);
    expect(said()).toBe("n2 can't move to Chốt thắng: Cần lý do");
    expect(canMove.mock.calls).toEqual([
      ['n2', 'negotiation', 'won'],
      ['n2', 'negotiation', 'lost'],
    ]);
    expect(moveKey(item('w1'), 'ArrowDown')).toBe(false);
    expect(said()).toBe("w1 is locked and can't be moved");
    // A held key says it once: a second sentence would clear the region first.
    expect(moveKey(item('w1'), 'ArrowDown', { repeat: true })).toBe(false);
    expect(live()).toBe("w1 is locked and can't be moved");
    expect(said()).toBe("w1 is locked and can't be moved");
    expect(onCardMove).not.toHaveBeenCalled();
    unmount();

    render(<MovingBoard order="sorted" onCardMove={onCardMove} />);
    expect(moveKey(link('n2'), 'ArrowDown')).toBe(false);
    expect(said()).toBe(defaultKanbanLabels.orderSorted);
    expect(moveKey(link('n2'), 'ArrowDown', { repeat: true })).toBe(false);
    expect(live()).toBe(defaultKanbanLabels.orderSorted);
    expect(onCardMove).not.toHaveBeenCalled();
  });

  it('moves again from the data of the last commit when the key repeats', () => {
    const onCardMove = vi.fn();
    render(<MovingBoard answer="now" onCardMove={onCardMove} />);
    link(N1).focus();
    expect(moveKey(link(N1), 'ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(link(N1));
    expect(moveKey(link(N1), 'ArrowDown', { repeat: true })).toBe(false);
    expect(onCardMove).toHaveBeenCalledTimes(2);
    expect(onCardMove.mock.calls[1]![0]).toEqual({
      card: 'n1',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'negotiation', index: 2, after: 'n3', before: 'n4' },
    });
  });
});

describe('focus after a move', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the card to its new place, and marks it for a second', () => {
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard answer="now" controls={controls} />);
    const before = link(N1);
    before.focus();
    moveKey(before, 'ArrowRight');
    const moved = link(N1);
    expect(moved).not.toBe(before);
    expect(moved.closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(moved);
    expect(marked()).toEqual([item(N1)]);
    // Another render of the app does not take the mark off.
    act(() => void vi.advanceTimersByTime(500));
    act(() => controls.current!.setSummary('won', '2 tỷ ₫'));
    expect(marked()).toEqual([item(N1)]);
    act(() => void vi.advanceTimersByTime(499));
    expect(marked()).toEqual([item(N1)]);
    act(() => void vi.advanceTimersByTime(1));
    expect(marked()).toEqual([]);

    // A later move takes the mark over, with a second of its own.
    link('n2').focus();
    moveKey(link('n2'), 'ArrowRight');
    expect(marked()).toEqual([item('n2')]);
    act(() => void vi.advanceTimersByTime(600));
    link('n3').focus();
    moveKey(link('n3'), 'ArrowRight');
    expect(document.activeElement).toBe(link('n3'));
    expect(marked()).toEqual([item('n3')]);
    act(() => void vi.advanceTimersByTime(400));
    expect(marked()).toEqual([item('n3')]);
    act(() => void vi.advanceTimersByTime(600));
    expect(marked()).toEqual([]);
  });

  it('marks the moved card only, not a later card with the same value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const columns = [
      {
        value: 'a',
        title: 'A',
        cards: [
          { value: 'x', title: 'x', href: '#x' },
          { value: 'y', title: 'y', href: '#y' },
        ],
      },
      { value: 'b', title: 'B', cards: [{ value: 'x', title: 'x again', href: '#x-again' }] },
    ];
    const { unmount } = render(<MovingBoard columns={columns} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('two cards with the same value'));
    link('x').focus();
    moveKey(link('x'), 'ArrowDown');
    expect(document.activeElement).toBe(link('x'));
    expect(marked()).toEqual([item('x')]);
    unmount();

    // A card that the app locks as it lands (a won deal) is still the card that moved.
    function LocksWon() {
      const [won, setWon] = useState(false);
      return (
        <Kanban aria-label="B" onCardMove={() => setWon(true)}>
          <KanbanColumn value="open" title="Open">
            {won ? null : <KanbanCard value="d" title="Deal" href="#d" />}
          </KanbanColumn>
          <KanbanColumn value="won" title="Won">
            {won ? <KanbanCard value="d" title="Deal" href="#d" locked /> : null}
          </KanbanColumn>
        </Kanban>
      );
    }
    render(<LocksWon />);
    link('Deal').focus();
    moveKey(link('Deal'), 'ArrowRight');
    expect(link('Deal').closest('section')).toBe(region('Won'));
    expect(document.activeElement).toBe(link('Deal'));
    expect(marked()).toEqual([item('Deal')]);
  });

  it('follows a card moved into a collapsed column to its strip, with no mark', () => {
    render(<MovingBoard answer="now" />);
    item('w2').focus();
    moveKey(item('w2'), 'ArrowRight');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chốt thua, 3 cards' }));
    expect(marked()).toEqual([]);
    expect(said()).toBe('w2 moved to the top of Chốt thua, which is collapsed');
  });

  it('scrolls a card that keeps the focus into view at its new place', () => {
    // React gives the focus back to an element it moves within its parent, and puts back the
    // scroll of every ancestor; the menu gives the focus back without scrolling. A `focus()` on an
    // element that has the focus scrolls nothing. jsdom has no scrollIntoView: it is noted here.
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    onTestFinished(() => {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });
    render(<MovingBoard answer="now" />);
    link(N1).focus();
    moveKey(link(N1), 'ArrowDown');
    expect(document.activeElement).toBe(link(N1));
    expect(scrolled).toEqual([item(N1), link(N1)]);
    expect(marked()).toEqual([item(N1)]);
    // A plain card has the focus itself: there is nothing more to show.
    scrolled.length = 0;
    item('p1').focus();
    moveKey(item('p1'), 'ArrowDown');
    expect(scrolled).toEqual([item('p1')]);
  });

  it('scrolls a card to its new column in a shadow root, whose host the page says is focused', () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => {
      host.remove();
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });
    const shadow = host.attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    render(<MovingBoard answer="now" />, { container });
    const card = () =>
      [...shadow.querySelectorAll<HTMLElement>('li.flg-kanban-card')].find((li) =>
        li.textContent!.includes('p1'),
      )!;
    card().focus();
    scrolled.length = 0;
    moveKey(card(), 'ArrowRight');
    expect(card().closest('section')!.textContent).toContain('Tiếp cận');
    expect(shadow.activeElement).toBe(card());
    expect(document.activeElement).toBe(host);
    expect(scrolled).toEqual([card()]);
  });

  it('leaves the focus where it is when the app does not move the card', () => {
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard answer="never" controls={controls} />);
    const n2 = link('n2');
    n2.focus();
    expect(moveKey(n2, 'ArrowUp')).toBe(false);
    expect(document.activeElement).toBe(n2);
    expect(marked()).toEqual([]);
    expect(said()).toBe('n2 moved to Đàm phán, position 1 of 4');
    // A later commit that changes something else: the focus does not jump.
    act(() => controls.current!.addCard('contact', { value: 'c3', title: 'c3' }));
    expect(document.activeElement).toBe(n2);
    expect(marked()).toEqual([]);
  });

  it('follows an answer that comes after an await, past an unrelated render', async () => {
    const controls = createRef<MovingBoardControls>();
    let answer = () => {};
    render(
      <MovingBoard
        controls={controls}
        answer={(apply) => {
          answer = apply;
        }}
      />,
    );
    const before = link(N1);
    before.focus();
    moveKey(before, 'ArrowRight');
    act(() => controls.current!.setSummary('negotiation', '4,58 tỷ ₫'));
    expect(document.activeElement).toBe(before);
    expect(marked()).toEqual([]);
    await act(async () => {
      await Promise.resolve();
      answer();
    });
    const moved = link(N1);
    expect(moved.closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(moved);
    expect(marked()).toEqual([item(N1)]);
  });

  it('follows a late answer inside its column past a render that changes the layout', () => {
    const controls = createRef<MovingBoardControls>();
    let answer = () => {};
    render(
      <MovingBoard
        controls={controls}
        answer={(apply) => {
          answer = apply;
        }}
      />,
    );
    const n1 = link(N1);
    n1.focus();
    moveKey(n1, 'ArrowDown');
    act(() => controls.current!.addCard('prospect', { value: 'p3', title: 'p3' }));
    expect(document.activeElement).toBe(n1);
    expect(marked()).toEqual([]);
    act(() => answer());
    expect(document.activeElement).toBe(n1);
    const cards = [...region('Đàm phán').querySelectorAll('li.flg-kanban-card')];
    expect(cards.indexOf(item(N1))).toBe(1);
    expect(marked()).toEqual([item(N1)]);
  });

  it('keeps the focus where the user took it before the answer', () => {
    let answer = () => {};
    const late = (apply: () => void) => {
      answer = apply;
    };
    const { unmount } = render(
      <>
        <input aria-label="Search" />
        <MovingBoard answer={late} />
      </>,
    );
    link(N1).focus();
    moveKey(link(N1), 'ArrowRight');
    const search = screen.getByRole('textbox', { name: 'Search' });
    search.focus();
    act(() => answer());
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(search);
    expect(marked()).toEqual([]);
    unmount();

    // The same with the focus on another card of the board.
    render(<MovingBoard answer={late} />);
    link(N1).focus();
    moveKey(link(N1), 'ArrowRight');
    const n2 = link('n2');
    n2.focus();
    act(() => answer());
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(n2);
    expect(marked()).toEqual([]);
  });

  it('follows a late answer when the focus has gone nowhere meanwhile', async () => {
    let answer = () => {};
    render(
      <MovingBoard
        answer={(apply) => {
          answer = apply;
        }}
      />,
    );
    link(N1).focus();
    moveKey(link(N1), 'ArrowRight');
    // A press on the page outside any control: the focus goes to the body, and the board lets go.
    await act(async () => {
      link(N1).blur();
    });
    expect(document.activeElement).toBe(document.body);
    act(() => answer());
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(link(N1));
    expect(marked()).toEqual([item(N1)]);
  });

  it('stops the mark timer when the board goes', () => {
    // Counted on the fake clock, not with a spy on `globalThis.setTimeout`: the top-level
    // `vi.restoreAllMocks()` of a later test would put back the fake that the spy wrapped, long
    // after `vi.useRealTimers()`, and a later test on real timers would wait forever.
    const { unmount } = render(<MovingBoard answer="now" />);
    link(N1).focus();
    moveKey(link(N1), 'ArrowRight');
    expect(marked()).toEqual([item(N1)]);
    // The sentence of the live region comes a task later, and its render asks the scroll edges for
    // a frame: once both have run, the mark timer is the only one left.
    act(() => void vi.advanceTimersByTime(0));
    act(() => void vi.advanceTimersByTime(100));
    expect(marked()).toEqual([item(N1)]);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.skipIf(Activity === undefined)(
    'takes the mark off a card that an Activity hid and showed again',
    () => {
      const Hideable = Activity!;
      const page = (mode: 'visible' | 'hidden') => (
        <Hideable mode={mode}>
          <MovingBoard answer="now" />
        </Hideable>
      );
      const { rerender } = render(page('visible'));
      link(N1).focus();
      moveKey(link(N1), 'ArrowRight');
      expect(marked()).toEqual([item(N1)]);
      act(() => void vi.advanceTimersByTime(300));
      // A route kept by Next 16: the effects are cleaned up and run again, the state is kept.
      rerender(page('hidden'));
      act(() => void vi.advanceTimersByTime(2000));
      rerender(page('visible'));
      act(() => void vi.advanceTimersByTime(MOVED_MS));
      expect(marked()).toEqual([]);
    },
  );

  describe('confirmed by the OK of a modal drawn after the board', () => {
    /**
     * Renders the board with a modal after it, which asks before each move. The modal closes in a
     * layout effect of its own, after the board has followed the card in its own: the page is still
     * inert then. jsdom has no inert page, so the modal refuses the focus outside itself while it is
     * open, as a browser does. As it closes, it gives the focus back without scrolling to the
     * element that had it when it opened, if that is still in the document, as `Dialog` does.
     * Presses `key` on the link of `N1`, then returns a press of OK.
     */
    const askFirst = (key: string) => {
      let inert = false;
      const focus = HTMLElement.prototype.focus;
      vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
        this: HTMLElement,
        options?: FocusOptions,
      ) {
        if (!inert || this.closest('[data-modal]')) focus.call(this, options);
      });
      function Modal({ open, children }: { open: boolean; children: ReactNode }) {
        const previous = useRef<Element | null>(null);
        useLayoutEffect(() => {
          inert = open;
          if (open) {
            previous.current = document.activeElement;
          } else if (previous.current instanceof HTMLElement && previous.current.isConnected) {
            previous.current.focus({ preventScroll: true });
          }
        }, [open]);
        return open ? <div data-modal="">{children}</div> : null;
      }
      function AskFirst() {
        const [apply, setApply] = useState<(() => void) | null>(null);
        return (
          <>
            <MovingBoard answer={(next) => setApply(() => next)} />
            <Modal open={apply !== null}>
              <button
                type="button"
                onClick={() => {
                  apply?.();
                  setApply(null);
                }}
              >
                OK
              </button>
            </Modal>
          </>
        );
      }
      render(<AskFirst />);
      link(N1).focus();
      moveKey(link(N1), key);
      const ok = screen.getByRole('button', { name: 'OK' });
      ok.focus();
      expect(document.activeElement).toBe(ok);
      return async () => {
        await act(async () => {
          fireEvent.click(ok);
        });
        expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
      };
    };

    it('follows a card that it moves to another column as it closes', async () => {
      await askFirst('ArrowRight')();
      expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
      expect(document.activeElement).toBe(link(N1));
      expect(marked()).toEqual([item(N1)]);
    });

    it('marks a card that it moves within its column, and scrolls it into view', async () => {
      // The `<li>` stays, so the modal gives the focus back to the card at its new place before
      // the board looks again, and without scrolling. jsdom has no scrollIntoView: it is noted here.
      const scrolled: Element[] = [];
      Element.prototype.scrollIntoView = function (this: Element) {
        scrolled.push(this);
      };
      onTestFinished(() => {
        delete (Element.prototype as Partial<Element>).scrollIntoView;
      });
      const ok = askFirst('ArrowDown');
      const before = link(N1);
      await ok();
      expect(link(N1)).toBe(before);
      expect(item('n2').nextElementSibling).toBe(item(N1));
      expect(document.activeElement).toBe(link(N1));
      expect(scrolled).toEqual([item(N1), link(N1)]);
      expect(marked()).toEqual([item(N1)]);
    });
  });

  describe('in a view transition that waits for a font', () => {
    /**
     * Makes the commit of a transition a view transition whose update waits for a font, as a
     * browser does when a font starts to load during the commit: React changes the DOM, then runs
     * the layout effects 500 ms later.
     */
    const waitForFont = () => {
      let reads = 0;
      Object.assign(document, {
        startViewTransition: ({ update }: { update: () => unknown }) => {
          const done = new Promise((resolve) => setTimeout(resolve, 0)).then(() => update());
          const ready = done.then(
            () => {},
            () => {},
          );
          return { ready, finished: ready, updateCallbackDone: done, skipTransition() {} };
        },
      });
      Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
          get status() {
            return reads++ === 0 ? 'loaded' : 'loading';
          },
          ready: new Promise(() => {}),
        },
      });
      Object.assign(document.documentElement, {
        getAnimations: () => [],
        animate: () => ({ cancel() {}, finished: Promise.resolve() }),
      });
    };
    const wait = (ms: number) =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });

    afterEach(() => {
      const doc = document as unknown as Record<string, unknown>;
      const html = document.documentElement as unknown as Record<string, unknown>;
      delete doc.startViewTransition;
      delete doc.fonts;
      delete html.getAnimations;
      delete html.animate;
    });

    it.runIf(IS_REACT_19)(
      'keeps the focus on the board when its commit is a view transition that waits for a font',
      async () => {
        waitForFont();
        const controls = createRef<MovingBoardControls>();
        render(
          <ViewTransition>
            <MovingBoard controls={controls} />
          </ViewTransition>,
        );
        const n2 = link('n2');
        n2.focus();
        await act(async () => {
          startTransition(() => controls.current!.removeCard('n2'));
        });
        await wait(100);
        // The DOM has changed and the focus has dropped to the page; the layout effects wait.
        expect(n2.isConnected).toBe(false);
        expect(document.activeElement).toBe(document.body);
        await wait(500);
        expect(document.activeElement).toBe(link('n3'));
      },
    );

    it.runIf(IS_REACT_19)('follows a move answered in a view transition', async () => {
      waitForFont();
      render(
        <ViewTransition>
          <MovingBoard answer={(apply) => startTransition(apply)} />
        </ViewTransition>,
      );
      link(N1).focus();
      moveKey(link(N1), 'ArrowRight');
      await wait(100);
      // The card is in its new column and the focus on the page; the layout effects wait.
      expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
      expect(document.activeElement).toBe(document.body);
      await wait(500);
      expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
      expect(document.activeElement).toBe(link(N1));
      expect(marked()).toEqual([item(N1)]);
    });

    it.runIf(IS_REACT_19)(
      'lets go of a card whose focus went to the page while the commit waited',
      async () => {
        waitForFont();
        const controls = createRef<MovingBoardControls>();
        render(
          <ViewTransition>
            <MovingBoard controls={controls} />
          </ViewTransition>,
        );
        const n2 = link('n2');
        n2.focus();
        await act(async () => {
          startTransition(() => controls.current!.removeCard('n3'));
        });
        await wait(100);
        expect(n2.isConnected).toBe(true);
        // A press on the page outside any control, while the layout effects wait.
        n2.blur();
        await wait(500);
        // The app takes the card out later: the focus stays on the page.
        act(() => controls.current!.removeCard('n2'));
        expect(document.activeElement).toBe(document.body);
      },
    );
  });
});
