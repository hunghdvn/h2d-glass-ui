import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations } from '../../tests/fake-animations';
import { growIn, msOf, play, pop, staggerIn } from './motion';

const FRAMES = [{ scale: '1' }, { scale: '2' }];
let web: ReturnType<typeof fakeAnimations>;
let animate: ReturnType<typeof vi.fn>;

beforeEach(() => {
  web = fakeAnimations();
  animate = web.animate as unknown as typeof animate;
});
afterEach(() => {
  web.remove();
  document.body.replaceChildren();
});

function themed(duration = '300ms') {
  const el = document.body.appendChild(document.createElement('div'));
  el.style.setProperty('--flg-duration-normal', duration);
  el.style.setProperty('--flg-ease-spring', 'linear(0, 1.1, 1)');
  el.style.setProperty('--flg-ease-spring-fade', 'linear(0, 1, 1)');
  return el;
}

describe('msOf', () => {
  it.each([
    ['300ms', 300],
    ['0.3s', 300],
    [' 0ms', 0],
    ['', 0],
    ['-5ms', 0],
    ['12px', 0],
  ])('msOf(%j) is %d', (value, ms) => {
    expect(msOf(value)).toBe(ms);
  });
});

describe('play', () => {
  it('does nothing at 0ms', () => {
    expect(play(themed('0ms'), FRAMES, { easing: 'spring' })).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  it('does nothing without Web Animations', () => {
    delete (Element.prototype as { animate?: unknown }).animate;
    const el = themed();
    expect(() => pop(el)).not.toThrow();
    expect(play(el, FRAMES, { easing: 'ease-out' })).toBeNull();
  });

  it('gives up on an easing the engine cannot read', () => {
    animate.mockImplementation(() => {
      throw new TypeError();
    });
    expect(play(themed(), FRAMES, { easing: 'spring' })).toBeNull();
  });

  it('reads the duration and the spring of the element', () => {
    play(themed(), FRAMES, { easing: 'spring' });
    expect(animate).toHaveBeenCalledWith(FRAMES, {
      duration: 300,
      delay: 0,
      easing: 'linear(0, 1.1, 1)',
      fill: 'backwards',
    });
  });

  it('takes a delay and the ease-out of CSS', () => {
    play(themed(), FRAMES, { easing: 'ease-out', delay: 40 });
    expect(animate).toHaveBeenCalledWith(FRAMES, {
      duration: 300,
      delay: 40,
      easing: 'ease-out',
      fill: 'backwards',
    });
  });

  it('reads the curve that does not bounce', () => {
    const el = themed();
    el.style.setProperty('--flg-ease', 'cubic-bezier(0.2, 0, 0, 1)');
    play(el, FRAMES, { easing: 'ease' });
    expect(animate).toHaveBeenCalledWith(
      FRAMES,
      expect.objectContaining({ easing: 'cubic-bezier(0.2, 0, 0, 1)' }),
    );
  });
});

describe('pop and growIn', () => {
  it('swells a mark once, by five times what a press takes off', () => {
    const el = themed();
    pop(el);
    expect(animate.mock.contexts).toEqual([el]);
    expect(animate).toHaveBeenCalledWith(
      [{ scale: '1' }, { scale: 'calc(1 + 5 * (1 - var(--flg-press-scale)))' }, { scale: '1' }],
      expect.objectContaining({ easing: 'ease-out' }),
    );
  });

  it('swells a pseudo-element of a mark', () => {
    pop(themed(), '::after');
    expect(animate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ pseudoElement: '::after' }),
    );
  });

  it('grows from the size of a pressed button on the spring', () => {
    growIn(themed());
    expect(animate).toHaveBeenCalledWith(
      [{ scale: 'var(--flg-press-scale)' }, { scale: '1' }],
      expect.objectContaining({ easing: 'linear(0, 1.1, 1)' }),
    );
  });

  it('does nothing without an element', () => {
    expect(() => {
      pop(null);
      growIn(null);
    }).not.toThrow();
    expect(animate).not.toHaveBeenCalled();
  });
});

// jsdom lays nothing out: the sizes of a list that shows are put on by hand.
function box(el: HTMLElement, sizes: Record<string, number>) {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(el, name, { configurable: true, value });
  }
  return el;
}

describe('staggerIn', () => {
  let ends: Array<{ finish: () => void; cancel: ReturnType<typeof vi.fn<() => void>> }>;

  beforeEach(() => {
    ends = [];
    animate.mockImplementation(() => {
      let resolveIt!: () => void;
      let fail!: (reason: unknown) => void;
      const finished = new Promise<void>((resolve, reject) => {
        resolveIt = resolve;
        fail = reject;
      });
      const finish = vi.fn<() => void>(() => resolveIt());
      const cancel = vi.fn<() => void>(() => fail(new Error('cancelled')));
      ends.push({ finish, cancel });
      return { finished, finish, cancel };
    });
  });

  /** A menu of items of 30px in a panel 320px high. */
  function menu(count: number, { stagger = '26ms', scrollHeight = count * 30 } = {}) {
    const panel = themed();
    panel.className = 'flg-menu';
    panel.style.setProperty('--flg-stagger', stagger);
    box(panel, { clientHeight: 320, scrollHeight });
    const items = Array.from({ length: count }, (_, at) => {
      const item = panel.appendChild(document.createElement('div'));
      item.className = 'flg-menu-item';
      return box(item, { offsetTop: at * 30, offsetHeight: 30 });
    });
    return { panel, items };
  }

  const animated = () => animate.mock.contexts as Element[];
  const delays = () =>
    animate.mock.calls.map((call) => (call[1] as KeyframeAnimationOptions).delay as number);
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it('lets the first eight items follow one another, from below, on the spring', () => {
    const { panel, items } = menu(12);
    staggerIn(panel);
    expect(animated()).toEqual(items.slice(0, 8));
    delays().forEach((delay, at) => expect(delay).toBeCloseTo(at * 18.2));
    // Nothing at the end: a disabled item ends at the dimmed opacity of its own.
    expect(animate).toHaveBeenCalledWith(
      [
        { offset: 0, opacity: 0, easing: 'linear(0, 1, 1)' },
        { offset: 0, translate: '0 var(--flg-motion-shift)', easing: 'linear(0, 1.1, 1)' },
      ],
      expect.objectContaining({ easing: 'linear', fill: 'backwards' }),
    );
  });

  it('takes the eight that show in a list opened part of the way down', () => {
    const { panel, items } = menu(60);
    Object.defineProperty(panel, 'scrollTop', { value: 1035 });
    staggerIn(panel);
    // The 35th item ends at 1050, so its lower half shows.
    expect(animated()).toEqual(items.slice(34, 42));
  });

  it('stops at the bottom of what shows', () => {
    const { panel, items } = menu(12);
    box(panel, { clientHeight: 90 });
    staggerIn(panel);
    expect(animated()).toEqual(items.slice(0, 3));
  });

  it('adds up the offsets of an item inside a positioned wrapper', () => {
    const { panel, items } = menu(3);
    const wrapper = panel.appendChild(document.createElement('div'));
    box(wrapper, { offsetTop: 400 });
    Object.defineProperty(wrapper, 'offsetParent', { value: panel });
    wrapper.append(items[2]!);
    box(items[2]!, { offsetTop: 0 });
    Object.defineProperty(items[2]!, 'offsetParent', { value: wrapper });
    staggerIn(panel);
    expect(animated()).toEqual(items.slice(0, 2));
  });

  it('leaves the items of a submenu to the submenu', () => {
    const { panel, items } = menu(2);
    const sub = panel.appendChild(document.createElement('div'));
    sub.className = 'flg-menu';
    const inner = sub.appendChild(document.createElement('div'));
    inner.className = 'flg-menu-item';
    box(inner, { offsetTop: 60, offsetHeight: 30 });
    staggerIn(panel);
    expect(animated()).toEqual(items);
  });

  it('does nothing at a stagger of 0ms, or without a panel', () => {
    const { panel } = menu(3, { stagger: '0ms' });
    staggerIn(panel);
    staggerIn(null);
    expect(animate).not.toHaveBeenCalled();
    expect(panel).not.toHaveAttribute('data-staggering');
  });

  it('holds off the scrollbar of a panel that does not scroll, until the last item is there', async () => {
    const { panel } = menu(3);
    staggerIn(panel);
    expect(panel).toHaveAttribute('data-staggering');
    ends[0]!.finish();
    ends[1]!.finish();
    await settle();
    expect(panel).toHaveAttribute('data-staggering');
    ends[2]!.cancel();
    await settle();
    expect(panel).not.toHaveAttribute('data-staggering');
  });

  it('leaves a panel that scrolls to scroll as ever', () => {
    const { panel } = menu(12, { scrollHeight: 360 });
    staggerIn(panel);
    expect(panel).not.toHaveAttribute('data-staggering');
  });

  it('starts again on an opening that follows at once, and keeps its attribute', async () => {
    const { panel } = menu(2);
    staggerIn(panel);
    const earlier = [...ends];
    staggerIn(panel);
    for (const { cancel } of earlier) expect(cancel).toHaveBeenCalled();
    await settle();
    // The cancelled ones of the earlier opening take nothing from the later one.
    expect(panel).toHaveAttribute('data-staggering');
    ends.slice(2).forEach(({ finish }) => finish());
    await settle();
    expect(panel).not.toHaveAttribute('data-staggering');
  });

  it('ends the motion at a key, before what the key does can scroll to an item', async () => {
    const { panel } = menu(3);
    staggerIn(panel);
    let endedBefore = 0;
    panel.addEventListener('keydown', () => {
      endedBefore = ends.filter(({ finish }) => vi.mocked(finish).mock.calls.length > 0).length;
    });
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(endedBefore).toBe(3);
    await settle();
    expect(panel).not.toHaveAttribute('data-staggering');
    // Once they are over, keys are no concern of theirs.
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    for (const { finish } of ends) expect(finish).toHaveBeenCalledOnce();
  });

  // Where a real press, a tap and a real move go is in the stories of Foundation/Motion: jsdom has no
  // layout and no trusted event.
  it('leaves a click made by a script to the item it names, and stops listening at the end', async () => {
    const { panel, items } = menu(3);
    const on = vi.spyOn(document, 'addEventListener');
    const clicked = vi.fn();
    items[1]!.addEventListener('click', clicked);
    staggerIn(panel);
    items[1]!.click();
    expect(clicked).toHaveBeenCalledOnce();
    for (const { finish } of ends) expect(finish).not.toHaveBeenCalled();
    ends.forEach(({ finish }) => finish());
    await settle();
    expect(on.mock.calls.map(([type]) => type)).toEqual([
      'keydown',
      'pointermove',
      'pointerdown',
      'pointercancel',
      'pointerup',
      'click',
    ]);
    for (const [, , options] of on.mock.calls) {
      expect((options as AddEventListenerOptions).signal?.aborted).toBe(true);
    }
    vi.restoreAllMocks();
  });

  it('takes the attribute of an earlier opening with it when this one does not move', () => {
    const { panel } = menu(2);
    staggerIn(panel);
    panel.style.setProperty('--flg-stagger', '0ms');
    staggerIn(panel);
    expect(panel).not.toHaveAttribute('data-staggering');
  });
});
