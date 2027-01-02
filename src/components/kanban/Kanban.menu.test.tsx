import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEAL_COLUMNS, MovingBoard } from '../../../tests/kanban-deals';
import type { MovingBoardControls } from '../../../tests/kanban-deals';
import { resetDevWarnings } from '../../internal/warn';
import { Kbd } from '../kbd/Kbd';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanCanMove, KanbanCardLinkProps } from './Kanban';
import { W_CAN_MOVE_THROWS } from './kanban-move';

// The move menu (spec §3.5, §3.6, §3.8, §3.9, §3.12): how it opens, what it lists, what a choice
// does, where the focus goes when it closes, and when it closes by itself. jsdom has no Popover
// API: the menu shows and hides by the stand-ins below, and Esc is the browser's own close of the
// popover (`beforetoggle`, then `toggle`).

let showing: Set<Element>;

beforeEach(() => {
  resetDevWarnings();
  vi.restoreAllMocks();
  vi.useFakeTimers();
  showing = new Set();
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
  // jsdom does not lay out, so it has no scrollIntoView either (the menu keeps its item in view).
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const N1 = 'Gia hạn hợp đồng 2027';
const noMove = () => {};
const root = () => document.querySelector<HTMLElement>('.flg-kanban')!;
/** The `<li>` of the card named `name` (its title text). */
const item = (name: string, scope: ParentNode = document) =>
  [...scope.querySelectorAll<HTMLElement>('li.flg-kanban-card')].find(
    (li) => li.querySelector('.flg-kanban-card-title')?.textContent === name,
  )!;
const handle = (name: string, scope: ParentNode = document) =>
  item(name, scope).querySelector<HTMLElement>(':scope > .flg-kanban-handle')!;
const link = (name: string) => screen.getByRole('link', { name });
const region = (name: string) => screen.getByRole('region', { name });
const menuOf = (board: HTMLElement = root()) =>
  board.querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
const isOpen = (menu: HTMLElement = menuOf()) => menu.matches(':popover-open');
/** The text of an item without its icon and its shortcut. */
const label = (entry: Element) =>
  [...entry.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join('');
const radios = (menu: HTMLElement = menuOf()) => [
  ...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
];
const commands = (menu: HTMLElement = menuOf()) => [
  ...menu.querySelectorAll<HTMLElement>('[role="menuitem"]'),
];
const radio = (name: string) => radios().find((entry) => label(entry) === name)!;
const command = (name: string) => commands().find((entry) => label(entry) === name)!;
const shortcut = (entry: Element) =>
  entry.querySelector(':scope > .flg-menu-shortcut')?.textContent ?? null;
/** What a Kbd of `keys` reads, as the menu draws it away from Apple systems. */
const kbd = (keys: string) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<Kbd keys={keys} />);
  return host.textContent;
};
const live = () => root().querySelector(':scope > [aria-live="polite"]')!.textContent;
/** The live region once the sentence of the last press is set (a task after it is cleared). */
const said = () => {
  act(() => void vi.advanceTimersByTime(0));
  return live();
};
/** Runs what waits a task: the reopening of a menu, the close after its focus left. */
const tick = () => act(() => void vi.advanceTimersByTime(0));
const marked = () => [...document.querySelectorAll<HTMLElement>('li[data-moved]')];

/** A press of the mouse that ends in a click, as a browser sends it. */
const press = (target: Element) => {
  fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse', isPrimary: true });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.pointerUp(target, { button: 0, pointerType: 'mouse', isPrimary: true });
  fireEvent.mouseUp(target, { button: 0 });
  fireEvent.click(target, { button: 0, detail: 1 });
};
/** The browser's own close of the popover on Esc: `beforetoggle`, then `toggle`. */
const escape = (menu: HTMLElement = menuOf()) =>
  act(() => {
    menu.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' }));
    showing.delete(menu);
    menu.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
  });
const menuKey = (target: Element, init: KeyboardEventInit = { key: 'F10', shiftKey: true }) =>
  fireEvent.keyDown(target, init);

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

describe('the move menu', () => {
  it('opens from the handle, from Shift+F10 and from the ContextMenu key', () => {
    render(<MovingBoard />);
    const menu = menuOf();
    expect(isOpen(menu)).toBe(false);
    press(handle(N1));
    expect(isOpen(menu)).toBe(true);
    // jsdom's own style sheet hides a popover that it does not know is open, so a role query would
    // name it "": the attributes say it.
    expect(menu).toHaveAttribute('role', 'menu');
    expect(menu).toHaveAttribute('aria-label', `Move ${N1}`);
    expect(menu.id).not.toBe('');
    expect(handle(N1)).toHaveAttribute('aria-expanded', 'true');
    expect(handle(N1)).toHaveAttribute('aria-controls', menu.id);
    // On the first item that is on.
    expect(document.activeElement).toBe(radios()[0]);

    // A press on the handle of the open menu closes it.
    press(handle(N1));
    tick();
    expect(isOpen(menu)).toBe(false);
    expect(handle(N1)).toHaveAttribute('aria-expanded', 'false');
    expect(handle(N1).hasAttribute('aria-controls')).toBe(false);
    expect(document.activeElement).toBe(link(N1));

    // A press on the handle of another card opens the menu of that card.
    press(handle(N1));
    expect(isOpen(menu)).toBe(true);
    press(handle('n2'));
    tick();
    expect(isOpen(menu)).toBe(true);
    expect(menu).toHaveAttribute('aria-label', 'Move n2');
    expect(handle('n2')).toHaveAttribute('aria-expanded', 'true');
    expect(handle(N1)).toHaveAttribute('aria-expanded', 'false');
    escape(menu);
    expect(isOpen(menu)).toBe(false);

    // Enter on the handle (a screen reader's cursor): the browser's click, with no press.
    handle('n3').focus();
    fireEvent.click(handle('n3'));
    expect(isOpen(menu)).toBe(true);
    expect(menu).toHaveAttribute('aria-label', 'Move n3');
    fireEvent.click(handle('n3'));
    expect(isOpen(menu)).toBe(false);

    // Shift+F10 and the ContextMenu key on the focus point of a card; both are cancelled.
    link(N1).focus();
    expect(menuKey(link(N1))).toBe(false);
    expect(isOpen(menu)).toBe(true);
    expect(menu).toHaveAttribute('aria-label', `Move ${N1}`);
    expect(document.activeElement).toBe(radios()[0]);
    escape(menu);
    expect(menuKey(link(N1), { key: 'ContextMenu' })).toBe(false);
    expect(isOpen(menu)).toBe(true);
    escape(menu);
    item('p1').focus();
    expect(menuKey(item('p1'))).toBe(false);
    expect(menu).toHaveAttribute('aria-label', 'Move p1');
    escape(menu);
    // Shift+F10 with another modifier is not the menu key; a control of the app keeps the key.
    expect(menuKey(link(N1), { key: 'F10', shiftKey: true, ctrlKey: true })).toBe(true);
    expect(menuKey(screen.getByRole('button', { name: 'Gọi' }))).toBe(true);
    expect(isOpen(menu)).toBe(false);

    // A locked card has no menu: the key says so, once a press.
    item('w1').focus();
    expect(menuKey(item('w1'))).toBe(false);
    expect(isOpen(menu)).toBe(false);
    expect(said()).toBe("w1 is locked and can't be moved");
    expect(menuKey(item('w1'), { key: 'F10', shiftKey: true, repeat: true })).toBe(false);
    expect(live()).toBe("w1 is locked and can't be moved");
    expect(isOpen(menu)).toBe(false);
  });

  it('leaves the menu keys alone on a read-only board', () => {
    render(
      <Kanban aria-label="B">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="l" title="L" href="#l" />
        </KanbanColumn>
      </Kanban>,
    );
    expect(menuKey(link('L'))).toBe(true);
    expect(fireEvent.contextMenu(link('L'))).toBe(true);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it('cancels the contextmenu that follows the menu key, and only that one', () => {
    render(<MovingBoard />);
    const n1 = link(N1);
    n1.focus();
    menuKey(n1);
    // The browser's own for the key: to the focus point, or to the item the menu has focused.
    expect(fireEvent.contextMenu(n1)).toBe(false);
    expect(fireEvent.contextMenu(n1)).toBe(true);
    escape();
    menuKey(n1, { key: 'ContextMenu' });
    expect(fireEvent.contextMenu(document.activeElement!)).toBe(false);
    escape();

    // With no key before it, the browser's menu stays: a right press on the card.
    fireEvent.pointerDown(n1, { button: 2, pointerType: 'mouse' });
    expect(fireEvent.contextMenu(n1)).toBe(true);
    // A locked card cancels it too.
    item('w1').focus();
    menuKey(item('w1'));
    expect(fireEvent.contextMenu(item('w1'))).toBe(false);
    // A press or another key between them ends the wait.
    menuKey(item('w1'));
    fireEvent.pointerDown(item('w1'), { button: 2, pointerType: 'mouse' });
    expect(fireEvent.contextMenu(item('w1'))).toBe(true);
    menuKey(item('w1'));
    fireEvent.keyDown(item('w1'), { key: 'a' });
    expect(fireEvent.contextMenu(item('w1'))).toBe(true);
  });

  it('cancels a held menu key inside the open menu, and the contextmenu after it', () => {
    const onCardMove = vi.fn();
    render(<MovingBoard onCardMove={onCardMove} />);
    menuKey(link(N1));
    tick();
    const inside = document.activeElement!;
    expect(menuOf().contains(inside)).toBe(true);
    // The key repeats into the menu that it opened: the browser's menu must not open over it.
    expect(menuKey(inside, { key: 'F10', shiftKey: true, repeat: true })).toBe(false);
    expect(fireEvent.contextMenu(inside)).toBe(false);
    expect(menuKey(inside, { key: 'ContextMenu' })).toBe(false);
    expect(isOpen()).toBe(true);
    expect(document.activeElement).toBe(inside);
    expect(onCardMove).not.toHaveBeenCalled();
    // A right press keeps the browser's menu.
    fireEvent.pointerDown(inside, { button: 2, pointerType: 'mouse' });
    expect(fireEvent.contextMenu(inside)).toBe(true);
  });

  it('lists the columns with a check on the current one', () => {
    const canMove = vi.fn<KanbanCanMove>((_card, _from, to) => to !== 'prospect');
    const controls = createRef<MovingBoardControls>();
    const { unmount } = render(<MovingBoard canMove={canMove} controls={controls} />);
    press(handle(N1));
    // Asked once for each other column, when the menu opens.
    expect(canMove.mock.calls).toEqual([
      ['n1', 'negotiation', 'prospect'],
      ['n1', 'negotiation', 'contact'],
      ['n1', 'negotiation', 'won'],
      ['n1', 'negotiation', 'lost'],
    ]);
    const menu = menuOf();
    const group = menu.querySelector<HTMLElement>(':scope > [role="group"]')!;
    const heading = group.querySelector<HTMLElement>(':scope > .flg-menu-label')!;
    expect(heading.textContent).toBe('Move to');
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(radios().map(label)).toEqual([
      'Tiềm năng',
      'Tiếp cận',
      'Đàm phán',
      'Chốt thắng',
      'Chốt thua',
    ]);
    expect(radios().every((entry) => entry.parentElement === group)).toBe(true);
    expect(radios().map((entry) => entry.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ]);
    // The current column has the check; the others draw nothing in its place.
    expect(radio('Đàm phán').querySelectorAll('.flg-menu-item-icon svg')).toHaveLength(1);
    expect(radio('Tiếp cận').querySelector('.flg-menu-item-icon')!.children).toHaveLength(0);
    // A column that refuses is off, with the short word.
    expect(radio('Tiềm năng')).toHaveAttribute('aria-disabled', 'true');
    expect(shortcut(radio('Tiềm năng'))).toBe('Not allowed');
    // The nearest column that takes the card on each side shows the move key that goes there.
    expect(radio('Tiếp cận').querySelector(':scope > .flg-menu-shortcut > kbd.flg-kbd')).not.toBe(
      null,
    );
    expect(shortcut(radio('Tiếp cận'))).toBe(kbd('mod+shift+left'));
    expect(shortcut(radio('Chốt thắng'))).toBe(kbd('mod+shift+right'));
    expect(shortcut(radio('Đàm phán'))).toBeNull();
    expect(shortcut(radio('Chốt thua'))).toBeNull();
    for (const name of ['Tiếp cận', 'Đàm phán', 'Chốt thắng', 'Chốt thua']) {
      expect(radio(name).hasAttribute('aria-disabled')).toBe(false);
    }
    expect(document.activeElement).toBe(radio('Tiếp cận'));

    const separator = menu.querySelector(':scope > [role="separator"]');
    expect(separator).not.toBeNull();
    expect(separator!.previousElementSibling).toBe(group);
    expect(commands().map(label)).toEqual([
      'Move up',
      'Move down',
      'Move to top',
      'Move to bottom',
    ]);
    expect(commands().every((entry) => entry.parentElement === menu)).toBe(true);
    expect(commands().map(shortcut)).toEqual([
      kbd('mod+shift+up'),
      kbd('mod+shift+down'),
      null,
      null,
    ]);
    for (const entry of commands()) {
      expect(entry.querySelectorAll('.flg-menu-item-icon svg')).toHaveLength(1);
    }
    // n1 is the first card of its column.
    expect(commands().map((entry) => entry.getAttribute('aria-disabled'))).toEqual([
      'true',
      null,
      'true',
      null,
    ]);
    // Another render of the app asks nothing again.
    act(() => controls.current!.setSummary('won', '2 tỷ ₫'));
    expect(canMove).toHaveBeenCalledTimes(4);
    unmount();

    // A sorted board moves cards between columns only.
    render(<MovingBoard order="sorted" />);
    press(handle(N1));
    expect(radios()).toHaveLength(5);
    expect(menuOf().querySelector('[role="separator"]')).toBeNull();
    expect(commands()).toEqual([]);
  });

  it('follows its card through a change of the layout, with the answers it was given', () => {
    const canMove = vi.fn<KanbanCanMove>((_card, _from, to) => to !== 'archive');
    const controls = createRef<MovingBoardControls>();
    let addColumn = () => {};
    function App() {
      const [extra, setExtra] = useState(false);
      addColumn = () => setExtra(true);
      return (
        <Kanban aria-label="B" onCardMove={noMove} canMove={canMove}>
          <KanbanColumn value="todo" title="Todo">
            <KanbanCard value="x" title="X" href="#x" />
            <KanbanCard value="y" title="Y" href="#y" />
          </KanbanColumn>
          <KanbanColumn value="done" title="Done" />
          {extra ? <KanbanColumn value="archive" title="Archive" /> : null}
        </Kanban>
      );
    }
    const { unmount } = render(<App />);
    press(handle('Y'));
    expect(canMove.mock.calls).toEqual([['y', 'todo', 'done']]);
    expect(commands().map((entry) => entry.getAttribute('aria-disabled'))).toEqual([
      null,
      'true',
      null,
      'true',
    ]);
    // A column added while it is open is asked once.
    act(() => addColumn());
    expect(isOpen()).toBe(true);
    expect(radios().map(label)).toEqual(['Todo', 'Done', 'Archive']);
    expect(radio('Archive')).toHaveAttribute('aria-disabled', 'true');
    expect(canMove.mock.calls).toEqual([
      ['y', 'todo', 'done'],
      ['y', 'todo', 'archive'],
    ]);
    act(() => addColumn());
    expect(canMove).toHaveBeenCalledTimes(2);
    unmount();

    // A card put above it: the menu stays, and says where the card stands now.
    canMove.mockClear();
    const onCardMove = vi.fn();
    render(
      <MovingBoard answer="never" canMove={canMove} controls={controls} onCardMove={onCardMove} />,
    );
    press(handle(N1));
    expect(command('Move up')).toHaveAttribute('aria-disabled', 'true');
    act(() => controls.current!.addCard('negotiation', { value: 'n0', title: 'n0' }, 0));
    expect(isOpen()).toBe(true);
    expect(command('Move up').hasAttribute('aria-disabled')).toBe(false);
    expect(canMove).toHaveBeenCalledTimes(4);
    // A choice goes from where the card stands now.
    act(() => command('Move up').click());
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'negotiation', index: 0, after: null, before: 'n0' },
    });
  });

  it('disables a column whose canMove throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <MovingBoard
        canMove={(_card, _from, to) => {
          if (to === 'prospect') throw new Error('no');
          return true;
        }}
      />,
    );
    press(handle(N1));
    expect(isOpen()).toBe(true);
    expect(radio('Tiềm năng')).toHaveAttribute('aria-disabled', 'true');
    expect(shortcut(radio('Tiềm năng'))).toBe('Not allowed');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(W_CAN_MOVE_THROWS));
    expect(document.activeElement).toBe(radio('Tiếp cận'));
  });

  it('keeps the menu of each board to itself', () => {
    render(
      <>
        <MovingBoard />
        <MovingBoard />
      </>,
    );
    const [one, two] = [...document.querySelectorAll<HTMLElement>('.flg-kanban')] as [
      HTMLElement,
      HTMLElement,
    ];
    expect(one.querySelectorAll('[role="menu"]')).toHaveLength(1);
    expect(two.querySelectorAll('[role="menu"]')).toHaveLength(1);
    expect(menuOf(one).id).not.toBe(menuOf(two).id);
    press(handle(N1, one));
    expect(isOpen(menuOf(one))).toBe(true);
    expect(isOpen(menuOf(two))).toBe(false);
    expect(handle(N1, one).getAttribute('aria-controls')).toBe(menuOf(one).id);
    expect(two.querySelectorAll('.flg-kanban-handle[aria-expanded="true"]')).toHaveLength(0);
    expect(two.querySelectorAll('.flg-kanban-handle[aria-controls]')).toHaveLength(0);
    expect(menuOf(two).children).toHaveLength(0);
    escape(menuOf(one));

    // The key on the second board opens the second board's menu.
    const second = item(N1, two).querySelector<HTMLElement>('.flg-kanban-card-title')!;
    second.focus();
    menuKey(second);
    expect(isOpen(menuOf(two))).toBe(true);
    expect(isOpen(menuOf(one))).toBe(false);
    expect(handle(N1, two).getAttribute('aria-controls')).toBe(menuOf(two).id);
    expect(one.querySelectorAll('.flg-kanban-handle[aria-expanded="true"]')).toHaveLength(0);
  });

  it('renders only the card whose menu opens', () => {
    const first = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    const second = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    function App() {
      const column = useMemo(
        () => (
          <KanbanColumn value="negotiation" title="Negotiation">
            <KanbanCard value="n1" title="n1" href="#n1" renderLink={first} />
            <KanbanCard value="n2" title="n2" href="#n2" renderLink={second} />
          </KanbanColumn>
        ),
        [],
      );
      return (
        <Kanban aria-label="B" onCardMove={noMove}>
          {column}
          <KanbanColumn value="won" title="Won" />
        </Kanban>
      );
    }
    render(<App />);
    const one = first.mock.calls.length;
    const two = second.mock.calls.length;
    press(handle('n1'));
    expect(isOpen()).toBe(true);
    expect(first).toHaveBeenCalledTimes(one + 1);
    expect(second).toHaveBeenCalledTimes(two);
    escape();
    expect(isOpen()).toBe(false);
    expect(first).toHaveBeenCalledTimes(one + 2);
    expect(second).toHaveBeenCalledTimes(two);
  });

  it('writes a closed, empty menu into the server HTML', () => {
    const host = document.createElement('div');
    host.innerHTML = onServer(<MovingBoard />);
    const menus = host.querySelectorAll('.flg-kanban-menu');
    expect(menus).toHaveLength(1);
    const menu = menus[0]!;
    expect(menu.parentElement).toBe(host.querySelector('.flg-kanban'));
    expect(menu.getAttribute('role')).toBe('menu');
    expect(menu.getAttribute('popover')).toBe('auto');
    expect(menu.id).not.toBe('');
    expect(menu.hasAttribute('aria-label')).toBe(false);
    expect(menu.children).toHaveLength(0);
    const handles = [...host.querySelectorAll('.flg-kanban-handle')];
    expect(handles.length).toBeGreaterThan(0);
    for (const button of handles) {
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.hasAttribute('aria-controls')).toBe(false);
    }
  });
});

describe('a choice in the move menu', () => {
  it('moves the card and closes', () => {
    // The move Control+Shift+→ makes, on a board of its own.
    const byKeys = vi.fn();
    const keys = render(<MovingBoard answer="never" onCardMove={byKeys} />);
    fireEvent.keyDown(link(N1), { key: 'ArrowRight', ctrlKey: true, shiftKey: true });
    keys.unmount();

    const onCardMove = vi.fn();
    const first = render(<MovingBoard onCardMove={onCardMove} />);
    press(handle(N1));
    act(() => radio('Chốt thắng').click());
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 0 },
      to: { column: 'won', index: 0, after: null, before: 'w1' },
    });
    expect(onCardMove.mock.calls[0]![0]).toEqual(byKeys.mock.calls[0]![0]);
    expect(said()).toBe(`${N1} moved to Chốt thắng, position 1 of 3`);
    expect(isOpen()).toBe(false);
    expect(menuOf().children).toHaveLength(0);
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(link(N1));
    expect(marked()).toEqual([item(N1)]);
    first.unmount();

    // Within its column, from a fresh board.
    onCardMove.mockClear();
    const second = render(<MovingBoard answer="never" onCardMove={onCardMove} />);
    press(handle(N1));
    act(() => command('Move to bottom').click());
    expect(onCardMove).toHaveBeenCalledTimes(1);
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 0 },
      to: { column: 'negotiation', index: 3, after: 'n4', before: null },
    });
    expect(isOpen()).toBe(false);
    second.unmount();

    // The current column only closes the menu.
    onCardMove.mockClear();
    render(<MovingBoard onCardMove={onCardMove} />);
    press(handle(N1));
    act(() => radio('Đàm phán').click());
    expect(onCardMove).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(link(N1));
    expect(said()).toBe('');

    // Esc gives the focus to the card's focus point, never to the handle it opened from.
    handle(N1).focus();
    fireEvent.click(handle(N1));
    expect(isOpen()).toBe(true);
    escape();
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(link(N1));
    expect(onCardMove).not.toHaveBeenCalled();
  });

  it('holds the card at a new last place, so a removal later hands the focus on', () => {
    // The closing menu gives the focus to the card at its new place in a layout effect of its
    // own, before the board's: the board reads that place against the cards of this commit.
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard controls={controls} />);
    press(handle('n4'));
    act(() => radio('Chốt thắng').click());
    expect(link('n4').closest('section')).toBe(region('Chốt thắng'));
    expect(item('n4').previousElementSibling).toBe(item('w2'));
    expect(document.activeElement).toBe(link('n4'));
    act(() => controls.current!.removeCard('n4'));
    expect(document.activeElement).toBe(item('w2'));
  });

  it('leaves the focus on the card at its place when the app does not move it', () => {
    render(<MovingBoard answer="never" />);
    press(handle(N1));
    act(() => radio('Chốt thắng').click());
    expect(isOpen()).toBe(false);
    expect(link(N1).closest('section')).toBe(region('Đàm phán'));
    expect(document.activeElement).toBe(link(N1));
    expect(marked()).toEqual([]);
  });

  it('gives the focus where the keys do when it moves the card into a loading column', () => {
    // The card is not drawn there: the card now at its old place takes the focus.
    const columns = DEAL_COLUMNS.map((column) =>
      column.value === 'contact' ? { ...column, loading: true } : column,
    );
    const keys = render(<MovingBoard columns={columns} />);
    link(N1).focus();
    fireEvent.keyDown(link(N1), { key: 'ArrowLeft', ctrlKey: true, shiftKey: true });
    expect(document.activeElement).toBe(link('n2'));
    keys.unmount();

    const onCardMove = vi.fn();
    render(<MovingBoard columns={columns} onCardMove={onCardMove} />);
    press(handle(N1));
    act(() => radio('Tiếp cận').click());
    expect(onCardMove).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 0 },
      to: { column: 'contact', index: 0, after: null, before: null },
    });
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(link('n2'));
    expect(marked()).toEqual([]);
  });

  it('gives the focus to the strip of a collapsed column it moved the card to', () => {
    render(<MovingBoard />);
    item('p1').focus();
    menuKey(item('p1'));
    act(() => radio('Chốt thua').click());
    expect(said()).toBe('p1 moved to the top of Chốt thua, which is collapsed');
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Chốt thua, 3 cards' }));
    expect(marked()).toEqual([]);
  });

  it('scrolls the strip it gives the focus to into view', () => {
    // The menu gives the focus back without scrolling, before the board follows the card: a
    // `focus()` on the strip, which has it already, would scroll nothing.
    render(<MovingBoard />);
    item('p1').focus();
    menuKey(item('p1'));
    const scrolled: [Element, unknown][] = [];
    Element.prototype.scrollIntoView = function (this: Element, options?: unknown) {
      scrolled.push([this, options]);
    };
    act(() => radio('Chốt thua').click());
    const strip = screen.getByRole('button', { name: 'Chốt thua, 3 cards' });
    expect(document.activeElement).toBe(strip);
    expect(scrolled).toEqual([
      [strip, { block: 'nearest', inline: 'nearest', behavior: 'instant' }],
    ]);
  });

  it('follows a card that the app puts at another place of the chosen column', () => {
    const N2 = DEAL_COLUMNS[2]!.cards[1]!;
    const controls = createRef<MovingBoardControls>();
    // The app takes the card into the column, at its top rather than where the board asked.
    const onCardMove = vi.fn(() => {
      controls.current!.removeCard('n2');
      controls.current!.addCard('won', N2, 0);
    });
    render(<MovingBoard answer="never" controls={controls} onCardMove={onCardMove} />);
    menuKey(link('n2'));
    tick();
    const scrolled: [Element, unknown][] = [];
    Element.prototype.scrollIntoView = function (this: Element, options?: unknown) {
      scrolled.push([this, options]);
    };
    act(() => radio('Chốt thắng').click());
    expect(onCardMove).toHaveBeenCalledWith(
      expect.objectContaining({
        card: 'n2',
        to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
      }),
    );
    expect(link('n2').closest('section')).toBe(region('Chốt thắng'));
    expect(document.activeElement).toBe(link('n2'));
    expect(scrolled).toEqual(
      [item('n2'), link('n2')].map((one) => [
        one,
        { block: 'nearest', inline: 'nearest', behavior: 'instant' },
      ]),
    );
    expect(marked()).toEqual([item('n2')]);
  });
});

describe('the move menu closing by itself', () => {
  it('closes when its card leaves, when the board stops moving cards', () => {
    const controls = createRef<MovingBoardControls>();
    const { unmount } = render(<MovingBoard controls={controls} />);
    press(handle(N1));
    expect(isOpen()).toBe(true);
    act(() => controls.current!.removeCard('n1'));
    expect(isOpen()).toBe(false);
    expect(menuOf().children).toHaveLength(0);
    // The focus goes as it does when a card with the focus leaves: to the card now at its place.
    expect(document.activeElement).toBe(link('n2'));
    // Closed for good: the card coming back does not bring it back.
    act(() =>
      controls.current!.addCard('negotiation', { value: 'n1', title: N1, href: '#deal-n1' }, 0),
    );
    expect(isOpen()).toBe(false);
    expect(handle(N1)).toHaveAttribute('aria-expanded', 'false');
    unmount();

    const board = (movable: boolean, collapsed = false) => (
      <Kanban aria-label="B" onCardMove={movable ? noMove : undefined}>
        <KanbanColumn
          value="a"
          title="A"
          collapsible
          collapsed={collapsed}
          onCollapsedChange={noMove}
        >
          <KanbanCard value="x" title="X" href="#x" />
        </KanbanColumn>
        <KanbanColumn value="b" title="B" />
      </Kanban>
    );
    const { rerender } = render(board(true));
    press(handle('X'));
    expect(isOpen()).toBe(true);
    // Its card is no longer drawn: the column has collapsed. The focus goes to the strip.
    rerender(board(true, true));
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'A, 1 card' }));
    rerender(board(true));
    expect(isOpen()).toBe(false);

    press(handle('X'));
    expect(isOpen()).toBe(true);
    rerender(board(false));
    expect(document.querySelector('.flg-kanban-handle')).toBeNull();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    // The menu went with the focus in it: the card's link takes it.
    expect(document.activeElement).toBe(link('X'));
    rerender(board(true));
    expect(isOpen()).toBe(false);
    expect(handle('X')).toHaveAttribute('aria-expanded', 'false');
  });

  it('gives the focus to a neighbour when the board stops moving a card that is plain', () => {
    // A plain card of a read-only board takes no focus: the nearest card in its column that does.
    const board = (movable: boolean) => (
      <Kanban aria-label="B" onCardMove={movable ? noMove : undefined}>
        <KanbanColumn value="a" title="A">
          <KanbanCard value="p" title="P" />
          <KanbanCard value="l" title="L" href="#l" />
        </KanbanColumn>
      </Kanban>
    );
    const { rerender } = render(board(true));
    press(handle('P'));
    expect(isOpen()).toBe(true);
    rerender(board(false));
    expect(document.activeElement).toBe(link('L'));
  });

  it('gives the focus as a card that has it does when its column starts loading', () => {
    // With no menu: the link of the card leaves, and its column, with no other card drawn and no
    // collapse button, takes the focus.
    const controls = createRef<MovingBoardControls>();
    const keys = render(<MovingBoard controls={controls} />);
    link(N1).focus();
    act(() => controls.current!.setLoading('negotiation', true));
    expect(document.activeElement).toBe(region('Đàm phán'));
    keys.unmount();

    render(<MovingBoard controls={controls} />);
    press(handle(N1));
    expect(isOpen()).toBe(true);
    act(() => controls.current!.setLoading('negotiation', true));
    expect(isOpen()).toBe(false);
    expect(menuOf().children).toHaveLength(0);
    expect(document.activeElement).toBe(region('Đàm phán'));
  });

  it('closes when the app moves its card to another column, with the focus on it there', () => {
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard controls={controls} />);
    press(handle(N1));
    expect(isOpen()).toBe(true);
    act(() => {
      controls.current!.removeCard('n1');
      controls.current!.addCard('won', { value: 'n1', title: N1, href: '#deal-n1' }, 1);
    });
    expect(isOpen()).toBe(false);
    expect(menuOf().children).toHaveLength(0);
    expect(link(N1).closest('section')).toBe(region('Chốt thắng'));
    expect(handle(N1)).toHaveAttribute('aria-expanded', 'false');
    expect(handle(N1).hasAttribute('aria-controls')).toBe(false);
    expect(document.activeElement).toBe(link(N1));
  });

  it('gives the focus back from the menu itself, where a pointer that leaves puts it', () => {
    const controls = createRef<MovingBoardControls>();
    render(<MovingBoard controls={controls} />);
    press(handle(N1));
    fireEvent.pointerEnter(menuOf(), { pointerType: 'mouse' });
    fireEvent.pointerLeave(menuOf(), { pointerType: 'mouse' });
    expect(document.activeElement).toBe(menuOf());
    act(() => controls.current!.removeCard('n1'));
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(link('n2'));
  });

  it('keeps the focus in the open menu when the item that has it goes', () => {
    const { rerender } = render(<MovingBoard />);
    menuKey(link(N1));
    tick();
    command('Move down').focus();
    // A sorted board has no steps within the column: the item with the focus goes.
    rerender(<MovingBoard order="sorted" />);
    expect(isOpen()).toBe(true);
    expect(commands()).toEqual([]);
    expect(document.activeElement).toBe(radio('Tiềm năng'));
  });
});
