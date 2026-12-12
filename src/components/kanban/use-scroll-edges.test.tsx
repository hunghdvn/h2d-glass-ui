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

/**
 * jsdom lays nothing out. This gives the box the size `box` on both axes and a content of `content`
 * on both, and keeps each axis's scroll in range as a browser does. A test changes the sizes to
 * resize the box or its content.
 */
function mockLayout(sizes: { box: number; content: number }) {
  const isBox = (el: Element) => el.getAttribute('data-testid') === 'box';
  const max = () => Math.max(0, sizes.content - sizes.box);
  const axes = [
    ['clientHeight', 'scrollHeight', 'scrollTop'],
    ['clientWidth', 'scrollWidth', 'scrollLeft'],
  ] as const;
  for (const [client, scroll, offset] of axes) {
    const scrolled = new WeakMap<Element, number>();
    vi.spyOn(Element.prototype, client, 'get').mockImplementation(function (this: Element) {
      return isBox(this) ? sizes.box : 0;
    });
    vi.spyOn(Element.prototype, scroll, 'get').mockImplementation(function (this: Element) {
      return isBox(this) ? Math.max(sizes.box, sizes.content) : 0;
    });
    vi.spyOn(Element.prototype, offset, 'get').mockImplementation(function (this: Element) {
      return Math.min(scrolled.get(this) ?? 0, max());
    });
    vi.spyOn(Element.prototype, offset, 'set').mockImplementation(function (
      this: Element,
      value: number,
    ) {
      scrolled.set(this, Math.min(Math.max(value, 0), max()));
    });
  }
  return sizes;
}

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

  it('works without a ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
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
});
