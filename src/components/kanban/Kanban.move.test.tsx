import { act, fireEvent, render, screen } from '@testing-library/react';
import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { DEAL_COLUMNS, MovingBoard } from '../../../tests/kanban-deals';
import { resetDevWarnings } from '../../internal/warn';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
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
