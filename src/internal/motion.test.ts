import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { growIn, msOf, play, pop } from './motion';

const FRAMES = [{ scale: '1' }, { scale: '2' }];
let animate: ReturnType<typeof vi.fn>;

// jsdom has no Web Animations, so the method is put on for each test and taken off again.
beforeEach(() => {
  animate = vi.fn(() => ({}));
  Element.prototype.animate = animate as unknown as Element['animate'];
});
afterEach(() => {
  delete (Element.prototype as { animate?: unknown }).animate;
  document.body.replaceChildren();
});

function themed(duration = '300ms') {
  const el = document.body.appendChild(document.createElement('div'));
  el.style.setProperty('--flg-duration-normal', duration);
  el.style.setProperty('--flg-ease-spring', 'linear(0, 1)');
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
      easing: 'linear(0, 1)',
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

  it('grows from the size of a pressed button on the spring', () => {
    growIn(themed());
    expect(animate).toHaveBeenCalledWith(
      [{ scale: 'var(--flg-press-scale)' }, { scale: '1' }],
      expect.objectContaining({ easing: 'linear(0, 1)' }),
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
