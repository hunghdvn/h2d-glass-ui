import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterFrames, fakeAnimations, put } from '../../tests/fake-animations';
import { createSlidingMark } from './sliding-mark';

let motion: ReturnType<typeof fakeAnimations>;
/** What `::after` of a selected tab is laid out as. */
let bar: { width: string; height: string };

beforeEach(() => {
  motion = fakeAnimations();
  bar = { width: '62px', height: '2px' };
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
    pseudo ? (bar as CSSStyleDeclaration) : computed(el),
  );
});
afterEach(() => {
  motion.remove();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** A track at 100, 50 in the window, with a tab in each of these places in it. */
function trackOf(places: [left: number, width: number][], duration = '300ms') {
  const track = document.body.appendChild(document.createElement('div'));
  track.style.setProperty('--flg-duration-normal', duration);
  track.style.setProperty('--flg-ease-spring', 'linear(0, 1)');
  put(track, 100, 50, 400);
  const items = places.map(([left, width], index) => {
    const item = track.appendChild(document.createElement('button'));
    item.textContent = `Item ${index}`;
    put(item, 100 + left, 50, width);
    return item;
  });
  return { track, items, mark: createSlidingMark(track) };
}

const markIn = (track: HTMLElement) => track.querySelector<HTMLElement>('.flg-sliding-mark');
/** The frames and the options of one call of `animate`. */
const callOf = (index: number) => motion.animate.mock.calls[index]!;

describe('a bar', () => {
  it('slides under the tab that has it now, from under the one that had it', () => {
    const { track, items, mark } = trackOf([
      [3, 52],
      [147, 82],
    ]);
    mark.slide(items[0]!, items[1]!, 'bar');
    expect(motion.animate.mock.contexts).toEqual([items[1]]);
    const [frames, options] = callOf(0);
    // As far in from the sides of its tab as it is now: 10px of 52 on each side.
    expect(frames).toEqual([
      { translate: '-144px 0px', width: '32px' },
      { translate: '0 0', width: '62px' },
    ]);
    expect(options).toMatchObject({ pseudoElement: '::after', easing: 'linear(0, 1)' });
    // It is a part of its tab, so there is nothing to add.
    expect(track.children).toHaveLength(2);
    expect(track).not.toHaveAttribute('data-sliding');
  });

  it('slides beside a column of tabs, and its height with it', () => {
    const { track, items, mark } = trackOf([
      [0, 90],
      [0, 90],
    ]);
    track.setAttribute('aria-orientation', 'vertical');
    put(items[1]!, 100, 86, 90, 52);
    bar = { width: '2px', height: '40px' };
    mark.slide(items[0]!, items[1]!, 'bar');
    expect(callOf(0)[0]).toEqual([
      { translate: '0px -36px', height: '20px' },
      { translate: '0 0', height: '40px' },
    ]);
  });

  it('goes on from where it is drawn when the tab changes meanwhile', () => {
    const { items, mark } = trackOf([
      [0, 52],
      [100, 82],
      [200, 62],
    ]);
    mark.slide(items[0]!, items[1]!, 'bar');
    motion.animations[0]!.effect.getComputedTiming.mockReturnValue({ progress: 0.75 });
    bar = { width: '42px', height: '2px' };
    mark.slide(items[1]!, items[2]!, 'bar');
    // Three quarters of the way from 0 to 100, and from 32 to 62 wide.
    expect(callOf(1)[0][0]).toEqual({ translate: '-125px 0px', width: '54.5px' });
    expect(motion.animations[0]!.cancel).toHaveBeenCalled();
  });

  it('goes on from past its place, when the spring has carried it there', () => {
    const { items, mark } = trackOf([
      [0, 82],
      [100, 82],
    ]);
    mark.slide(items[0]!, items[1]!, 'bar');
    motion.animations[0]!.effect.getComputedTiming.mockReturnValue({ progress: 1.125 });
    mark.slide(items[1]!, items[0]!, 'bar');
    expect(callOf(1)[0][0]).toEqual({ translate: '112.5px 0px', width: '62px' });
  });

  it('starts at its tab again once it has got there', async () => {
    const { items, mark } = trackOf([
      [0, 82],
      [100, 82],
    ]);
    mark.slide(items[0]!, items[1]!, 'bar');
    motion.animations[0]!.finish();
    await motion.animations[0]!.finished;
    await afterFrames();
    mark.slide(items[1]!, items[0]!, 'bar');
    expect(callOf(1)[0][0]).toEqual({ translate: '100px 0px', width: '62px' });
  });
});

describe('a fill', () => {
  const two = () =>
    trackOf([
      [3, 60],
      [67, 80],
    ]);

  it('is an element put first in the track, which looks like the item and is where it is', () => {
    const { track, items, mark } = two();
    Object.assign(items[1]!.style, {
      backgroundColor: 'rgb(1, 2, 3)',
      borderRadius: '5px',
      boxShadow: '0px 1px 3px red',
      opacity: '0.45',
    });
    mark.slide(items[0]!, items[1]!, 'fill');
    const added = markIn(track)!;
    expect(track.querySelectorAll('.flg-sliding-mark')).toHaveLength(1);
    expect(track.firstElementChild).toBe(added);
    expect(added).toHaveAttribute('aria-hidden', 'true');
    expect(track).toHaveAttribute('data-sliding');
    const fill = added.firstElementChild as HTMLElement;
    expect(motion.animate.mock.contexts).toEqual([fill]);
    expect(fill).toHaveStyle({
      position: 'absolute',
      left: '67px',
      top: '0px',
      width: '80px',
      height: '32px',
      backgroundColor: 'rgb(1, 2, 3)',
      borderRadius: '5px',
      boxShadow: '0px 1px 3px red',
      opacity: '0.45',
    });
    expect(callOf(0)[0]).toEqual([
      { translate: '-64px 0px', width: '60px', height: '32px' },
      { translate: '0 0', width: '80px', height: '32px' },
    ]);
  });

  it('looks like its item will, when the app lets the background fade in there', () => {
    const { track, items, mark } = two();
    const item = items[1]!;
    // What the browser starts as the item is selected: its background is not there yet.
    const transitionOf = (transitionProperty: string, last = () => {}) => ({
      transitionProperty,
      finish: vi.fn(last),
    });
    const background = transitionOf('background-color', () => {
      item.style.backgroundColor = 'rgb(1, 2, 3)';
    });
    const text = transitionOf('color');
    const own = { finish: vi.fn() };
    item.getAnimations = () => [background, text, own] as unknown as Animation[];
    mark.slide(items[0]!, item, 'fill');
    expect(markIn(track)!.firstElementChild).toHaveStyle({ backgroundColor: 'rgb(1, 2, 3)' });
    // The text fades on, and what the app plays itself is not touched.
    expect(text.finish).not.toHaveBeenCalled();
    expect(own.finish).not.toHaveBeenCalled();
  });

  it('takes on the new colours when the theme changes, and does not stop', async () => {
    const { track, items, mark } = two();
    // As in tabs.css: the item has no background of its own while one slides there.
    const css = document.body.appendChild(document.createElement('style'));
    const rules = (colour: string) => `
      button { background-color: ${colour} }
      [data-sliding] button { background-color: transparent }`;
    const change = (colour: string) => {
      css.textContent = rules(colour);
      track.style.setProperty('--flg-control-bg', colour);
    };
    change('rgb(255, 255, 255)');
    mark.slide(items[0]!, items[1]!, 'fill');
    const added = markIn(track)!;
    const fill = added.firstElementChild as HTMLElement;
    const place = () =>
      ['left', 'top', 'width', 'height'].map((side) => fill.style.getPropertyValue(side));
    const before = place();
    await afterFrames();
    expect(fill).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' });
    // More than once, as a theme does that fades from one to the other, and back to the first.
    for (const colour of ['rgb(90, 90, 90)', 'rgb(1, 2, 3)', 'rgb(255, 255, 255)']) {
      change(colour);
      await afterFrames();
      expect(fill).toHaveStyle({ backgroundColor: colour });
      expect(items[1]).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)' });
    }
    expect(markIn(track)).toBe(added);
    expect(track).toHaveAttribute('data-sliding');
    expect(place()).toEqual(before);
    const { cancel, effect } = motion.animations[0]!;
    expect(motion.animations).toHaveLength(1);
    expect(cancel).not.toHaveBeenCalled();
    expect(effect.setKeyframes).not.toHaveBeenCalled();
  });

  it('has its edges where those of the items are seen: on whole pixels of the screen', () => {
    const { track, items, mark } = two();
    put(items[0]!, 184.17, 50, 77.55);
    put(items[1]!, 336.25, 50, 59.44);
    mark.slide(items[0]!, items[1]!, 'fill');
    const fill = markIn(track)!.firstElementChild as HTMLElement;
    expect(fill.style).toMatchObject({ left: '236px', width: '60px' });
    expect(callOf(0)[0][0]).toMatchObject({ translate: '-152px 0px', width: '78px' });
  });

  it.each(['finish', 'cancel'] as const)('leaves nothing behind after a %s', async (how) => {
    const { track, items, mark } = two();
    const before = track.outerHTML;
    mark.slide(items[0]!, items[1]!, 'fill');
    expect(track.outerHTML).not.toBe(before);
    motion.animations[0]![how]();
    await motion.animations[0]!.finished.catch(() => undefined);
    await afterFrames();
    expect(track.outerHTML).toBe(before);
  });

  it('is gone at once when it is ended', () => {
    const { track, items, mark } = two();
    const before = track.outerHTML;
    mark.slide(items[0]!, items[1]!, 'fill');
    mark.end();
    expect(track.outerHTML).toBe(before);
    expect(motion.animations[0]!.cancel).toHaveBeenCalled();
    expect(() => mark.end()).not.toThrow();
  });

  it('is one element however often it slides, and only the last end is its own', async () => {
    const { track, items, mark } = two();
    mark.slide(items[0]!, items[1]!, 'fill');
    motion.animations[0]!.effect.getComputedTiming.mockReturnValue({ progress: 0.5 });
    mark.slide(items[1]!, items[0]!, 'fill');
    await afterFrames();
    expect(track.querySelectorAll('.flg-sliding-mark')).toHaveLength(1);
    expect(track).toHaveAttribute('data-sliding');
    expect(callOf(1)[0][0]).toEqual({ translate: '32px 0px', width: '70px', height: '32px' });
  });

  it.each([
    ['a tab', (item: HTMLElement) => item],
    [
      'the radio in a segment',
      (item: HTMLElement) => item.appendChild(document.createElement('i')),
    ],
  ])('does not take the focus ring along, which is a shadow too: %s', (_, focusedOf) => {
    const { track, items, mark } = two();
    items[1]!.style.boxShadow = '0px 0px 0px 4px blue';
    const focused = focusedOf(items[1]!);
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':focus-visible' ? this === focused : matches.call(this, selector);
    });
    const find = Element.prototype.querySelector;
    vi.spyOn(Element.prototype, 'querySelector').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector !== ':focus-visible') return find.call(this, selector) as Element | null;
      return this !== focused && this.contains(focused) ? focused : null;
    });
    mark.slide(items[0]!, items[1]!, 'fill');
    expect((markIn(track)!.firstElementChild as HTMLElement).style.boxShadow).toBe('');
  });

  it('is counted from the start of a row that is scrolled, and as wide as all of it', () => {
    const { track, items, mark } = two();
    Object.defineProperties(track, {
      scrollLeft: { value: 40 },
      clientLeft: { value: 1 },
      clientWidth: { value: 398 },
      scrollWidth: { value: 600 },
    });
    mark.slide(items[0]!, items[1]!, 'fill');
    const added = markIn(track)!;
    expect(added.style.width).toBe('600px');
    expect((added.firstElementChild as HTMLElement).style.left).toBe('106px');
  });

  it('stays with its item, which can move and change its size meanwhile', async () => {
    const { track, items, mark } = two();
    mark.slide(items[0]!, items[1]!, 'fill');
    const { setKeyframes } = motion.animations[0]!.effect;
    await afterFrames();
    expect(setKeyframes).not.toHaveBeenCalled();
    put(items[1]!, 187, 50, 100);
    await afterFrames();
    expect((markIn(track)!.firstElementChild as HTMLElement).style).toMatchObject({
      left: '87px',
      width: '100px',
    });
    // As far from its place, and as much narrower, as when it set off.
    expect(setKeyframes).toHaveBeenLastCalledWith([
      { translate: '-64px 0px', width: '80px', height: '32px' },
      { translate: '0 0', width: '100px', height: '32px' },
    ]);
    await afterFrames();
    expect(setKeyframes).toHaveBeenCalledOnce();
  });

  it('goes with its item, when that is taken out or hidden', async () => {
    const { track, items, mark } = two();
    mark.slide(items[0]!, items[1]!, 'fill');
    items[1]!.remove();
    put(items[1]!, 0, 0, 0, 0);
    await afterFrames();
    expect(markIn(track)).toBeNull();
    expect(track).not.toHaveAttribute('data-sliding');
  });
});

describe('no slide', () => {
  const look = (track: HTMLElement) => [track.children.length, track.hasAttribute('data-sliding')];

  it('from or to an item of another track', () => {
    const [one, other] = [trackOf([[0, 50]]), trackOf([[0, 50]])];
    expect(one.mark.slide(other.items[0]!, one.items[0]!, 'fill')).toBeNull();
    expect(one.mark.slide(one.items[0]!, other.items[0]!, 'fill')).toBeNull();
    expect(motion.animate).not.toHaveBeenCalled();
    expect(look(one.track)).toEqual([1, false]);
  });

  it.each([0, 1])('when item %d is hidden', (hidden) => {
    const { track, items, mark } = trackOf([
      [0, 50],
      [50, 50],
    ]);
    put(items[hidden]!, 0, 0, 0, 0);
    expect(mark.slide(items[0]!, items[1]!, 'fill')).toBeNull();
    expect(motion.animate).not.toHaveBeenCalled();
    expect(look(track)).toEqual([2, false]);
  });

  it('with reduced motion, which measures nothing either', () => {
    const { track, items, mark } = trackOf(
      [
        [0, 50],
        [50, 50],
      ],
      '0ms',
    );
    const added = vi.spyOn(track, 'prepend');
    expect(mark.slide(items[0]!, items[1]!, 'fill')).toBeNull();
    for (const el of [track, ...items]) expect(el.getBoundingClientRect).not.toHaveBeenCalled();
    expect(added).not.toHaveBeenCalled();
    expect(look(track)).toEqual([2, false]);
  });

  it('where the browser cannot play it', () => {
    motion.animate.mockImplementation(() => {
      throw new TypeError();
    });
    const { track, items, mark } = trackOf([
      [0, 50],
      [50, 50],
    ]);
    expect(mark.slide(items[0]!, items[1]!, 'fill')).toBeNull();
    expect(look(track)).toEqual([2, false]);
  });

  it('ends one that runs all the same: its item is not the selected one any more', () => {
    const { track, items, mark } = trackOf([
      [0, 50],
      [50, 50],
      [100, 50],
    ]);
    mark.slide(items[0]!, items[1]!, 'fill');
    put(items[2]!, 0, 0, 0, 0);
    expect(mark.slide(items[1]!, items[2]!, 'fill')).toBeNull();
    expect(look(track)).toEqual([3, false]);
  });
});
