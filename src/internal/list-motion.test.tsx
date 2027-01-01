import { render } from '@testing-library/react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations, put } from '../../tests/fake-animations';
import {
  enterRows,
  glide,
  ListMotion,
  noteRows,
  placesOf,
  restRows,
  rowsChanged,
  slideRows,
} from './list-motion';
import type { SlideOptions } from './list-motion';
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

const THEME = {
  '--flg-duration-normal': '300ms',
  '--flg-duration-exit': '180ms',
  '--flg-stagger': '26ms',
  '--flg-ease-spring': 'linear(0, 1.1, 1)',
  '--flg-ease-spring-fade': 'linear(0, 1, 1)',
  '--flg-ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
} as CSSProperties;

/** jsdom does not take `overflow` apart. */
const SCROLLS: CSSProperties = { overflowX: 'auto', overflowY: 'auto' };

const CLOSED = 'inset(-24px -24px 100%)';
const GONE = { opacity: 0, transform: 'translate(calc(2 * var(--flg-motion-shift)))' };

/** `0` to `count - 1`. */
const upTo = (count: number) => Array.from({ length: count }, (_, index) => index);

describe('a list whose rows slide', () => {
  let fake: ReturnType<typeof fakeAnimations>;
  beforeEach(() => {
    fake = fakeAnimations();
  });
  afterEach(async () => {
    fake.animations.forEach(({ finish }) => finish());
    await settled();
    expect(document.documentElement).not.toHaveAttribute('data-flg-sliding');
    fake.remove();
    document.documentElement.scrollTop = 0;
  });

  interface RowsProps {
    ids: readonly number[];
    options?: SlideOptions | undefined;
    theme?: CSSProperties | undefined;
    around?: ((list: ReactNode) => ReactNode) | undefined;
  }

  function Rows({ ids, options, theme, around = (list) => <div>{list}</div> }: RowsProps) {
    const ref = useRef<HTMLUListElement>(null);
    return around(
      <ListMotion
        when={ids}
        list={() => ref.current}
        rowsOf={(list) => [...list.children] as HTMLElement[]}
        {...(options && { options })}
      >
        <ul
          ref={ref}
          id="list"
          className="rows"
          data-count={ids.length}
          style={{ ...THEME, ...theme }}
        >
          {ids.map((id) => (
            <li key={id} id={`row-${id}`}>
              <input name="note" aria-label={`Note ${id}`} />
              {id}
            </li>
          ))}
        </ul>
      </ListMotion>,
    );
  }

  /** Says that the rows are drawn under one another, 52px each; `off` is how far one is from there. */
  function layOut(list: HTMLElement, top = 0, off: Record<number, number> = {}) {
    put(list, 20, top, 340, list.childElementCount * 52);
    for (const [index, row] of [...list.children].entries()) {
      put(row as HTMLElement, 20, top + index * 52 + (off[Number(row.textContent)] ?? 0), 340, 52);
    }
  }

  /** Once every promise that is settled now has been heard. */
  const settled = () => new Promise((resolve) => setTimeout(resolve));

  function show(ids: readonly number[], props: Omit<RowsProps, 'ids'> = {}, top = 0) {
    const view = render(<Rows ids={ids} {...props} />);
    const list = view.container.querySelector('ul')!;
    layOut(list, top);
    /** The next rows, which are laid out before anything slides, as in a browser. */
    const change = async (next: readonly number[], nextTop = top) => {
      view.rerender(<Rows ids={next} {...props} />);
      layOut(list, nextTop);
      await settled();
    };
    return { ...view, list, change };
  }

  /** What was animated since the last call of `mockClear`. */
  const ran = () =>
    fake.animate.mock.calls.map(([frames, options], index) => ({
      row: (fake.animate.mock.contexts[index] as HTMLElement).textContent,
      frames,
      options,
    }));
  /** Where each row starts that slides. */
  const starts = () =>
    Object.fromEntries(
      ran()
        .filter(({ frames }) => frames.length === 2 && frames[1]!.translate === '0 0')
        .map(({ row, frames }) => [row, frames[0]!.translate]),
    );
  /** Of each row that is cut meanwhile: from where to where. */
  const cuts = () =>
    Object.fromEntries(
      ran()
        .filter(({ frames }) => frames[0]!.clipPath)
        .map(({ row, frames }) => {
          // The one right before the end is only for a spring that goes past it.
          const ends = frames.filter(({ offset }) => offset === undefined);
          return [row, ends.map(({ clipPath }) => clipPath)];
        }),
    );
  /** How far from its place each row begins that is new. */
  const comesFrom = () =>
    Object.fromEntries(
      ran()
        .filter(({ frames }) => frames[0]!.clipPath && frames[0]!.translate)
        .map(({ row, frames }) => [row, frames[0]!.translate]),
    );
  /** How far from where it was each row ends that is gone. */
  const goesTo = () =>
    Object.fromEntries(
      ran()
        .filter(({ frames }) => frames.at(-1)!.clipPath && frames.at(-1)!.translate)
        .map(({ row, frames }) => [row, frames.at(-1)!.translate]),
    );
  /** What the rows of one change fade in, which are gone: a box for each change. */
  const shells = () => [...document.querySelectorAll<HTMLElement>('[data-flg-leaving]')];
  /** In the first of those, what cuts the rows off, and in there the copy of the list. */
  const cutter = () => shells()[0]!.firstElementChild as HTMLElement;
  const copy = () => cutter().firstElementChild as HTMLElement;
  /** The rows that fade in there. What stands for the others is a part of the shell. */
  const left = () => [
    ...copy().querySelectorAll<HTMLElement>('[data-flg-shell] > :not([data-flg-shell])'),
  ];
  const rowIn = (list: HTMLElement, id: number) => list.querySelector<HTMLElement>(`#row-${id}`)!;

  it('shows its first rows at once', async () => {
    show([1, 2, 3, 4, 5]);
    await settled();
    expect(fake.animate).not.toHaveBeenCalled();
  });

  it('closes the gap that a row leaves', async () => {
    const { change } = show([1, 2, 3, 4, 5]);
    await change([1, 2, 4, 5]);
    expect(starts()).toEqual({ 4: '0px 52px', 5: '0px 52px' });
    expect(ran().find(({ row }) => row === '4')!.options).toEqual({
      duration: 300,
      easing: 'linear(0, 1.1, 1)',
      fill: 'backwards',
    });
  });

  it('keeps the row that React took out in an empty copy of the list, until it has faded', async () => {
    const { list, change } = show([1, 2, 3, 4, 5], {}, 100);
    const row = rowIn(list, 3);
    row.querySelector('input')!.value = 'as it was left';
    await change([1, 2, 4, 5]);
    const [shell] = shells();
    expect(shells()).toHaveLength(1);
    expect(list.nextSibling).toBe(shell);
    expect(shell).toHaveAttribute('aria-hidden', 'true');
    expect(shell).toHaveAttribute('inert');
    // The CSS of the list still reaches the row, and nothing finds the list itself twice.
    expect(copy().localName).toBe('ul');
    expect(copy()).toHaveClass('rows');
    expect(copy()).not.toHaveAttribute('id');
    expect(left()).toEqual([row]);
    // What is around that copy is nothing of the list: its corners, for one, would cut the row.
    for (const box of [shell!, cutter()]) {
      expect(box.localName).toBe('div');
      expect(box).not.toHaveAttribute('class');
      expect(box.childElementCount).toBe(1);
    }
    expect(row).not.toHaveAttribute('id');
    expect(row.querySelector('input')).not.toHaveAttribute('name');
    expect(row.querySelector('input')).toHaveValue('as it was left');
    // The rest of what keeps them out of the layout is in leaving.css.
    for (const box of [shell!, cutter(), copy()]) expect(box).toHaveAttribute('data-flg-shell');
    // Rows are seen in all of the window, and the copy is where the list is, as large as it was.
    expect(cutter()).toHaveStyle({ left: '0px', top: '0px', width: '1024px', height: '768px' });
    expect(copy()).toHaveStyle({ left: '20px', top: '100px', width: '340px', height: '260px' });
    expect(row).toHaveStyle({ left: '0px', top: '104px' });
    expect(row).toHaveStyle({ width: '340px', height: '52px' });

    const own = ran().filter((one) => one.row === '3');
    expect(own).toHaveLength(2);
    // It is covered from below, by the row that takes its place.
    expect(own[0]!.frames.at(-1)).toEqual({ clipPath: CLOSED, translate: '0px 0px' });
    expect(own[0]!.options).toMatchObject({ duration: 300, easing: 'linear(0, 1.1, 1)' });
    expect(own[1]!.frames.at(-1)).toEqual(GONE);
    expect(own[1]!.options).toMatchObject({ duration: 234, easing: 'cubic-bezier(0.4, 0, 1, 1)' });
    expect(own.map(({ options }) => options.fill)).toEqual(['forwards', 'forwards']);

    const animations = fake.animations.filter((_, index) => ran()[index]!.row === '3');
    animations[1]!.finish();
    await settled();
    expect(shell!.isConnected).toBe(true);
    animations[0]!.finish();
    await settled();
    expect(shells()).toEqual([]);
  });

  it('keeps a row that goes where it was among the others, which CSS may count', async () => {
    const { list, change } = show([1, 2, 3, 4, 5]);
    const [second, last] = [rowIn(list, 2), rowIn(list, 5)];
    await change([1, 3, 4]);
    expect(left()).toEqual([second, last]);
    expect([...copy().children].map((one) => one.textContent)).toEqual(['', '2', '', '', '5']);
    // Nothing tells the others from one another: whoever looks for a row finds it once.
    for (const one of copy().querySelectorAll(':scope > [data-flg-shell]')) {
      expect(one.outerHTML).toBe('<div data-flg-shell=""></div>');
    }
  });

  it('draws a row that goes by what the list said of itself when it had it', async () => {
    const { list, change } = show([1, 2, 3]);
    await change([1, 2]);
    // As a list that has a column for as long as one of its rows needs it.
    expect(list).toHaveAttribute('data-count', '2');
    expect(copy()).toHaveAttribute('data-count', '3');
  });

  it('takes a row that goes along with the next one that stays, or with the end', async () => {
    const { change } = show([1, 2, 3, 4, 5]);
    // 2 and 3 go: 3 moves up with 4, which 2 is covered by. 5 is the last: the end is where 4 ends.
    await change([1, 4]);
    const moves = ran().flatMap(({ row, frames }) => {
      const { clipPath, translate } = frames.at(-1)!;
      return clipPath && translate ? [[row, translate]] : [];
    });
    expect(Object.fromEntries(moves)).toEqual({
      2: '0px 0px',
      3: '0px -52px',
      5: '0px -104px',
    });
    expect(shells()).toHaveLength(1);
    expect(left()).toHaveLength(3);
  });

  it('goes nowhere when the list is empty after it', async () => {
    const { change } = show([1, 2], {}, 100);
    await change([]);
    expect(goesTo()).toEqual({ 1: '0px 0px', 2: '0px 0px' });
  });

  it('leaves the shadow of a card on the gap under it, down to the next row', async () => {
    const { list, rerender } = show([1, 2, 3, 4]);
    /** Cards, 6px apart. */
    const apart = () => {
      for (const [index, row] of [...list.children].entries()) {
        put(row as HTMLElement, 20, index * 58, 340, 52);
      }
    };
    apart();
    rerender(<Rows ids={[1, 3]} />);
    apart();
    await settled();
    expect(cuts()).toEqual({
      2: ['inset(-24px -24px -6px)', CLOSED],
      4: ['inset(-24px -24px -24px)', CLOSED],
    });
  });

  it('cuts nothing of a row at once that the next one lies over already', async () => {
    const { list, change } = show([1, 2, 3, 4]);
    // 3 is still on its way down.
    layOut(list, 0, { 3: -14 });
    await change([1, 3, 4]);
    expect(cuts()).toEqual({ 2: ['inset(-24px -24px 0px)', CLOSED] });
  });

  it('starts from where the rows were in a list that has moved to the side', async () => {
    const { list, rerender } = show([1, 2, 3, 4]);
    rerender(<Rows ids={[1, 3, 4]} />);
    layOut(list);
    for (const el of [list, ...list.children] as HTMLElement[]) {
      const { y, height } = el.getBoundingClientRect();
      put(el, 120, y, 340, height);
    }
    await settled();
    // As when something beside the list is gone too: that moves at once, and the rows with it.
    expect(starts()).toEqual({ 3: '0px 52px', 4: '0px 52px' });
  });

  it('opens new rows from one place, each down to the row under it, which it pushes', async () => {
    const { change } = show([1, 2, 3]);
    await change([1, 6, 7, 2, 3]);
    expect(starts()).toEqual({ 2: '0px -104px', 3: '0px -104px' });
    const come = ran().filter(({ row }) => row === '6' || row === '7');
    const [six, seven] = come.filter(({ frames }) => frames[0]!.clipPath);
    const open = [
      { clipPath: 'inset(-24px -24px 0.052px)', offset: 0.999 },
      { clipPath: 'inset(-24px -24px 0px)' },
    ];
    expect(six!.frames).toEqual([{ clipPath: CLOSED, translate: '0px 0px' }, ...open]);
    expect(seven!.frames).toEqual([{ clipPath: CLOSED, translate: '0px -52px' }, ...open]);
    // As the rows under them: both at once, on the same curve.
    const [slide] = ran().filter(({ row }) => row === '2');
    expect(six!.options).toEqual(slide!.options);
    expect(seven!.options).toEqual(slide!.options);
    // They fade in one after another.
    const fades = come.filter(({ frames }) => frames[0]!.opacity === 0);
    expect(fades.map(({ row, frames }) => [row, frames])).toEqual([
      ['6', [{ opacity: 0 }, {}]],
      ['7', [{ opacity: 0 }, {}]],
    ]);
    expect(fades.map(({ options }) => options.delay)).toEqual([0, 26]);
    expect(fades[0]!.options).toMatchObject({
      duration: 300,
      easing: 'linear(0, 1, 1)',
      fill: 'backwards',
    });
    expect(come).toHaveLength(4);
    expect(shells()).toEqual([]);
  });

  it.each([
    ['at the start', [1, 2], [8, 9, 1, 2], { 8: 0, 9: -58 }, { 8: -6, 9: -6 }],
    // From the bottom of the last row. Nothing is under the last one then.
    ['at the end', [1, 2], [1, 2, 8, 9], { 8: -6, 9: -64 }, { 8: -6, 9: -24 }],
    ['in two places', [1, 2, 3], [1, 8, 2, 9, 3], { 8: 0, 9: -58 }, { 8: -6, 9: -6 }],
    ['in place of a row', [1, 2, 3], [1, 8, 3], { 8: 0 }, { 8: -6, 2: -6 }],
    ['in place of two', [1, 2, 3, 4], [1, 8, 4], { 8: 0 }, { 8: -6, 2: -6, 3: -6 }],
    // The row that leaves is under it until it is gone.
    ['in place of the last one', [1, 2], [1, 8], { 8: 0 }, { 8: 0, 2: -24 }],
    ['under a row that moves up', [1, 2, 3], [2, 8, 3], { 8: 58 }, { 8: -6, 1: -6 }],
    ['after the last one, which moves up', [1, 2], [2, 8], { 8: 52 }, { 8: -24, 1: -6 }],
  ])('opens rows %s', async (_, was, now, from, edges) => {
    const { list, rerender } = show(was);
    /** Cards, 6px apart. */
    const apart = () => {
      for (const [index, row] of [...list.children].entries()) {
        put(row as HTMLElement, 20, index * 58, 340, 52);
      }
    };
    apart();
    rerender(<Rows ids={now} />);
    apart();
    await settled();
    expect(comesFrom()).toEqual(
      Object.fromEntries(Object.entries(from).map(([row, y]) => [row, `0px ${y}px`])),
    );
    expect(cuts()).toEqual(
      Object.fromEntries(
        Object.entries(edges).map(([row, edge]) => {
          const open = `inset(-24px -24px ${edge}px)`;
          return [row, row in from ? [CLOSED, open] : [open, CLOSED]];
        }),
      ),
    );
  });

  it('meets the row that a new one takes the place of at one edge', async () => {
    const { change } = show([1, 2, 3]);
    await change([1, 8, 3]);
    // The new one is cut down to where the other begins, and that goes down by as much at once.
    expect(comesFrom()).toEqual({ 8: '0px 0px' });
    expect(goesTo()).toEqual({ 2: '0px 52px' });
    expect(starts()).toEqual({});
  });

  it.each([
    // 4 stands still, and 9 goes past its place with the spring: that is 104px below where it opens.
    ['stands still', [1, 2, 3, 4], [1, 8, 9, 4], '9'],
    // 8 stands still, and 4 goes past its place, which is 52px above where it was.
    ['moves', [1, 2, 3, 4], [1, 8, 4], '8'],
  ])('stays off a row further down that %s, past the end of a spring', async (_, was, now, id) => {
    const { change } = show(was);
    await change(now);
    const { frames } = ran().find(({ row, frames: [from] }) => row === id && from!.clipPath)!;
    const [late, open] = frames
      .slice(1)
      .map((frame) => Number.parseFloat(String(frame.clipPath).slice(17)));
    expect(frames[1]!.offset).toBe(0.999);
    // From the last two frames on: a fifth past its end, the two would overlap by a fifth of 52px.
    expect(open! + (open! - late!) * 1000 * 0.2).toBeCloseTo(10.4);
  });

  it('uncovers the first row of an empty list, and lets the last one go', async () => {
    const { change } = show([]);
    await change([1]);
    expect(comesFrom()).toEqual({ 1: '0px 0px' });
    expect(ran()).toHaveLength(2);
    expect(shells()).toEqual([]);
    fake.animate.mockClear();
    await change([]);
    expect(ran().map(({ row }) => row)).toEqual(['1', '1']);
    expect(ran()[0]!.frames.at(-1)!.translate).toBe('0px 0px');
    expect(shells()).toHaveLength(1);
  });

  it('slides rows that change places', async () => {
    const { change } = show([1, 2, 3, 4, 5]);
    await change([1, 4, 3, 2, 5]);
    expect(starts()).toEqual({ 2: '0px -104px', 4: '0px 104px' });
    expect(ran()).toHaveLength(2);
    expect(shells()).toEqual([]);
  });

  describe('does nothing', () => {
    const few = [1, 2, 3, 4, 5];
    const cases: [string, readonly number[], readonly number[], Omit<RowsProps, 'ids'>?][] = [
      ['when the rows are the same', few, [...few]],
      ['when more than 8 rows go', upTo(12), [0, 1, 2]],
      ['when more than 8 rows come', [0, 1, 2], upTo(12)],
      ['when there were more than 200 rows', upTo(201), upTo(201).filter((id) => id !== 2)],
      ['when there are more than 200 rows now', upTo(200), [200, ...upTo(200)]],
      ['at 0ms', few, [1, 2, 4, 5], { theme: { '--flg-duration-normal': '0ms' } as CSSProperties }],
      ['when no row stays', few, [6, 7, 8]],
      ['when the row that goes is out of sight', upTo(30), upTo(30).filter((id) => id !== 20)],
      ['when the row that comes is out of sight', upTo(30), [...upTo(30), 30]],
      ['when the row that moves is out of sight', upTo(30), [...upTo(28), 29, 28]],
      ['when more than one moved, for `one`', few, [5, 4, 3, 2, 1], { options: { order: 'one' } }],
    ];
    it.each(cases)('%s', async (_, before, after, props) => {
      const { change } = show(before, props);
      await change(after);
      expect(fake.animate).not.toHaveBeenCalled();
      expect(shells()).toEqual([]);
    });

    it('in a page that is hidden, or without Web Animations', () => {
      const { list } = show(few);
      const rows = [...list.children] as HTMLElement[];
      expect(noteRows(list, rows)).not.toBeNull();
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      expect(noteRows(list, rows)).toBeNull();
      enterRows(list, rows);
      hidden.mockRestore();
      const { animate } = fake;
      fake.remove();
      expect(noteRows(list, rows)).toBeNull();
      expect(() => enterRows(list, rows)).not.toThrow();
      expect(animate).not.toHaveBeenCalled();
    });

    it('when a row above and one below what is seen change places', async () => {
      const { list, change } = show(upTo(40), {}, -520);
      const after = upTo(40).filter((id) => id !== 2);
      await change([...after.slice(0, 35), 2, ...after.slice(35)]);
      expect(list.children).toHaveLength(40);
      expect(fake.animate).not.toHaveBeenCalled();
    });

    it('when it is a list that has left the page', async () => {
      const { list, rerender, unmount } = show(few);
      rerender(<Rows ids={[1, 2, 4, 5]} />);
      layOut(list);
      unmount();
      await settled();
      expect(fake.animate).not.toHaveBeenCalled();
    });
  });

  it('slides for `one` when a row goes from the start to the end', async () => {
    const { change } = show([1, 2, 3, 4, 5], { options: { order: 'one' } });
    await change([2, 3, 4, 5, 1]);
    expect(starts()).toMatchObject({ 1: '0px -208px', 2: '0px 52px', 5: '0px 52px' });
    fake.animate.mockClear();
    await change([1, 2, 3, 4, 5]);
    expect(starts()).toMatchObject({ 1: '0px 208px', 5: '0px -52px' });
  });

  it('moves only what is seen, and no more than 60 rows', async () => {
    const { change, unmount } = show(upTo(200));
    await change(upTo(200).filter((id) => id !== 2));
    // 768px of a window: up to the row that starts at 780 and comes to 728.
    expect(Object.keys(starts())).toEqual(upTo(16).slice(3).map(String));
    unmount();
    fake.animate.mockClear();
    vi.stubGlobal('innerHeight', 100_000);
    try {
      const tall = show(upTo(200));
      await tall.change(upTo(200).filter((id) => id !== 2));
      expect(Object.keys(starts())).toHaveLength(60);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('counts the new rows among those 60', async () => {
    const { change } = show(upTo(100));
    vi.stubGlobal('innerHeight', 100_000);
    try {
      await change([100, 101, 102, ...upTo(100)]);
      expect(Object.keys(cuts())).toEqual(['100', '101', '102']);
      expect(Object.keys(starts())).toHaveLength(57);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['under a new one', [1, 2, 3], [1, 8, 2, 3], { 8: 0 }, {}, { 8: [CLOSED, -6] }],
    ['over a new one', [1, 2], [1, 2, 8], { 8: -6 }, {}, { 8: [CLOSED, -24] }],
    ['under a new one, at the end', [1, 2], [1, 8, 2], { 8: -6 }, {}, { 8: [CLOSED, -24] }],
    ['under one that goes', [1, 9, 2, 3], [1, 2, 3], {}, { 9: 0 }, { 9: [-6, CLOSED] }],
    ['under one that goes, at the end', [1, 9, 2], [1, 2], {}, { 9: -6 }, { 9: [-24, CLOSED] }],
  ])('looks past a row that is not drawn: %s', async (_, was, now, from, to, edges) => {
    const { list, rerender } = show(was);
    /** Cards, 6px apart, but for 2, which an app has hidden. */
    const layDrawn = () => {
      const rows = [...list.children] as HTMLElement[];
      put(rowIn(list, 2), 0, 0, 0, 0);
      rows
        .filter((row) => row !== rowIn(list, 2))
        .forEach((row, index) => put(row, 20, 400 + index * 58, 340, 52));
    };
    layDrawn();
    rerender(<Rows ids={now} />);
    layDrawn();
    await settled();
    const by = (rows: Record<string, number>) =>
      Object.fromEntries(Object.entries(rows).map(([row, y]) => [row, `0px ${y}px`]));
    expect(comesFrom()).toEqual(by(from));
    expect(goesTo()).toEqual(by(to));
    expect(cuts()).toEqual(
      Object.fromEntries(
        Object.entries(edges).map(([row, ends]) => [
          row,
          ends.map((end) => (end === CLOSED ? end : `inset(-24px -24px ${end}px)`)),
        ]),
      ),
    );
  });

  it('slides no row that was not drawn, or is not now', async () => {
    const { list, rerender } = show([1, 2, 3, 4, 5]);
    put(rowIn(list, 5), 0, 0, 0, 0);
    rerender(<Rows ids={[1, 2, 4, 5]} />);
    layOut(list);
    put(rowIn(list, 4), 0, 0, 0, 0);
    await settled();
    expect(ran().map(({ row }) => row)).toEqual(['3', '3']);
  });

  it('takes rows that are not drawn for ones that have stayed', async () => {
    const { list, rerender } = show(upTo(12), { options: { order: 'one' } });
    /** 9 to 11 alone, under one another: an app has hidden the first nine. */
    const layDrawn = () => {
      for (const [index, row] of [...list.children].entries()) {
        if (index < 9) put(row as HTMLElement, 0, 0, 0, 0);
        else put(row as HTMLElement, 20, (index - 9) * 52, 340, 52);
      }
    };
    layDrawn();
    rerender(<Rows ids={upTo(12).filter((id) => id !== 10)} options={{ order: 'one' }} />);
    layDrawn();
    await settled();
    expect(starts()).toEqual({ 11: '0px 52px' });
  });

  describe('when the app places or shifts rows itself', () => {
    /** Says it of each of these rows before the next change, and so of those that stay after it. */
    const style = (list: HTMLElement, css: string, ids: readonly number[]) => {
      for (const id of ids) rowIn(list, id).style.cssText += css;
    };

    it.each(['absolute', 'fixed'])('moves none that is `%s`, as in a virtual list', async (at) => {
      function Virtual({ ids }: { ids: readonly number[] }) {
        const ref = useRef<HTMLUListElement>(null);
        return (
          <ListMotion
            when={ids}
            list={() => ref.current}
            rowsOf={(list) => [...list.children] as HTMLElement[]}
          >
            <ul ref={ref} style={THEME}>
              {ids.map((id) => (
                <li
                  key={id}
                  style={{ position: at as 'absolute', transform: `translateY(${id}px)` }}
                >
                  {id}
                </li>
              ))}
            </ul>
          </ListMotion>
        );
      }
      const { container, rerender } = render(<Virtual ids={[1, 2, 3, 4]} />);
      const list = container.querySelector('ul')!;
      layOut(list);
      // As one scrolls: the first row goes, and another one comes at the end.
      rerender(<Virtual ids={[2, 3, 4, 5]} />);
      layOut(list);
      await settled();
      expect(fake.animate).not.toHaveBeenCalled();
      expect(shells()).toEqual([]);
      expect(document.querySelector('[data-flg-sliding]')).toBeNull();
    });

    it('moves the others around one that it has taken out of the list', async () => {
      const { list, change } = show([1, 2, 3, 4, 5]);
      // As one that is dragged, at the place of the third one by now.
      style(list, 'position: fixed', [4]);
      await change([1, 3, 4, 5]);
      expect(starts()).toEqual({ 3: '0px 52px', 5: '0px 52px' });
      expect(left().map((row) => row.textContent)).toEqual(['2']);
    });

    it('puts a row back where it was drawn, without what it was shifted by', async () => {
      const { list, change } = show([1, 2, 3]);
      style(list, 'transform: translateX(-80px); translate: -20px', [2]);
      put(rowIn(list, 2), -80, 52, 340, 52);
      await change([1, 3]);
      expect(left()[0]).toHaveStyle({ left: '-100px', top: '52px', width: '340px' });
      expect(left()[0]!.style.transform).toBe('none');
      expect(left()[0]!.style.translate).toBe('none');
    });

    it('slides a row with a `translate` of its own from that to that', async () => {
      const { list, change } = show([1, 2, 3, 4]);
      style(list, 'translate: -80px', [3]);
      await change([1, 3, 4]);
      expect(starts()).toEqual({ 3: '0px 52px', 4: '0px 52px' });
      const composites = ran()
        .filter(({ row }) => row !== '2')
        .map(({ row, options }) => [row, options.composite]);
      // Only where there is something to add to: this alone is work for the main thread.
      expect(composites).toEqual([
        ['3', 'add'],
        ['4', undefined],
      ]);
    });

    it('opens a new row at the place that its own shift gives it', async () => {
      const { list, rerender } = show([1, 2, 3]);
      rerender(<Rows ids={[1, 7, 2, 8, 3]} />);
      style(list, 'translate: 0 104px', [7]);
      style(list, 'transform: translateY(104px)', [8]);
      layOut(list);
      await settled();
      const come = ran().filter(({ frames }) => frames[0]!.clipPath);
      expect(come.map(({ row }) => row)).toEqual(['7', '8']);
      // What puts a row in its place is the app's: nothing takes the place of its `transform`, and
      // this is added to its `translate`. Only there, as above.
      expect(come.flatMap(({ frames }) => frames.filter((one) => 'transform' in one))).toEqual([]);
      expect(come.map(({ options }) => options.composite)).toEqual(['add', undefined]);
    });

    it('cuts a new card off at the next one that begins under it, and not at one beside it', async () => {
      const { list, rerender } = show([1, 2, 3, 4]);
      /** Three abreast, 6px apart. */
      const inGrid = () => {
        for (const [index, row] of [...list.children].entries()) {
          put(row as HTMLElement, (index % 3) * 106, Math.floor(index / 3) * 58, 100, 52);
        }
      };
      inGrid();
      rerender(<Rows ids={[1, 8, 2, 3, 4, 9]} />);
      inGrid();
      await settled();
      expect(cuts()).toEqual({
        8: [CLOSED, 'inset(-24px -24px -6px)'],
        9: [CLOSED, 'inset(-24px -24px -24px)'],
      });
      const { frames } = ran().find(({ row, frames: [from] }) => row === '8' && from!.clipPath)!;
      const late = Number.parseFloat(String(frames[1]!.clipPath).slice(17));
      // It is all but open right before the end, and not shut until then.
      expect(late).toBeCloseTo(-6, 0);
    });
  });

  it('slides a row to the side alone', async () => {
    const { list, rerender } = show([1, 2]);
    /** Side by side. */
    const abreast = () => {
      for (const [index, row] of [...list.children].entries()) {
        put(row as HTMLElement, 20 + index * 100, 0, 100, 52);
      }
    };
    abreast();
    rerender(<Rows ids={[2, 1]} />);
    abreast();
    await settled();
    expect(starts()).toEqual({ 1: '-100px 0px', 2: '100px 0px' });
  });

  it('opens a new row under one that is out of sight', async () => {
    const { change } = show([1, 2, 3, 4], {}, -104);
    await change([1, 2, 8, 3, 4]);
    expect(comesFrom()).toEqual({ 8: '0px 0px' });
  });

  describe('that changes again while it slides', () => {
    it('goes on from where each row is drawn', async () => {
      const { list, change } = show([1, 2, 3, 4, 5]);
      await change([1, 3, 4, 5]);
      const first = [...fake.animations];
      const before = ran().map(({ row }) => row);
      // Half way up, and one has gone past its place.
      layOut(list, 0, { 3: 26, 4: 26, 5: -4 });
      fake.animate.mockClear();
      await change([1, 3, 5]);
      expect(starts()).toEqual({ 3: '0px 26px', 5: '0px 48px' });
      const [gone] = ran().filter(({ row }) => row === '4');
      expect(gone!.frames.at(-1)!.translate).toBe('0px -26px');
      expect(left()[0]).toHaveStyle({ top: '130px' });
      // The slides of the rows that stay end. That of 4, which goes, and the fade of 2 do not.
      const ended = first.map(({ cancel }, index) => [before[index], cancel.mock.calls.length > 0]);
      expect(ended).toEqual([
        ['3', true],
        ['4', false],
        ['5', true],
        ['2', false],
        ['2', false],
      ]);
      expect(shells()).toHaveLength(2);
    });

    it('stops no row half way for a change that is out of sight', async () => {
      const { list, change } = show(upTo(30));
      await change(upTo(30).filter((id) => id !== 13));
      fake.animations.forEach((animation) => Object.assign(animation, { playState: 'running' }));
      layOut(list, 0, { 14: 20 });
      fake.animate.mockClear();
      await change(upTo(29).filter((id) => id !== 13));
      expect(starts()).toEqual({ 14: '0px 20px' });
      fake.animations.forEach((animation) => Object.assign(animation, { playState: 'finished' }));
      layOut(list);
      fake.animate.mockClear();
      await change(upTo(28).filter((id) => id !== 13));
      expect(fake.animate).not.toHaveBeenCalled();
    });

    it('leaves nothing behind once all has ended', async () => {
      const { list, change, container } = show([1, 2, 3, 4, 5], {
        around: (rows) => <div style={SCROLLS}>{rows}</div>,
      });
      put(container.firstElementChild as HTMLElement, 20, 0, 340, 260);
      await change([1, 3, 4, 5]);
      layOut(list, 0, { 3: 30, 4: 30, 5: 30 });
      await change([1, 4, 5]);
      layOut(list, 0, { 4: 60, 5: 60 });
      await change([1, 5]);
      expect(shells()).toHaveLength(3);
      expect(container.firstElementChild).toHaveAttribute('data-flg-sliding');
      fake.animations.forEach(({ finish }) => finish());
      await settled();
      expect(shells()).toEqual([]);
      expect(document.querySelector('[data-flg-sliding]')).toBeNull();
      expect(container.innerHTML).toBe(
        render(<Rows ids={[1, 5]} around={(rows) => <div style={SCROLLS}>{rows}</div>} />).container
          .innerHTML,
      );
    });
  });

  it('slides once for two commits in a row, from where the first one found the rows', async () => {
    function Twice({ ids }: { ids: readonly number[] }) {
      const [shown, setShown] = useState(ids);
      // As an app that keeps rows of its own, and answers a change of props with a state.
      useLayoutEffect(() => setShown(ids), [ids]);
      return <Rows ids={shown.length > ids.length ? shown.slice(1) : shown} />;
    }
    const { container, rerender } = render(<Twice ids={[1, 2, 3, 4]} />);
    const list = container.querySelector('ul')!;
    layOut(list);
    rerender(<Twice ids={[3, 4]} />);
    expect([...list.children].map((row) => row.textContent)).toEqual(['3', '4']);
    layOut(list);
    await settled();
    expect(starts()).toEqual({ 3: '0px 104px', 4: '0px 104px' });
    expect(ran().filter(({ row }) => row === '3')).toHaveLength(1);
    expect(left()).toHaveLength(2);
  });

  it('has its rows in their places when what is around it scrolls to one', async () => {
    const seen: boolean[] = [];
    function Grid({ ids }: { ids: readonly number[] }) {
      useLayoutEffect(() => {
        seen.push(fake.animations.every(({ cancel }) => cancel.mock.calls.length > 0));
      }, [ids]);
      return <Rows ids={ids} options={{ leaves: () => false }} />;
    }
    const { container, rerender } = render(<Grid ids={[1, 2, 3]} />);
    const list = container.querySelector('ul')!;
    layOut(list);
    rerender(<Grid ids={[2, 3]} />);
    layOut(list);
    await settled();
    expect(fake.animations).toHaveLength(2);
    layOut(list, 0, { 2: 20, 3: 20 });
    rerender(<Grid ids={[3, 2]} />);
    expect(seen).toEqual([true, true, true]);
    layOut(list);
    await settled();
    expect(starts()).toMatchObject({ 2: '0px -32px', 3: '0px 72px' });
  });

  it('measures nothing for a render that changes nothing else', async () => {
    const ids = [1, 2, 3];
    const { list, rerender } = show(ids);
    rerender(<Rows ids={ids} theme={{ color: 'red' }} />);
    await settled();
    expect(list.getBoundingClientRect).not.toHaveBeenCalled();
  });

  it('forgets where the rows were when they have not changed after all', async () => {
    const { list, change } = show([1, 2, 3, 4]);
    // The same rows from another array, and something in the list has grown since.
    await change([1, 2, 3, 4]);
    layOut(list, 0, { 3: 40, 4: 40 });
    await change([1, 3, 4]);
    expect(starts()).toEqual({ 3: '0px 92px', 4: '0px 92px' });
  });

  describe('in what scrolls', () => {
    const around = (list: ReactNode) => <section style={SCROLLS}>{list}</section>;
    /** Says how high the scroller is and what is in it, which jsdom does not know. */
    function size(scroller: HTMLElement, clientHeight: number, scrollHeight: number) {
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: clientHeight },
        offsetHeight: { configurable: true, value: clientHeight },
        scrollHeight: { configurable: true, value: scrollHeight },
      });
      put(scroller, 20, 0, 340, clientHeight);
    }

    it('leaves a row alone that stays where it is in the window', async () => {
      const { container, change } = show([1, 2, 3, 4, 5], { around }, -104);
      const scroller = container.querySelector('section')!;
      size(scroller, 156, 260);
      scroller.scrollTop = 104;
      // At its end, it scrolls back by the row that has gone.
      const changed = change([1, 2, 4, 5], -52);
      scroller.scrollTop = 52;
      await changed;
      // 4 and 5 are where they were, and 1 is above what is seen, before and after.
      expect(starts()).toEqual({ 2: '0px -52px' });
      expect(left()[0]).toHaveStyle({ top: '52px' });
    });

    it('counts the scrolling of the page as well', async () => {
      const { change } = show([1, 2, 3, 4, 5]);
      document.documentElement.scrollTop = 60;
      const changed = change([1, 2, 4, 5], 52);
      document.documentElement.scrollTop = 8;
      await changed;
      expect(starts()).toEqual({ 1: '0px -52px', 2: '0px -52px' });
    });

    describe('with something above the list that changes in the same commit, and the page', () => {
      const closing = { 4: '0px 52px', 5: '0px 52px' };
      const back = { 1: '0px -52px', 2: '0px -52px' };
      it.each([
        // Where the list is in the window and how far the page is scrolled, before and after.
        ['higher, makes up for all of it', [100, 500], [100, 580], closing],
        ['higher, makes up for a part, as it came to its end', [100, 500], [152, 528], back],
        ['higher, scrolls back from its end', [100, 500], [152, 468], back],
        ['lower, makes up for all of it', [100, 500], [100, 420], closing],
        ['lower, makes up for more, back from its end', [100, 500], [152, 368], back],
        ['not at all, scrolls back from its end', [100, 500], [152, 448], back],
        // A part of the 80px only: all that is seen is 50px higher after it, and slides there.
        [
          'lower, makes up for a part, as it came to its start',
          [100, 30],
          [50, 0],
          { 1: '0px 50px', 2: '0px 50px', 4: '0px 102px', 5: '0px 102px' },
        ],
        // The rows go along with the list, as all that is around it does.
        ['higher, scrolls by nothing', [100, 0], [180, 0], closing],
        ['lower, scrolls by nothing', [180, 0], [100, 0], closing],
      ] as const)('%s', async (_, before, after, from) => {
        const { change } = show([1, 2, 3, 4, 5], {}, before[0]);
        document.documentElement.scrollTop = before[1];
        const changed = change([1, 2, 4, 5], after[0]);
        document.documentElement.scrollTop = after[1];
        await changed;
        expect(starts()).toEqual(from);
      });
    });

    describe('that is elsewhere in the window after the same commit, or on a scrolled page', () => {
      // 4 and 5 are where they were in the scroller, and 2 comes down from over its top.
      const inPlace = { 2: '0px -52px' };
      it.each([
        // The top and the bottom of the scroller, how far it is scrolled, and how far the page is.
        ['lower, and back from its end', [100, 256, 104, 0], [140, 296, 52, 0], inPlace],
        ['higher, and back from its end', [140, 296, 104, 0], [100, 256, 52, 0], inPlace],
        // It fills what is left of a column. At its end, its rows hang from the edge that stays.
        ['with its top edge alone lower', [100, 256, 104, 0], [140, 256, 92, 0], inPlace],
        ['with its top edge alone higher', [140, 256, 144, 0], [100, 256, 52, 0], inPlace],
        // 4 and 5 come up to that edge from where they were in the window, as the top edge stays.
        [
          'with its bottom edge alone higher',
          [100, 256, 104, 0],
          [100, 216, 92, 0],
          { 2: '0px -12px', 4: '0px 40px', 5: '0px 40px' },
        ],
        // The two add up to the same as before.
        [
          'back from its end by what the page scrolls',
          [100, 256, 104, 500],
          [100, 256, 52, 552],
          inPlace,
        ],
        // Only the page has scrolled, so the rows start from where they were in the window.
        [
          'not scrolled, on a page that is back from its end',
          [100, 256, 0, 500],
          [152, 308, 0, 448],
          { 1: '0px -52px', 2: '0px -52px' },
        ],
      ] as const)('%s', async (_, before, after, from) => {
        const { container, change } = show([1, 2, 3, 4, 5], { around }, before[0] - before[2]);
        const scroller = container.querySelector('section')!;
        const at = ([top, bottom, scrolled, page]: typeof before | typeof after) => {
          size(scroller, bottom - top, 260);
          put(scroller, 20, top, 340, bottom - top);
          scroller.scrollTop = scrolled;
          document.documentElement.scrollTop = page;
        };
        at(before);
        const changed = change([1, 2, 4, 5], after[0] - after[2]);
        at(after);
        await changed;
        expect(starts()).toEqual(from);
      });
    });

    it('divides how far off a row starts by the zoom of the page', async () => {
      const root = document.documentElement;
      root.style.zoom = '1.25';
      try {
        const { change } = show([1, 2, 3, 4, 5]);
        root.scrollTop = 60;
        const changed = change([1, 2, 4, 5], 50);
        root.scrollTop = 10;
        await changed;
        // 50px in the window, which are 40 of a `translate` in the list.
        expect(starts()).toMatchObject({ 1: '0px -40px', 2: '0px -40px' });
      } finally {
        root.style.zoom = '';
      }
    });

    it('is cut by the window, and not by the page', async () => {
      const page = [document.body, document.documentElement];
      for (const el of page) {
        el.style.overflowY = 'hidden';
        // A page is no higher than what is in it, or than an app says.
        put(el, 0, 0, 1024, 100);
      }
      try {
        const { change } = show([1, 2, 3, 4, 5]);
        await change([1, 2, 3, 5]);
        expect(starts()).toEqual({ 5: '0px 52px' });
        expect(cutter()).toHaveStyle({ width: '1024px', height: '768px' });
      } finally {
        for (const el of page) {
          el.style.overflowY = '';
          delete (el as Partial<HTMLElement>).getBoundingClientRect;
        }
      }
    });

    describe.each(['fixed', 'sticky'] as const)('or in a %s box', (position) => {
      const inBox = (list: ReactNode) => (
        <main style={SCROLLS}>
          <aside style={{ position, ...SCROLLS }}>{list}</aside>
        </main>
      );

      it('which stays where it is while what is around it scrolls', async () => {
        const { container, change } = show([1, 2, 3, 4, 5], { around: inBox });
        size(container.querySelector('main')!, 260, 520);
        size(container.querySelector('aside')!, 260, 260);
        document.documentElement.scrollTop = 360;
        container.querySelector('main')!.scrollTop = 80;
        // The page has the same rows, and scrolls back from its end by the one that has gone.
        const changed = change([1, 2, 4, 5]);
        document.documentElement.scrollTop = 308;
        container.querySelector('main')!.scrollTop = 28;
        await changed;
        expect(starts()).toEqual({ 4: '0px 52px', 5: '0px 52px' });
        expect(left()[0]).toHaveStyle({ top: '104px' });
      });

      it('that is the list', async () => {
        const { change } = show([1, 2, 3, 4, 5], { theme: { position } });
        document.documentElement.scrollTop = 360;
        const changed = change([1, 2, 4, 5]);
        document.documentElement.scrollTop = 308;
        await changed;
        expect(starts()).toEqual({ 4: '0px 52px', 5: '0px 52px' });
      });

      it('that scrolls itself, back from its end', async () => {
        const { container, change } = show([1, 2, 3, 4, 5], { around: inBox }, -104);
        const box = container.querySelector('aside')!;
        size(container.querySelector('main')!, 260, 260);
        size(box, 156, 260);
        document.documentElement.scrollTop = 360;
        box.scrollTop = 104;
        const changed = change([1, 2, 4, 5], -52);
        document.documentElement.scrollTop = 308;
        box.scrollTop = 52;
        await changed;
        expect(starts()).toEqual({ 2: '0px -52px' });
      });
    });

    it('slides only what is seen in it, and cuts what leaves at its edges', async () => {
      const { container, change } = show(upTo(10), { around }, -52);
      const scroller = container.querySelector('section')!;
      size(scroller, 156, 520);
      await change(upTo(10).filter((id) => id !== 6));
      expect(fake.animate).not.toHaveBeenCalled();
      await change(upTo(10).filter((id) => id !== 6 && id !== 2));
      expect(Object.keys(starts())).toEqual(['3', '4']);
      expect(cutter()).toHaveStyle({ left: '20px', top: '0px', width: '340px', height: '156px' });
      expect(copy()).toHaveStyle({ left: '0px', top: '-52px', width: '340px', height: '468px' });
      expect(left()[0]).toHaveStyle({ left: '0px', top: '104px' });
    });

    it('lets nothing that leaves out over its border and its scrollbars', async () => {
      const { container, change } = show(upTo(5), { around });
      const scroller = container.querySelector('section')!;
      size(scroller, 152, 260);
      // 2px of border, and bars of 15px at the right and at the bottom.
      for (const [name, value] of Object.entries({
        clientLeft: 2,
        clientTop: 2,
        offsetWidth: 340,
        clientWidth: 321,
        offsetHeight: 171,
      })) {
        Object.defineProperty(scroller, name, { configurable: true, value });
      }
      put(scroller, 20, 0, 340, 171);
      await change([0, 1, 3, 4]);
      expect(cutter()).toHaveStyle({ left: '22px', top: '2px', width: '321px', height: '152px' });
      expect(copy()).toHaveStyle({ left: '-2px', top: '-2px' });
      expect(left()[0]).toHaveStyle({ left: '0px', top: '104px' });
      // A row under those bars is out of sight, as one further down.
      expect(Object.keys(starts())).toEqual(['3']);
      // What cuts it is in leaving.css. A `clip-path` would take the blur of a glass card.
      expect(cutter().style.clipPath).toBe('');
    });

    it('holds the scroller until the last row is in its place', async () => {
      const { container, list, change } = show([1, 2, 3, 4], { around });
      const scroller = container.querySelector('section')!;
      size(scroller, 208, 208);
      await change([1, 2, 4]);
      // It fits: a row that starts below its place would show a scrollbar.
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      expect(shells()[0]!.querySelector('[data-flg-sliding]')).toBeNull();
      const first = fake.animations.splice(0);
      // As leaving.css says now.
      scroller.style.overflowY = 'hidden';
      layOut(list, 0, { 4: 20 });
      // What still slides in it makes it look longer.
      size(scroller, 208, 230);
      await change([1, 4]);
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      first.forEach(({ finish }) => finish());
      await settled();
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      fake.animations.forEach(({ cancel }) => cancel());
      await settled();
      expect(scroller).not.toHaveAttribute('data-flg-sliding');
    });

    it('holds it for what still moves in it when the next change moves nothing', async () => {
      const leaves = (row: HTMLElement) => row.textContent !== '4';
      const { container, change } = show([1, 2, 3, 4], { around, options: { leaves } });
      const scroller = container.querySelector('section')!;
      size(scroller, 208, 208);
      await change([1, 3, 4]);
      const isGone = (index: number) => ran()[index]!.row === '2';
      fake.animations.forEach(({ finish }, index) => isGone(index) || finish());
      fake.animate.mockClear();
      await change([1, 3]);
      expect(fake.animate).not.toHaveBeenCalled();
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      fake.animations.forEach(({ finish }) => finish());
      await settled();
      expect(scroller).not.toHaveAttribute('data-flg-sliding');
    });

    it('hides no scrollbar that is always there', async () => {
      const { container, change } = show([1, 2, 3], {
        around: (list) => <section style={{ overflowY: 'scroll' }}>{list}</section>,
      });
      size(container.querySelector('section')!, 208, 156);
      await change([1, 3]);
      expect(container.querySelector('section')).toHaveAttribute('data-flg-sliding', '');
    });

    it('gives the scrollbar back to a list that has grown past it while it slides', async () => {
      const { container, list, change } = show([1, 2, 3], { around });
      const scroller = container.querySelector('section')!;
      size(scroller, 208, 208);
      await change([1, 2, 3, 4]);
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      size(list, 260, 260);
      await change([5, 1, 2, 3, 4]);
      expect(scroller).toHaveAttribute('data-flg-sliding', '');
    });

    it('hides no scrollbar that is there, and holds nothing but what scrolls up and down', async () => {
      const outer = (list: ReactNode) => (
        <main style={{ overflowX: 'hidden', overflowY: 'auto' }}>
          <section style={{ overflowX: 'hidden', overflowY: 'hidden' }}>{list}</section>
        </main>
      );
      const { container, change } = show([1, 2, 3, 4], { around: outer });
      size(container.querySelector('main')!, 200, 300);
      size(container.querySelector('section')!, 300, 300);
      await change([1, 2, 4]);
      expect(container.querySelector('main')).toHaveAttribute('data-flg-sliding', '');
      expect(container.querySelector('section')).not.toHaveAttribute('data-flg-sliding');
    });

    it('lets go of it when nothing in it had to slide', async () => {
      const { container, change } = show([1, 2, 3, 4], {
        around,
        options: { leaves: () => false },
      });
      size(container.querySelector('section')!, 208, 208);
      await change([1, 2, 3]);
      expect(fake.animate).not.toHaveBeenCalled();
      expect(container.querySelector('section')).not.toHaveAttribute('data-flg-sliding');
    });

    it('does not look past a dialog, which nothing around it cuts', async () => {
      const { container, change } = show([1, 2, 3, 4], {
        around: (list) => (
          <section style={SCROLLS}>
            <div style={{ position: 'fixed' }}>{list}</div>
          </section>
        ),
      });
      size(container.querySelector('section')!, 40, 40);
      await change([1, 2, 4]);
      expect(starts()).toEqual({ 4: '0px 52px' });
      expect(container.querySelector('section')).not.toHaveAttribute('data-flg-sliding');
      expect(document.documentElement).not.toHaveAttribute('data-flg-sliding');
    });

    it('holds all that scrolls around it, out to the page, but no scrollbar of those', async () => {
      const { container, change } = show([1, 2, 3, 4], {
        around: (list) => (
          <main style={SCROLLS}>
            <div>
              <section style={SCROLLS}>{list}</section>
            </div>
          </main>
        ),
      });
      const [main, section] = ['main', 'section'].map((name) => container.querySelector(name)!);
      size(main as HTMLElement, 400, 400);
      size(section as HTMLElement, 208, 208);
      await change([1, 2, 4]);
      expect(section).toHaveAttribute('data-flg-sliding', 'fits');
      expect(main).toHaveAttribute('data-flg-sliding', '');
      expect(document.documentElement).toHaveAttribute('data-flg-sliding', '');
      expect(document.querySelectorAll('[data-flg-sliding]')).toHaveLength(3);
      fake.animations.forEach(({ finish }) => finish());
      await settled();
      expect(document.querySelector('[data-flg-sliding]')).toBeNull();
    });

    it.each([
      ['the outer one first', [0, 1]],
      ['the inner one first', [1, 0]],
    ])('holds what two lists are in for as long as either slides, %s', async (_, order) => {
      const all = [
        [1, 2, 3],
        [5, 6, 7],
      ];
      const Two = ({ ids: [outer, inner] }: { ids: number[][] }) => (
        <main style={SCROLLS}>
          <Rows ids={outer!} />
          <Rows ids={inner!} around={around} />
        </main>
      );
      const { container, rerender } = render(<Two ids={all} />);
      const lists = [...container.querySelectorAll('ul')];
      const main = container.querySelector('main')!;
      size(main, 400, 400);
      size(container.querySelector('section')!, 156, 156);
      lists.forEach((list) => layOut(list));
      const steps: (typeof fake.animations)[] = [];
      for (const index of order) {
        all[index] = [all[index]![0]!, all[index]![2]!];
        rerender(<Two ids={[...all]} />);
        layOut(lists[index]!);
        await settled();
        steps.push(fake.animations.splice(0));
      }
      // All of the outer list fits in it, whatever moves in the inner one.
      expect(main).toHaveAttribute('data-flg-sliding', 'fits');
      for (const [step, animations] of steps.entries()) {
        expect(main).toHaveAttribute('data-flg-sliding', 'fits');
        expect(document.documentElement).toHaveAttribute('data-flg-sliding', '');
        expect(animations, `step ${step}`).not.toEqual([]);
        animations.forEach(({ finish }) => finish());
        await settled();
      }
      expect(document.querySelector('[data-flg-sliding]')).toBeNull();
    });

    it('may be the outermost element of a shadow root, which is not the page', async () => {
      const root = document.body.appendChild(document.createElement('div'));
      const container = document.createElement('section');
      root.attachShadow({ mode: 'open' }).append(container);
      Object.assign(container.style, SCROLLS);
      size(container, 156, 520);
      const { rerender } = render(<Rows ids={upTo(10)} />, { container });
      const list = container.querySelector('ul')!;
      const change = async (ids: readonly number[], top = -52) => {
        layOut(list, top);
        rerender(<Rows ids={ids} />);
        layOut(list, -52);
        await settled();
      };
      // It is in the window, but not in what is seen of the scroller.
      await change(upTo(10).filter((id) => id !== 6));
      expect(fake.animate).not.toHaveBeenCalled();
      await change(upTo(10).filter((id) => id !== 6 && id !== 2));
      expect(Object.keys(starts())).toEqual(['3', '4']);
      expect(container).toHaveAttribute('data-flg-sliding', '');

      // A row of 52 in the window is 26 of a `translate` at this zoom.
      container.style.zoom = '2';
      container.scrollTop = 52;
      fake.animate.mockClear();
      const changed = change(
        upTo(10).filter((id) => id !== 6 && id !== 2 && id !== 3),
        -104,
      );
      container.scrollTop = 26;
      await changed;
      // Those under the one that went are where they were, and the first is above what is seen.
      expect(starts()).toEqual({ 1: '0px -26px' });
    });

    it('may be the scroller itself', async () => {
      const { list, change } = show([1, 2, 3, 4, 5], { theme: SCROLLS });
      const at = (top: number, ids: number) => {
        size(list, 156, ids * 52);
        put(list, 20, 0, 340, 156);
        list.scrollTop = top;
        for (const [index, row] of [...list.children].entries()) {
          put(row as HTMLElement, 20, index * 52 - top, 340, 52);
        }
      };
      at(104, 5);
      const changed = change([1, 2, 3, 5]);
      at(52, 4);
      await changed;
      // 5 stays where it is in the window: the list itself has scrolled back by a row.
      expect(starts()).toEqual({ 2: '0px -52px', 3: '0px -52px' });
      expect(list).toHaveAttribute('data-flg-sliding', '');
      expect(shells()[0]).toHaveAttribute('data-flg-shell');

      const next = change([1, 2, 5]);
      at(0, 3);
      await next;
      // The list was held when it was copied.
      expect(shells()).toHaveLength(2);
      for (const shell of shells()) expect(shell.querySelector('[data-flg-sliding]')).toBeNull();
    });

    it.each([
      // The top and the bottom edge of the list, and how far it is scrolled: before and after.
      ['back from its end', [100, 256, 104], [100, 256, 52]],
      ['lower, and back from its end', [100, 256, 104], [140, 296, 52]],
      ['with its top edge alone lower', [100, 256, 104], [140, 256, 92]],
      ['with its top edge alone higher', [140, 256, 144], [100, 256, 52]],
    ] as const)('may be the scroller itself, %s', async (_, before, after) => {
      const { list, change } = show([1, 2, 3, 4, 5], { theme: SCROLLS });
      const at = ([top, bottom, scrolled]: typeof before | typeof after) => {
        layOut(list, top - scrolled);
        size(list, bottom - top, list.childElementCount * 52);
        put(list, 20, top, 340, bottom - top);
        list.scrollTop = scrolled;
      };
      at(before);
      const changed = change([1, 2, 4, 5]);
      at(after);
      await changed;
      // 4 and 5 are where they were in the list, and 2 comes down from over its top.
      expect(starts()).toEqual({ 2: '0px -52px' });
    });

    it('may be the scroller itself, and is seen as high as it was when its last row leaves', async () => {
      const { list, change } = show([1, 2, 3], { theme: SCROLLS });
      size(list, 104, 104);
      put(list, 20, 0, 340, 156);
      await change([1, 2]);
      expect(ran().map(({ row }) => row)).toEqual(['3', '3']);
    });
  });

  describe('places the row that leaves', () => {
    /** The box around the list is 260px high, and higher once `grows` says so. */
    async function removed(grows: (list: Element, box: Element) => boolean, theme?: CSSProperties) {
      const { container, list, change } = show([1, 2, 3, 4, 5], { theme });
      const box = container.firstElementChild!;
      box.getBoundingClientRect = () => new DOMRect(0, 0, 340, grows(list, box) ? 276 : 260);
      await change([1, 2, 4, 5]);
      expect(starts()).toEqual({ 4: '0px 52px', 5: '0px 52px' });
      return { list, box };
    }

    /** As `space-y` does: what is not the last in the box has a margin. */
    const isPushed = (list: Element, box: Element) => box.lastElementChild !== list;

    it('after the list', async () => {
      const { list } = await removed(() => false);
      expect(list.nextElementSibling).toBe(shells()[0]);
    });

    it('before it, where the page gives what is not the last a margin', async () => {
      const { list } = await removed(isPushed);
      expect(list.previousElementSibling).toBe(shells()[0]);
      expect(list.nextElementSibling).toBeNull();
    });

    it.each([
      ['after a list', () => false, {}, 'auto'],
      ['after one with a `z-index`', () => false, { zIndex: 10 }, '10'],
      ['after one that is under the page', () => false, { zIndex: -1 }, '-1'],
      ['before a list, which would be drawn later', isPushed, {}, '1'],
      ['before one with a `z-index`', isPushed, { zIndex: 10 }, '11'],
    ])('over it: %s', async (_, grows, theme, zIndex) => {
      await removed(grows, theme);
      expect(shells()[0]!.style.zIndex).toBe(zIndex);
    });

    it.each([
      // A margin goes out of a box that has no edge there: then only what is under the box moves.
      ['before it', 'what is not the last', ':not(:last-child) { margin-bottom: 16px }', false],
      ['after it', 'what has another before it', '* ~ * { margin-top: 16px }', true],
    ])('%s, where %s has a margin that moves neither', async (_, __, rule, isAfter) => {
      const sheet = document.head.appendChild(document.createElement('style'));
      sheet.textContent = `div > ${rule}`;
      try {
        const { list } = await removed(() => false);
        expect(isAfter ? list.nextSibling : list.previousSibling).toBe(shells()[0]);
      } finally {
        sheet.remove();
      }
    });

    it('nowhere, when either would move what is around the list', async () => {
      const { box } = await removed((_, around) => around.childElementCount > 1);
      expect(box.childElementCount).toBe(1);
      expect(shells()).toEqual([]);
    });
  });

  it('counts in the pixels of a zoomed page', async () => {
    document.body.style.zoom = '1.25';
    try {
      const { container, change } = show(
        [1, 2, 3, 4, 5],
        { around: (list) => <section style={SCROLLS}>{list}</section> },
        0,
      );
      const scroller = container.querySelector('section')!;
      put(scroller, 0, 0, 340, 600);
      scroller.scrollTop = 100;
      const changed = change([1, 2, 4, 5], 25);
      // 25px in the window are 20 of a `translate` at this zoom.
      scroller.scrollTop = 80;
      await changed;
      expect(starts()).toEqual({
        1: '0px -20px',
        2: '0px -20px',
        4: '0px 21.6px',
        5: '0px 21.6px',
      });
      expect(cutter()).toHaveStyle({ width: '272px', left: '0px', height: '480px' });
      expect(copy()).toHaveStyle({ width: '272px', left: '16px' });
      expect(left()[0]).toHaveStyle({ width: '272px', height: '41.6px' });
      expect(left()[0]).toHaveStyle({ left: '0px', top: '63.2px' });
      fake.animate.mockClear();
      await change([1, 2, 8, 4, 5]);
      // A thousandth of the 52px that it is high in the window.
      expect(ran()[0]).toMatchObject({ row: '8', frames: [{ opacity: 0 }, {}] });
      expect(ran()[1]!.frames[1]!.clipPath).toBe('inset(-24px -24px 0.0416px)');
      fake.animate.mockClear();
      await change([1, 2, 8, 4, 5, 9]);
      // What stays open for the shadow of the last one is as wide under it as at its sides.
      expect(cuts()).toEqual({ 9: [CLOSED, 'inset(-24px -24px -24px)'] });
    } finally {
      document.body.style.zoom = '';
    }
  });

  it('asks which rows leave a picture, are uncovered, and fade', async () => {
    const is = (id: string) => (row: HTMLElement) => row.textContent === id;
    const { change } = show([1, 2, 3, 4], {
      options: { leaves: is('2'), enters: (row) => !is('6')(row), fades: is('7') },
    });
    await change([1, 4, 5, 6, 7]);
    expect(shells()[0]!.textContent).toBe('2');
    expect(Object.keys(comesFrom())).toEqual(['5', '7']);
    const faded = ran().filter(({ frames }) => frames[0]!.opacity === 0 && frames.length === 2);
    expect(faded.map(({ row, options }) => [row, options.delay])).toEqual([['7', 26]]);
  });

  it('lets the list correct where a row starts from, and a new one opens there', async () => {
    const correct = vi.fn<NonNullable<SlideOptions['starts']>>((was, now) => {
      for (const [row, place] of was) {
        if (row.textContent === '3') place.y += now.get(row)!.height / 2;
      }
    });
    const { change } = show([1, 3], { options: { starts: correct } });
    await change([1, 4, 3]);
    expect(correct).toHaveBeenCalledOnce();
    // It was drawn at 52px, and is at 104px now.
    expect(starts()).toEqual({ 3: '0px -26px' });
    expect(comesFrom()).toEqual({ 4: '0px 26px' });
  });

  it('gives a row in a group the group around it', async () => {
    function Days({ days }: { days: Record<string, readonly string[]> }) {
      const ref = useRef<HTMLOListElement>(null);
      return (
        <ListMotion
          when={days}
          list={() => ref.current}
          rowsOf={(list) => [...list.querySelectorAll<HTMLElement>('h3, .items > li')]}
        >
          <ol ref={ref} className="days" data-size="sm" style={THEME}>
            {Object.entries(days).map(([day, items]) => (
              <li key={day} id={day} className="day">
                <h3>{day}</h3>
                <ol className="items">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </ListMotion>
      );
    }
    const place = (list: HTMLElement) =>
      [...list.querySelectorAll<HTMLElement>('h3, .items > li')].forEach((row, index) =>
        put(row, 0, index * 40, 300, 40),
      );
    const { container, rerender } = render(<Days days={{ Mon: ['a', 'b'], Tue: ['c'] }} />);
    const list = container.querySelector('ol')!;
    place(list);
    rerender(<Days days={{ Mon: ['a'] }} />);
    place(list);
    await settled();
    for (const one of copy().querySelectorAll('[style]')) one.removeAttribute('style');
    expect(copy().innerHTML.replaceAll(' data-flg-shell=""', '')).toBe(
      '<li class="day"><div></div><ol class="items"><div></div><li>b</li></ol></li>' +
        '<li class="day"><h3>Tue</h3><ol class="items"><li>c</li></ol></li>',
    );
    expect(copy()).toHaveAttribute('data-size', 'sm');
    expect(copy()).toHaveClass('days');
  });

  it('ends what the app brings a row in with, which starts again in the shell', async () => {
    const ends = (endTime: number) => ({
      effect: { getComputedTiming: () => ({ endTime }) },
      finish: vi.fn(),
    });
    const [once, always] = [ends(300), ends(Infinity)];
    const seen: Element[] = [];
    Element.prototype.getAnimations = function (this: Element) {
      seen.push(this);
      expect(this.isConnected).toBe(true);
      return [once, always] as unknown as Animation[];
    };
    try {
      const { change } = show([1, 2, 3]);
      await change([1, 3]);
      expect(seen).toEqual(shells());
      expect(once.finish).toHaveBeenCalledOnce();
      expect(always.finish).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });

  describe('when a new row is not all uncovered yet', () => {
    const HALF = 'inset(-24px -24px calc(45% - 13.2px))';
    /** What a browser says of a row while it is uncovered. */
    const uncovering = (row: HTMLElement) =>
      Object.assign(row.style, { clipPath: HALF, opacity: '0.4' });

    it('goes on from what is seen of it when it goes', async () => {
      const { list, change } = show([1, 3]);
      await change([1, 2, 3]);
      const row = rowIn(list, 2);
      const animations = document.head.appendChild(document.createElement('style'));
      animations.textContent = `#row-2 { opacity: 0.4; clip-path: ${HALF} }`;
      layOut(list, 0, { 2: -8 });
      fake.animate.mockClear();
      await change([1, 3]);
      animations.remove();
      expect(left()[0]).toBe(row);
      expect(row).toHaveStyle({ top: '44px', opacity: '0.4' });
      expect(cuts()).toEqual({ 2: [HALF, CLOSED] });
      expect(goesTo()).toEqual({ 2: '0px 8px' });
      expect(ran().at(-1)!.frames).toEqual([GONE]);
    });

    it('goes on from there, too, when other rows change', async () => {
      const { list, change } = show([1, 3]);
      await change([1, 2, 3]);
      const uncovers = ran().findIndex(({ row, frames }) => row === '2' && frames[0]!.clipPath);
      const fades = ran().findIndex(({ row, frames }) => row === '2' && frames[0]!.opacity === 0);
      const row = rowIn(list, 2);
      uncovering(row);
      layOut(list, 0, { 2: -8, 3: -20 });
      // Its move ends with those of the others, and what is measured next is its place.
      fake.animations[uncovers]!.cancel.mockImplementation(() => {
        row.style.clipPath = '';
      });
      fake.animate.mockClear();
      await change([1, 2, 7, 3]);
      const [move, ...others] = ran().filter((one) => one.row === '2');
      expect(others).toEqual([]);
      expect(move!.frames[0]).toEqual({ clipPath: HALF, translate: '0px -8px' });
      expect(cuts()).toMatchObject({ 2: [HALF, 'inset(-24px -24px 0px)'] });
      // It still fades in as it did.
      expect(fake.animations[fades]!.cancel).not.toHaveBeenCalled();
      // The next one opens where the row under it was drawn, which is where it was cut.
      expect(comesFrom()).toEqual({ 2: '0px -8px', 7: '0px -20px' });
    });

    it('stays off a new row that comes right under it, past the end of a spring', async () => {
      const { list, change } = show([1, 3]);
      await change([1, 2, 3]);
      uncovering(rowIn(list, 2));
      layOut(list, 0, { 2: -8, 3: -20 });
      fake.animate.mockClear();
      await change([1, 2, 7, 3]);
      const { frames } = ran().find(({ row }) => row === '2')!;
      const late = Number.parseFloat(String(frames[1]!.clipPath).slice(17));
      expect(frames[1]!.offset).toBe(0.999);
      // A fifth past the end, 2 is 1.6px below its place. 7 came from where 3 was, and is 4px below
      // its own. So what is seen of 2 may be 2.4px higher than it is, and no more.
      expect(late * 1000 * 0.2).toBeCloseTo(2.4);
    });

    it('goes on from there where it is drawn in its place already', async () => {
      const { list, change } = show([1, 3]);
      await change([1, 2, 3]);
      const row = rowIn(list, 2);
      uncovering(row);
      fake.animations.forEach(({ cancel }) =>
        cancel.mockImplementation(() => {
          row.style.clipPath = '';
        }),
      );
      fake.animate.mockClear();
      await change([1, 2]);
      // The row under it is gone, and is there until it has faded.
      expect(cuts()).toEqual({
        2: [HALF, 'inset(-24px -24px 0px)'],
        3: ['inset(-24px -24px -24px)', CLOSED],
      });
    });

    it('goes on as it does when the rows are the same', async () => {
      const { list, change } = show([1, 3]);
      await change([1, 2, 3]);
      uncovering(rowIn(list, 2));
      for (const animation of fake.animations) Object.assign(animation, { playState: 'running' });
      fake.animate.mockClear();
      await change([1, 2, 3]);
      expect(fake.animate).not.toHaveBeenCalled();
      expect(fake.animations.some(({ cancel }) => cancel.mock.calls.length > 0)).toBe(false);
    });

    it('goes on from there to the side as well', async () => {
      const { list, rerender } = show([1, 3]);
      rerender(<Rows ids={[1, 2, 3]} />);
      layOut(list);
      await settled();
      uncovering(rowIn(list, 2));
      put(rowIn(list, 2), 44, 52, 340, 52);
      fake.animate.mockClear();
      rerender(<Rows ids={[1, 2]} />);
      layOut(list);
      await settled();
      expect(comesFrom()).toEqual({ 2: '24px 0px' });
    });

    it('leaves a row alone that an app cuts itself', async () => {
      const { list, change } = show([1, 2, 3]);
      rowIn(list, 3).style.clipPath = 'inset(0px round 8px)';
      await change([1, 3]);
      expect(starts()).toEqual({ 3: '0px 52px' });
      expect(Object.keys(cuts())).toEqual(['2']);
    });
  });

  it.each(['--flg-ease-spring', '--flg-ease-spring-fade', '--flg-ease-exit'])(
    'shows the change without moving when the engine cannot read %s',
    async (name) => {
      // It throws, for `animate` as well.
      const read = ({ easing }: KeyframeEffectOptions) => {
        if (easing === 'unknown(1)') throw new TypeError('easing');
      };
      vi.stubGlobal(
        'KeyframeEffect',
        class {
          constructor(_: null, __: null, options: KeyframeEffectOptions) {
            read(options);
          }
        },
      );
      try {
        const readable = show([1, 2, 3]);
        await readable.change([1, 3]);
        expect(fake.animate).toHaveBeenCalledTimes(3);
        readable.unmount();
        fake.animate.mockClear();
        shells().forEach((shell) => shell.remove());

        const { list, change } = show([1, 2, 3], { theme: { [name]: 'unknown(1)' } });
        await change([1, 3]);
        enterRows(list, [...list.children] as HTMLElement[]);
        expect(fake.animate).not.toHaveBeenCalled();
        expect(shells()).toEqual([]);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('reads every place before the first row moves', async () => {
    const { list, rerender } = show([1, 2, 3, 4, 5]);
    rerender(<Rows ids={[1, 2, 4, 5, 6]} />);
    layOut(list);
    const order: string[] = [];
    for (const row of list.children as Iterable<HTMLElement>) {
      const { getBoundingClientRect } = row;
      row.getBoundingClientRect = () => {
        order.push('read');
        return getBoundingClientRect();
      };
    }
    const { getMockImplementation } = fake.animate;
    const animate = getMockImplementation()!;
    fake.animate.mockImplementation((...args) => {
      order.push('animate');
      return animate(...args);
    });
    await settled();
    expect(order.indexOf('animate')).toBeGreaterThanOrEqual(5);
    expect(order.lastIndexOf('read')).toBeLessThan(order.indexOf('animate'));
  });

  describe('the parts of it', () => {
    it('tells other rows and another order from the same ones, without the layout', () => {
      const { list } = show([1, 2, 3]);
      const [a, b, c] = [...list.children] as [HTMLElement, HTMLElement, HTMLElement];
      const noted = noteRows(list, [a, b])!;
      const count = vi.mocked(a.getBoundingClientRect).mock.calls.length;
      expect(rowsChanged(noted, [a, b])).toBe(false);
      expect(rowsChanged(noted, [b, a])).toBe(true);
      expect(rowsChanged(noted, [a])).toBe(true);
      expect(rowsChanged(noted, [a, b, c])).toBe(true);
      expect(a.getBoundingClientRect).toHaveBeenCalledTimes(count);
    });

    it('puts rows at rest that slide, and only those', async () => {
      const { list, change } = show([1, 2, 3, 4]);
      await change([1, 2, 4]);
      const [slide, ...others] = fake.animations;
      restRows([...list.children] as HTMLElement[]);
      expect(slide!.cancel).toHaveBeenCalledOnce();
      for (const { cancel } of others) expect(cancel).not.toHaveBeenCalled();
    });

    it('brings rows in that take the place of a skeleton, one after another', async () => {
      const { container, list } = show(upTo(30), {
        around: (rows) => <div style={SCROLLS}>{rows}</div>,
      });
      const scroller = container.firstElementChild as HTMLElement;
      put(scroller, 20, 0, 340, 572);
      const rows = [...list.children] as HTMLElement[];
      enterRows(list, rows);
      // Those that are seen.
      expect(ran().map(({ row }) => row)).toEqual(upTo(11).map(String));
      expect(ran()[0]!.frames).toEqual([
        { offset: 0, opacity: 0, easing: 'linear(0, 1, 1)' },
        { offset: 0, translate: '0 var(--flg-motion-shift)', easing: 'linear(0, 1.1, 1)' },
      ]);
      expect(ran()[0]!.options).toMatchObject({
        duration: 300,
        easing: 'linear',
        fill: 'backwards',
      });
      const delays = ran().map(({ options }) => options.delay);
      expect(delays).toEqual([0, 26, 52, 78, 104, 130, 156, 182, 208, 208, 208]);
      // They start below their places.
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      restRows(rows);
      await settled();
      expect(scroller).not.toHaveAttribute('data-flg-sliding');
    });

    it('brings no row in at 0ms, and no more than 60 at once', () => {
      const still = show([1, 2], { theme: { '--flg-duration-normal': '0ms' } as CSSProperties });
      enterRows(still.list, [...still.list.children] as HTMLElement[]);
      expect(fake.animate).not.toHaveBeenCalled();
      vi.stubGlobal('innerHeight', 100_000);
      try {
        const { list } = show(upTo(300));
        enterRows(list, [...list.children] as HTMLElement[]);
        expect(fake.animate).toHaveBeenCalledTimes(60);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('slides rows for a component that notes them itself', async () => {
      const { list } = show([1, 2, 3]);
      const rows = [...list.children] as HTMLElement[];
      const noted = noteRows(list, rows)!;
      expect(noted.list).toBe(list);
      list.append(rows[0]!);
      layOut(list);
      slideRows(noted, [...list.children] as HTMLElement[]);
      expect(starts()).toEqual({ 1: '0px -104px', 2: '0px 52px', 3: '0px 52px' });
    });
  });
});
