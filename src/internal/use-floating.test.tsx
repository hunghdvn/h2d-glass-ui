import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDiscardable } from '../../tests/discarded-render';
import { useFloating } from './use-floating';

function Harness({ open }: { open: boolean }) {
  const reference = useRef<HTMLButtonElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  useFloating({
    open,
    reference: () => reference.current,
    floating,
    side: 'bottom',
    align: 'start',
    offset: 4,
  });
  return (
    <div data-testid="menu">
      <button ref={reference} type="button">
        Trigger
      </button>
      <div ref={floating} data-testid="floating" />
    </div>
  );
}

/** A running animation that ends, or is cancelled, when the test says so. */
function animation() {
  let end = () => {};
  let cancel = () => {};
  const finished = new Promise<void>((resolve, reject) => {
    end = resolve;
    cancel = () => reject(new DOMException('The animation was cancelled.', 'AbortError'));
  });
  const value = {
    playState: 'running',
    effect: { getComputedTiming: () => ({ endTime: 200 }) },
    finished,
  } as unknown as Animation;
  return { value, end, cancel };
}

/** Lets computePosition, which is async, write its result. */
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

/** Renders it closed, gives the element around the reference `running`, then opens it. */
async function openWhile(running: Animation) {
  const view = render(<Harness open={false} />);
  view.getByTestId('menu').getAnimations = () => [running];
  view.rerender(<Harness open />);
  await flush();
  const floating = view.getByTestId('floating');
  expect(floating.dataset.side).toBe('bottom');
  // Marks the first placement, so a later one shows.
  floating.dataset.side = 'stale';
  return { ...view, floating };
}

describe('useFloating', () => {
  // jsdom has no Web Animations.
  beforeEach(() => {
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      writable: true,
      value: () => [],
    });
  });
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).getAnimations;
  });

  it('places it again once an animation moving the reference has ended', async () => {
    const slide = animation();
    const { floating } = await openWhile(slide.value);
    await flush();
    expect(floating.dataset.side).toBe('stale');
    slide.end();
    await flush();
    expect(floating.dataset.side).toBe('bottom');
  });

  it('places it again when that animation is cancelled instead', async () => {
    const slide = animation();
    const { floating } = await openWhile(slide.value);
    slide.cancel();
    await flush();
    expect(floating.dataset.side).toBe('bottom');
  });

  it('does not measure or place it once it has closed', async () => {
    const slide = animation();
    const { floating, getByRole, rerender } = await openWhile(slide.value);
    rerender(<Harness open={false} />);
    const measure = vi.spyOn(getByRole('button'), 'getBoundingClientRect');
    slide.end();
    await flush();
    expect(measure).not.toHaveBeenCalled();
    expect(floating.dataset.side).toBe('stale');
  });
});

function Listbox({ open, onPlaced }: { open: boolean; onPlaced?: () => void }) {
  const reference = useRef<HTMLButtonElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  useFloating({
    open,
    reference: () => reference.current,
    floating,
    side: 'bottom',
    align: 'start',
    offset: 6,
    maxHeight: 320,
    matchWidth: true,
    onPlaced,
  });
  return (
    <>
      <button ref={reference} type="button">
        Trigger
      </button>
      <div ref={floating} data-testid="floating" />
    </>
  );
}

describe('useFloating sizing and onPlaced', () => {
  it('makes the element at least as wide as the reference, and caps its height', async () => {
    const view = render(<Listbox open={false} />);
    view.getByRole('button').getBoundingClientRect = () =>
      DOMRect.fromRect({ width: 240, height: 34 });
    view.rerender(<Listbox open />);
    await flush();
    const floating = view.getByTestId('floating');
    expect(floating.style.minWidth).toBe('240px');
    expect(floating.style.maxHeight).not.toBe('');
  });

  it('calls onPlaced once per opening, after the first placement', async () => {
    const onPlaced = vi.fn();
    const view = render(<Listbox open={false} onPlaced={onPlaced} />);
    view.rerender(<Listbox open onPlaced={onPlaced} />);
    expect(onPlaced).not.toHaveBeenCalled();
    await flush();
    expect(onPlaced).toHaveBeenCalledOnce();
    expect(view.getByTestId('floating').style.top).not.toBe('');
    // A second placement while it stays open does not call it again.
    window.dispatchEvent(new Event('resize'));
    await flush();
    expect(onPlaced).toHaveBeenCalledOnce();
    view.rerender(<Listbox open={false} onPlaced={onPlaced} />);
    view.rerender(<Listbox open onPlaced={onPlaced} />);
    await flush();
    expect(onPlaced).toHaveBeenCalledTimes(2);
  });

  it('calls the onPlaced of the last commit, not that of a render React threw away', async () => {
    const committed = vi.fn();
    const thrownAway = vi.fn();
    const view = renderDiscardable((discarded) => (
      <Listbox open onPlaced={discarded ? thrownAway : committed} />
    ));
    // The first placement is still on its way when the discarded render comes and goes.
    view.discard();
    await flush();
    expect(committed).toHaveBeenCalledOnce();
    expect(thrownAway).not.toHaveBeenCalled();
  });
});

/** Opens it against a trigger of the given class whose `scale` reads as given. */
async function placeAgainst(className: string, scale: string) {
  const view = render(<Harness open={false} />);
  const trigger = view.getByRole('button', { name: 'Trigger' });
  trigger.className = className;
  // Half its size about its centre: what the browser measures of a 100 by 40 button at (75, 40).
  trigger.getBoundingClientRect = () => DOMRect.fromRect({ x: 100, y: 50, width: 50, height: 20 });
  const computed = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const style = computed.call(window, el, pseudo);
    // jsdom knows nothing of the `scale` property.
    if (el === trigger) Object.defineProperty(style, 'scale', { configurable: true, value: scale });
    return style;
  });
  view.rerender(<Harness open />);
  await flush();
  return view.getByTestId('floating').style;
}

describe('useFloating against a button that shrinks while pressed', () => {
  // Room around it, so that neither flip nor shift moves it.
  beforeEach(() => {
    for (const property of ['clientWidth', 'clientHeight']) {
      Object.defineProperty(document.documentElement, property, {
        configurable: true,
        value: 1000,
      });
    }
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, 'clientWidth');
    Reflect.deleteProperty(document.documentElement, 'clientHeight');
  });

  it('places it against the box of the button at rest', async () => {
    const style = await placeAgainst('flg-button', '0.5');
    expect(style.left).toBe('75px');
    expect(style.top).toBe('84px');
  });

  it('takes the box as it is where the button does not scale', async () => {
    const style = await placeAgainst('flg-button', 'none');
    expect(style.left).toBe('100px');
    expect(style.top).toBe('74px');
  });

  it('takes the box of anything else as it is', async () => {
    const style = await placeAgainst('', '0.5');
    expect(style.left).toBe('100px');
    expect(style.top).toBe('74px');
  });
});
