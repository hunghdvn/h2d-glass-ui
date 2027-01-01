import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useScrollEdges } from './use-scroll-edges';
import type { ScrollEdgesOptions } from './use-scroll-edges';

function Probe({
  items = 3,
  link = false,
  axis = 'y',
  name = { 'aria-labelledby': 'title' },
}: {
  items?: number;
  link?: boolean;
  axis?: ScrollEdgesOptions['axis'];
  name?: ScrollEdgesOptions['name'];
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  useScrollEdges(boxRef, listRef, { axis, name });
  return (
    <div data-testid="box" ref={boxRef}>
      <ol ref={listRef}>
        {Array.from({ length: items }, (_, i) => (
          <li key={i}>{i}</li>
        ))}
        {link ? (
          <li>
            <a href="#x">x</a>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

/** A box that its caller draws with a `role` and a name of its own, which the hook leaves alone. */
function NamedProbe({ link = false }: { link?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  useScrollEdges(boxRef, listRef, { axis: 'y', name: { 'aria-label': 'Hàng cột' } });
  return (
    <div data-testid="box" ref={boxRef} role="group" aria-label="Hàng cột">
      <ol ref={listRef}>
        <li>0</li>
        {link ? (
          <li>
            <a href="#x">x</a>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

/** A row on the x axis that holds a body on the y axis (`Probe`), as a board holds its columns. */
function Nested() {
  const rowRef = useRef<HTMLDivElement>(null);
  useScrollEdges(rowRef, rowRef, { axis: 'x', name: { 'aria-label': 'Hàng' } });
  return (
    <div data-testid="row" ref={rowRef}>
      <Probe />
    </div>
  );
}

interface Sizes {
  box: number;
  content: number;
}

/**
 * jsdom lays nothing out. This gives each element whose `data-testid` is a key of `all` the size
 * `box` on both axes and a content of `content` on both, and keeps each axis's scroll in range as a
 * browser does. A test changes the sizes to resize a box or its content.
 */
function mockLayouts<T extends Record<string, Sizes>>(all: T): T {
  const sizesOf = (el: Element): Sizes | undefined => all[el.getAttribute('data-testid') ?? ''];
  const max = (el: Element) => {
    const sizes = sizesOf(el);
    return sizes ? Math.max(0, sizes.content - sizes.box) : 0;
  };
  const axes = [
    ['clientHeight', 'scrollHeight', 'scrollTop'],
    ['clientWidth', 'scrollWidth', 'scrollLeft'],
  ] as const;
  for (const [client, scroll, offset] of axes) {
    const scrolled = new WeakMap<Element, number>();
    vi.spyOn(Element.prototype, client, 'get').mockImplementation(function (this: Element) {
      return sizesOf(this)?.box ?? 0;
    });
    vi.spyOn(Element.prototype, scroll, 'get').mockImplementation(function (this: Element) {
      const sizes = sizesOf(this);
      return sizes ? Math.max(sizes.box, sizes.content) : 0;
    });
    vi.spyOn(Element.prototype, offset, 'get').mockImplementation(function (this: Element) {
      return Math.min(scrolled.get(this) ?? 0, max(this));
    });
    vi.spyOn(Element.prototype, offset, 'set').mockImplementation(function (
      this: Element,
      value: number,
    ) {
      scrolled.set(this, Math.min(Math.max(value, 0), max(this)));
    });
  }
  return all;
}

/** `mockLayouts` for the one box of `Probe`. */
const mockLayout = (sizes: Sizes): Sizes => mockLayouts({ box: sizes }).box;

/** Stands in for ResizeObserver, which jsdom lacks; `resize()` reports what a browser would. */
function fakeResizeObservers() {
  const all: FakeResizeObserver[] = [];
  class FakeResizeObserver {
    readonly observed = new Set<Element>();
    readonly disconnect = vi.fn(() => this.observed.clear());
    constructor(readonly callback: ResizeObserverCallback) {
      all.push(this);
    }
    observe(target: Element) {
      this.observed.add(target);
    }
    unobserve(target: Element) {
      this.observed.delete(target);
    }
    resize() {
      const entries = Array.from(this.observed, (target) => ({ target }) as ResizeObserverEntry);
      this.callback(entries, this as unknown as ResizeObserver);
    }
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  return all;
}

const nextFrame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

/** A mutation observer hears of a change in a microtask, and the look it asks for is a frame later. */
const afterChange = async () => {
  await act(async () => {});
  await nextFrame();
};

const EDGES = ['data-overflow', 'data-at-start', 'data-at-end'];
const GROUP = ['tabindex', 'role', 'aria-labelledby', 'aria-label'];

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

describe('useScrollEdges', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('marks the edges a box has been scrolled to, a frame after the scroll', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    render(<Probe />);
    const box = screen.getByTestId('box');
    expect(box).toHaveAttribute('data-overflow', '');
    expect(box).toHaveAttribute('data-at-start', '');
    expect(box).not.toHaveAttribute('data-at-end');
    box.scrollTop = 200;
    fireEvent.scroll(box);
    // Nothing is read in the scroll event itself: the look waits for the frame.
    expect(box).toHaveAttribute('data-at-start');
    await nextFrame();
    expect(box).toHaveAttribute('data-at-end', '');
    expect(box).not.toHaveAttribute('data-at-start');
    // Within 1px of the end is the end.
    box.scrollTop = 199.5;
    fireEvent.scroll(box);
    await nextFrame();
    expect(box).toHaveAttribute('data-at-end');
    expect(box).not.toHaveAttribute('data-at-start');
  });

  it('makes a box that overflows with nothing to focus a named group that Tab reaches', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    const { rerender } = render(<Probe />);
    const box = screen.getByTestId('box');
    expect(box.tabIndex).toBe(0);
    expect(box).toHaveAttribute('tabindex', '0');
    expect(box).toHaveAttribute('role', 'group');
    expect(box).toHaveAttribute('aria-labelledby', 'title');
    expect(box).not.toHaveAttribute('aria-label');
    // A link inside is what Tab reaches; the box is no stop of its own.
    rerender(<Probe link />);
    await nextFrame();
    for (const name of GROUP) expect(box).not.toHaveAttribute(name);
    // A box that has the focus keeps its stop while it has it, so the focus does not drop.
    rerender(<Probe />);
    await nextFrame();
    act(() => box.focus());
    expect(document.activeElement).toBe(box);
    rerender(<Probe link />);
    await nextFrame();
    expect(box).toHaveAttribute('tabindex', '0');
    expect(box).toHaveAttribute('role', 'group');
    expect(box).toHaveAttribute('aria-labelledby', 'title');
    act(() => box.blur());
    await nextFrame();
    for (const name of GROUP) expect(box).not.toHaveAttribute(name);
    expect(box).toHaveAttribute('data-overflow');
  });

  it('looks again when the box loses the focus, not when a control inside it does', async () => {
    fakeResizeObservers();
    const sizes = mockLayout({ box: 100, content: 300 });
    render(<Probe link />);
    const box = screen.getByTestId('box');
    expect(box).toHaveAttribute('data-overflow');
    // The content shrinks, and nothing reports it: only a look would see it.
    sizes.content = 80;
    const link = box.querySelector('a')!;
    act(() => link.focus());
    act(() => link.blur());
    await nextFrame();
    expect(box).toHaveAttribute('data-overflow');
    fireEvent.focusOut(box);
    await nextFrame();
    expect(box).not.toHaveAttribute('data-overflow');
  });

  it('looks again when what Tab reaches inside changes without a commit of the owner', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    render(<Probe />);
    const box = screen.getByTestId('box');
    const list = box.querySelector('ol')!;
    expect(box).toHaveAttribute('tabindex', '0');
    // An item that takes a tabindex of 0 is a stop, so the box is none of its own; at -1 it is not.
    const item = list.querySelector('li')!;
    item.setAttribute('tabindex', '0');
    await afterChange();
    for (const name of GROUP) expect(box).not.toHaveAttribute(name);
    item.setAttribute('tabindex', '-1');
    await afterChange();
    expect(box).toHaveAttribute('tabindex', '0');
    expect(box).toHaveAttribute('role', 'group');
    item.removeAttribute('tabindex');
    // A link the app's own code puts in, and the href it then loses.
    const extra = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#x';
    extra.append(link);
    list.append(extra);
    await afterChange();
    for (const name of GROUP) expect(box).not.toHaveAttribute(name);
    link.removeAttribute('href');
    await afterChange();
    expect(box).toHaveAttribute('tabindex', '0');
    // A button, until it is disabled, and until it leaves.
    const button = document.createElement('button');
    extra.append(button);
    await afterChange();
    expect(box).not.toHaveAttribute('tabindex');
    button.disabled = true;
    await afterChange();
    expect(box).toHaveAttribute('tabindex', '0');
    button.disabled = false;
    await afterChange();
    expect(box).not.toHaveAttribute('tabindex');
    extra.remove();
    await afterChange();
    expect(box).toHaveAttribute('tabindex', '0');
  });

  it('gives a row its stop when a body inside stops overflowing and the row keeps its size', async () => {
    const observers = fakeResizeObservers();
    const sizes = mockLayouts({ row: { box: 100, content: 300 }, box: { box: 100, content: 104 } });
    render(<Nested />);
    const row = screen.getByTestId('row');
    const body = screen.getByTestId('box');
    // The body of plain items overflows by a few px: it is the stop, and the row is none.
    expect(body).toHaveAttribute('tabindex', '0');
    for (const name of GROUP) expect(row).not.toHaveAttribute(name);
    // The items get shorter (a font loads), which only the body's own observer reports.
    sizes.box.content = 90;
    const bodyObserver = observers.find((observer) => observer.observed.has(body))!;
    act(() => bodyObserver.resize());
    await nextFrame();
    expect(body).not.toHaveAttribute('tabindex');
    await afterChange();
    expect(row).toHaveAttribute('tabindex', '0');
    expect(row).toHaveAttribute('role', 'group');
    expect(row).toHaveAttribute('aria-label', 'Hàng');
    // And the row lets its stop go when the body overflows again.
    sizes.box.content = 300;
    act(() => bodyObserver.resize());
    await nextFrame();
    expect(body).toHaveAttribute('tabindex', '0');
    await afterChange();
    for (const name of GROUP) expect(row).not.toHaveAttribute(name);
  });

  it('measures again when the content resizes', async () => {
    const observers = fakeResizeObservers();
    const sizes = mockLayout({ box: 100, content: 80 });
    render(<Probe />);
    const box = screen.getByTestId('box');
    expect(box).not.toHaveAttribute('data-overflow');
    expect(observers).toHaveLength(1);
    expect([...observers[0]!.observed]).toEqual([box, box.querySelector('ol')]);
    sizes.content = 300;
    act(() => observers[0]!.resize());
    await nextFrame();
    expect(box).toHaveAttribute('data-overflow');
    expect(box).toHaveAttribute('data-at-start');
    expect(box).toHaveAttribute('role', 'group');
    // And the marks go when it fits again.
    sizes.content = 90;
    act(() => observers[0]!.resize());
    await nextFrame();
    for (const name of [...EDGES, ...GROUP]) expect(box).not.toHaveAttribute(name);
  });

  it('takes no row that still slides for something to scroll to', async () => {
    fakeResizeObservers();
    // 90px of rows, where a row that comes from 100px further down makes the content 190px long.
    const sizes = mockLayout({ box: 100, content: 80 });
    const { rerender } = render(<Probe />);
    const box = screen.getByTestId('box');
    const list = box.querySelector('ol')!;
    box.style.paddingBottom = '8px';
    box.getBoundingClientRect = () => new DOMRect(0, 50, 100, 100);
    let height = 82;
    list.getBoundingClientRect = () => new DOMRect(0, 50, 100, height);
    box.setAttribute('data-flg-sliding', '');
    sizes.content = 190;
    rerender(<Probe items={2} />);
    await nextFrame();
    for (const name of [...EDGES, ...GROUP]) expect(box).not.toHaveAttribute(name);
    // With more rows than there is room for it is as ever, also while they slide.
    height = 182;
    rerender(<Probe items={4} />);
    await nextFrame();
    expect(box).toHaveAttribute('data-overflow');
    expect(box).toHaveAttribute('data-at-start');
    expect(box).not.toHaveAttribute('data-at-end');
    box.scrollTop = 90;
    list.getBoundingClientRect = () => new DOMRect(0, -40, 100, height);
    fireEvent.scroll(box);
    await nextFrame();
    expect(box).toHaveAttribute('data-at-end');
  });

  it('counts no link in what only fades as something that Tab reaches', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    render(<Probe />);
    const box = screen.getByTestId('box');
    const gone = document.createElement('div');
    gone.setAttribute('data-flg-leaving', '');
    gone.innerHTML = '<a href="#x">x</a>';
    box.append(gone);
    await afterChange();
    expect(box).toHaveAttribute('tabindex', '0');
  });

  it('marks nothing while the box fits, nor in the HTML from the server', () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 80 });
    render(<Probe />);
    const box = screen.getByTestId('box');
    for (const name of [...EDGES, ...GROUP]) expect(box).not.toHaveAttribute(name);
    expect(onServer(<Probe />)).not.toMatch(/data-overflow|data-at-|tabindex|role=/);
  });

  it('reads the x axis and takes a plain name', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    render(<Probe axis="x" name={{ 'aria-label': 'Bảng' }} />);
    const box = screen.getByTestId('box');
    expect(box).toHaveAttribute('data-overflow');
    expect(box).toHaveAttribute('data-at-start');
    expect(box).toHaveAttribute('aria-label', 'Bảng');
    expect(box).not.toHaveAttribute('aria-labelledby');
    box.scrollLeft = 200;
    fireEvent.scroll(box);
    await nextFrame();
    expect(box).toHaveAttribute('data-at-end');
    expect(box).not.toHaveAttribute('data-at-start');
  });

  it('leaves an attribute that the box had before it', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    const { rerender, unmount } = render(<NamedProbe />);
    const box = screen.getByTestId('box');
    // Nothing inside is a Tab stop: the box becomes one, and keeps the role and name it had.
    expect(box).toHaveAttribute('tabindex', '0');
    expect(box.getAttribute('role')).toBe('group');
    expect(box.getAttribute('aria-label')).toBe('Hàng cột');
    // A link gives the stop to the inside: only the `tabindex` that the hook wrote goes.
    rerender(<NamedProbe link />);
    await nextFrame();
    expect(box).not.toHaveAttribute('tabindex');
    expect(box.getAttribute('role')).toBe('group');
    expect(box.getAttribute('aria-label')).toBe('Hàng cột');
    // And the same when the hook goes.
    rerender(<NamedProbe />);
    await nextFrame();
    expect(box).toHaveAttribute('tabindex', '0');
    unmount();
    expect(box).not.toHaveAttribute('tabindex');
    expect(box.getAttribute('role')).toBe('group');
    expect(box.getAttribute('aria-label')).toBe('Hàng cột');
  });

  it('works without a ResizeObserver or a MutationObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.stubGlobal('MutationObserver', undefined);
    mockLayout({ box: 100, content: 300 });
    render(<Probe />);
    expect(screen.getByTestId('box')).toHaveAttribute('data-overflow');
  });

  it('stops on unmount', async () => {
    const observers = fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    const { unmount } = render(<Probe />);
    const box = screen.getByTestId('box');
    box.scrollTop = 200;
    fireEvent.scroll(box);
    unmount();
    expect(observers[0]!.disconnect).toHaveBeenCalled();
    // The attributes the hook wrote go with it, and the frame it waited for does not come.
    await nextFrame();
    for (const name of [...EDGES, ...GROUP]) expect(box).not.toHaveAttribute(name);
    expect(() => fireEvent.scroll(box)).not.toThrow();
    await nextFrame();
    expect(box).not.toHaveAttribute('data-overflow');
  });

  it('hears no change inside after unmount', async () => {
    fakeResizeObservers();
    mockLayout({ box: 100, content: 300 });
    const { unmount } = render(<Probe />);
    const box = screen.getByTestId('box');
    // No look is waiting for a frame here, so only a stopped observer keeps the next one away.
    unmount();
    box.querySelector('li')!.setAttribute('tabindex', '0');
    await afterChange();
    for (const name of [...EDGES, ...GROUP]) expect(box).not.toHaveAttribute(name);
  });
});
