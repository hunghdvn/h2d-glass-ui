import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { glide, placesOf } from './list-motion';
import { play } from './motion';

vi.mock('./motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./motion')>()),
  play: vi.fn(),
}));

let measure: ReturnType<typeof vi.fn>;

beforeEach(() => vi.mocked(play).mockClear());
afterEach(() => document.body.replaceChildren());

/** A row of 100 by 40 on the page, with its middle at a point. */
function row(x: number, y: number, duration = '300ms') {
  const el = document.body.appendChild(document.createElement('li'));
  el.style.setProperty('--flg-duration-normal', duration);
  measure = vi.fn();
  el.getBoundingClientRect = measure as unknown as () => DOMRect;
  move(el, x, y);
  return el;
}
/** Says where its middle is now, and how large it is drawn. */
function move(el: HTMLElement, x: number, y: number, width = 100, height = 40) {
  vi.mocked(el.getBoundingClientRect).mockReturnValue(
    new DOMRect(x - width / 2, y - height / 2, width, height),
  );
}
const from = () => vi.mocked(play).mock.calls.map(([, frames]) => frames[0]!.translate);

describe('placesOf', () => {
  it('writes down the middle of each row', () => {
    const [first, second] = [row(100, 40), row(100, 91)];
    expect([...placesOf([first, second])]).toEqual([
      [first, { x: 100, y: 40 }],
      [second, { x: 100, y: 91 }],
    ]);
  });

  it('measures no row that will not move, as with reduced motion', () => {
    const still = row(100, 40, '0ms');
    const places = placesOf([still]);
    glide(places);
    expect(places.size).toBe(0);
    expect(measure).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });
});

describe('glide', () => {
  it('slides a row from where it was drawn, on the spring', () => {
    const el = row(100, 40);
    const places = placesOf([el]);
    move(el, 100, 91);
    glide(places);
    expect(play).toHaveBeenCalledExactlyOnceWith(
      el,
      [{ translate: '0px -51px' }, { translate: '0 0' }],
      { easing: 'spring', delay: 0 },
    );
  });

  it('lets the row wait where it was drawn', () => {
    const el = row(100, 40);
    const places = placesOf([el]);
    move(el, 100, 91);
    glide(places, 180);
    expect(play).toHaveBeenCalledExactlyOnceWith(
      el,
      [{ translate: '0px -51px' }, { translate: '0 0' }],
      { easing: 'spring', delay: 180 },
    );
  });

  it('ends the last move of the row, which may wait and so end after this one', () => {
    const cancel = vi.fn();
    vi.mocked(play).mockReturnValueOnce({ cancel } as unknown as Animation);
    const el = row(100, 40);
    let places = placesOf([el]);
    move(el, 100, 91);
    glide(places, 180);
    places = placesOf([el]);
    glide(places);
    // It has not moved: the first one goes on.
    expect(cancel).not.toHaveBeenCalled();
    move(el, 100, 40);
    glide(places);
    expect(play).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('adds how far the row is moved already, whose place this takes', () => {
    const el = row(100, 40);
    el.style.translate = '0px 14px';
    const places = placesOf([el]);
    move(el, 100, 91);
    glide(places);
    expect(from()).toEqual(['0px -37px']);
  });

  it('reads a shift to the side alone, which the browser writes as one length', () => {
    const el = row(100, 40);
    el.style.translate = '6px';
    const places = placesOf([el]);
    move(el, 90, 40);
    glide(places);
    expect(from()).toEqual(['16px 0px']);
  });

  it('takes the middle, which a row that still grows keeps', () => {
    const el = row(100, 40);
    move(el, 100, 40, 80, 32);
    const places = placesOf([el]);
    move(el, 100, 40);
    glide(places);
    expect(play).not.toHaveBeenCalled();
  });

  it('leaves a row alone that is less than half a pixel off', () => {
    const el = row(100, 40);
    const places = placesOf([el]);
    move(el, 100.4, 39.6);
    glide(places);
    expect(play).not.toHaveBeenCalled();
  });

  it('counts in the pixels of a zoomed page, as a style does', () => {
    const el = row(100, 40);
    document.body.style.zoom = '1.25';
    try {
      const places = placesOf([el]);
      move(el, 100, 90);
      glide(places);
      expect(from()).toEqual(['0px -40px']);
    } finally {
      document.body.style.zoom = '';
    }
  });

  it('measures every row before the first one moves', () => {
    const rows = [row(100, 40), row(100, 91), row(100, 142)];
    const places = placesOf(rows);
    const order: string[] = [];
    const style = getComputedStyle;
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      order.push('read');
      return style(el);
    });
    for (const [index, el] of rows.entries()) {
      vi.mocked(el.getBoundingClientRect).mockImplementation(() => {
        order.push('read');
        return new DOMRect(50, 71 + 51 * index, 100, 40);
      });
    }
    vi.mocked(play).mockImplementation(() => {
      order.push('play');
      return null;
    });
    try {
      glide(places);
      expect(from()).toEqual(['0px -51px', '0px -51px', '0px -51px']);
      // A read after one has begun to move makes the browser work the whole list out again.
      expect(order.indexOf('play')).toBeGreaterThanOrEqual(6);
      expect(order.slice(order.indexOf('play'))).toEqual(['play', 'play', 'play']);
    } finally {
      spy.mockRestore();
      vi.mocked(play).mockReset();
    }
  });
});
