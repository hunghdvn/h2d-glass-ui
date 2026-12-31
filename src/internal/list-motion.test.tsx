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
  '--flg-ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
} as CSSProperties;

/** jsdom does not take `overflow` apart. */
const SCROLLS: CSSProperties = { overflowX: 'auto', overflowY: 'auto' };

const CLOSED = 'inset(-24px -24px 100%)';
const GONE = { opacity: 0, translate: 'calc(2 * var(--flg-motion-shift)) 0' };

/** `0` to `count - 1`. */
const upTo = (count: number) => Array.from({ length: count }, (_, index) => index);

describe('a list whose rows slide', () => {
  let fake: ReturnType<typeof fakeAnimations>;
  beforeEach(() => {
    fake = fakeAnimations();
  });
  afterEach(() => {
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
        <ul ref={ref} id="list" className="rows" style={{ ...THEME, ...theme }}>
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
  const shells = () => [...document.querySelectorAll<HTMLElement>('[data-flg-leaving]')];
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
    expect(shell!.localName).toBe('ul');
    expect(shell).toHaveClass('rows');
    expect(shell).not.toHaveAttribute('id');
    expect([...shell!.children]).toEqual([row]);
    expect(row).not.toHaveAttribute('id');
    expect(row.querySelector('input')).not.toHaveAttribute('name');
    expect(row.querySelector('input')).toHaveValue('as it was left');
    // The rest of what keeps both out of the layout is in leaving.css.
    expect(shell).toHaveAttribute('data-flg-shell');
    expect(shell).toHaveStyle({ left: '20px', top: '100px' });
    expect(row).toHaveStyle({ left: '0px', top: '104px' });
    expect(row).toHaveStyle({ width: '340px', height: '52px' });

    const own = ran().filter((one) => one.row === '3');
    expect(own).toHaveLength(2);
    // It is covered from below, by the row that takes its place.
    expect(own[0]!.frames.at(-1)).toEqual({ clipPath: CLOSED, transform: 'translateY(0px)' });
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

  it('takes a row that goes along with the next one that stays, or with the end', async () => {
    const { change } = show([1, 2, 3, 4, 5]);
    // 2 and 3 go: 3 moves up with 4, which 2 is covered by. 5 is the last: the end is where 4 ends.
    await change([1, 4]);
    const moves = ran().flatMap(({ row, frames }) => {
      const transform = frames.at(-1)!.transform;
      return transform ? [[row, transform]] : [];
    });
    expect(Object.fromEntries(moves)).toEqual({
      2: 'translateY(0px)',
      3: 'translateY(-52px)',
      5: 'translateY(-104px)',
    });
    expect(shells()).toHaveLength(1);
    expect(shells()[0]!.children).toHaveLength(3);
  });

  it('goes nowhere when the list is empty after it', async () => {
    const { change } = show([1, 2], {}, 100);
    await change([]);
    const cuts = ran().filter(({ frames }) => frames[0]!.clipPath === CLOSED);
    expect(cuts.map(({ row, frames }) => [row, frames[0]!.transform])).toEqual([
      ['1', 'translateY(0px)'],
      ['2', 'translateY(0px)'],
    ]);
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
    const rows = [...shells()[0]!.children] as HTMLElement[];
    expect(rows.map((row) => [row.textContent, row.style.clipPath])).toEqual([
      ['2', 'inset(-24px -24px -6px)'],
      ['4', 'inset(-24px -24px -24px)'],
    ]);
    // It is cut from there.
    for (const { frames } of ran().filter(({ row }) => row === '2' || row === '4')) {
      expect(frames).toHaveLength(1);
    }
  });

  it('cuts nothing of a row at once that the next one lies over already', async () => {
    const { list, change } = show([1, 2, 3, 4]);
    // 3 is still on its way down.
    layOut(list, 0, { 3: -14 });
    await change([1, 3, 4]);
    const row = shells()[0]!.firstElementChild as HTMLElement;
    expect(row.style.clipPath).toBe('inset(-24px -24px 0px)');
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

  it('makes room for new rows, and uncovers them one after another', async () => {
    const { change } = show([1, 2, 3]);
    await change([1, 6, 7, 2, 3]);
    expect(starts()).toEqual({ 2: '0px -104px', 3: '0px -104px' });
    const come = ran().filter(({ row }) => row === '6' || row === '7');
    expect(come.map(({ frames }) => frames)).toEqual([
      [{ clipPath: CLOSED, opacity: 0 }, { clipPath: 'inset(-24px)' }],
      [{ clipPath: CLOSED, opacity: 0 }, { clipPath: 'inset(-24px)' }],
    ]);
    expect(come.map(({ options }) => options.delay)).toEqual([0, 26]);
    expect(come[0]!.options).toMatchObject({ duration: 300, fill: 'backwards' });
    expect(shells()).toEqual([]);
  });

  it('uncovers the first row of an empty list, and lets the last one go', async () => {
    const { change } = show([]);
    await change([1]);
    expect(ran()).toHaveLength(1);
    expect(shells()).toEqual([]);
    fake.animate.mockClear();
    await change([]);
    expect(ran().map(({ row }) => row)).toEqual(['1', '1']);
    expect(ran()[0]!.frames.at(-1)!.transform).toBe('translateY(0px)');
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

  it('slides no row that was not drawn, or is not now', async () => {
    const { list, rerender } = show([1, 2, 3, 4, 5]);
    put(rowIn(list, 5), 0, 0, 0, 0);
    rerender(<Rows ids={[1, 2, 4, 5]} />);
    layOut(list);
    put(rowIn(list, 4), 0, 0, 0, 0);
    await settled();
    expect(starts()).toEqual({});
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
      expect(gone!.frames.at(-1)!.transform).toBe('translateY(-26px)');
      expect(shells()[0]!.firstElementChild).toHaveStyle({ top: '130px' });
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
    expect(shells()[0]!.children).toHaveLength(2);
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

  it('takes the copy of a menu that closed with its row for no row', async () => {
    const { list, rerender, change } = show([1, 2, 3]);
    rerender(<Rows ids={[1, 3]} />);
    // Where `leaving.ts` puts it once React has taken the row out of the list.
    const copy = document.createElement('div');
    copy.setAttribute('data-flg-leaving', '');
    list.append(copy);
    layOut(list);
    await settled();
    expect(ran().map(({ row }) => row)).toEqual(['3', '2', '2']);
    fake.animate.mockClear();
    await change([3]);
    expect(ran().map(({ row }) => row)).toEqual(['3', '1', '1']);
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
      expect(shells()[0]!.firstElementChild).toHaveStyle({ top: '52px' });
    });

    it('counts the scrolling of the page as well', async () => {
      const { change } = show([1, 2, 3, 4, 5]);
      document.documentElement.scrollTop = 60;
      const changed = change([1, 2, 4, 5]);
      document.documentElement.scrollTop = 8;
      await changed;
      expect(starts()).toEqual({ 1: '0px -52px', 2: '0px -52px' });
    });

    it('counts what the page scrolls in the pixels of the window, however it is zoomed', async () => {
      const root = document.documentElement;
      root.style.zoom = '1.25';
      try {
        const { change } = show([1, 2, 3, 4, 5]);
        root.scrollTop = 60;
        const changed = change([1, 2, 4, 5]);
        root.scrollTop = 10;
        await changed;
        // 50px in the window, which are 40 of the list.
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
        expect(shells()[0]!.style.clipPath).toBe('');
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
        expect(shells()[0]!.firstElementChild).toHaveStyle({ top: '104px' });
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
      expect(shells()[0]!.style.clipPath).toBe('inset(52px 0px -208px 0px)');
    });

    it('leaves the cut to a scroller that has a position: a `clip-path` takes the blur of a card', async () => {
      // What a browser says of an element with `position: absolute`.
      const parent = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get');
      parent.mockImplementation(function (this: HTMLElement) {
        return this.closest('section');
      });
      try {
        const { container, change, unmount } = show(upTo(5), { around });
        size(container.querySelector('section')!, 260, 260);
        await change([0, 1, 3, 4]);
        expect(shells()[0]!.style.clipPath).toBe('');
        unmount();
        const page = show(upTo(5));
        await page.change([0, 1, 3, 4]);
        expect(shells()[0]!.style.clipPath).toBe('');
      } finally {
        parent.mockRestore();
      }
    });

    it('holds the scroller until the last row is in its place', async () => {
      const { container, list, change } = show([1, 2, 3, 4], { around });
      const scroller = container.querySelector('section')!;
      size(scroller, 208, 208);
      await change([1, 2, 4]);
      // It fits: a row that starts below its place would show a scrollbar.
      expect(scroller).toHaveAttribute('data-flg-sliding', 'fits');
      expect(shells()[0]).not.toHaveAttribute('data-flg-sliding');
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
      const { container, change } = show([1, 2, 3], { around, options: { leaves: () => false } });
      const scroller = container.querySelector('section')!;
      size(scroller, 208, 208);
      await change([1, 9, 2, 3]);
      const isNew = (index: number) => ran()[index]!.row === '9';
      fake.animations.forEach(({ finish }, index) => isNew(index) || finish());
      fake.animate.mockClear();
      await change([1, 9, 2]);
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
      for (const shell of shells()) expect(shell).not.toHaveAttribute('data-flg-sliding');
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
    async function removed(grows: (list: Element, box: Element) => boolean) {
      const { container, list, change } = show([1, 2, 3, 4, 5]);
      const box = container.firstElementChild!;
      box.getBoundingClientRect = () => new DOMRect(0, 0, 340, grows(list, box) ? 276 : 260);
      await change([1, 2, 4, 5]);
      expect(starts()).toEqual({ 4: '0px 52px', 5: '0px 52px' });
      return { list, box };
    }

    it('after the list', async () => {
      const { list } = await removed(() => false);
      expect(list.nextElementSibling).toBe(shells()[0]);
    });

    it('before it, where the page gives what is not the last a margin', async () => {
      const { list } = await removed((of, box) => box.lastElementChild !== of);
      expect(list.previousElementSibling).toBe(shells()[0]);
      expect(list.nextElementSibling).toBeNull();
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
      const changed = change([1, 2, 4, 5]);
      // 20px of its own are 25 in the window, and so are those of a `translate`.
      scroller.scrollTop = 80;
      await changed;
      expect(starts()).toEqual({
        1: '0px -20px',
        2: '0px -20px',
        4: '0px 21.6px',
        5: '0px 21.6px',
      });
      const [shell] = shells();
      expect(shell).toHaveStyle({ width: '272px', left: '16px' });
      expect(shell!.firstElementChild).toHaveStyle({ width: '272px', height: '41.6px' });
      expect(shell!.firstElementChild).toHaveStyle({ top: '63.2px' });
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
    const come = ran().filter(({ frames: [from, to] }) => from!.clipPath === CLOSED && to);
    expect(
      come.map(({ row, frames, options }) => [row, frames[0]!.opacity, options.delay]),
    ).toEqual([
      ['5', undefined, 0],
      ['7', 0, 26],
    ]);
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
    const [shell] = shells();
    shell!.querySelectorAll('[style]').forEach((one) => one.removeAttribute('style'));
    expect(shell!.innerHTML.replaceAll(' data-flg-shell=""', '')).toBe(
      '<li class="day"><ol class="items"><li>b</li></ol></li>' +
        '<li class="day"><h3>Tue</h3><ol class="items"><li>c</li></ol></li>',
    );
    expect(shell).toHaveAttribute('data-size', 'sm');
    expect(shell).toHaveClass('days');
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

  it.each([
    // Not all of its last pixels are seen yet.
    ['calc(45% - 13.2px)', 'max(calc(45% - 13.2px), 0px)'],
    ['100%', 'max(100%, 0px)'],
  ])('goes on from a new row that is cut at %s when it goes', async (cut, goesOnFrom) => {
    const { list, change } = show([1, 3]);
    await change([1, 2, 3]);
    const at = ran().findIndex(({ row }) => row === '2');
    const { id } = ran()[at]!.options;
    expect(id).toBeTruthy();
    expect(ran().filter(({ options }) => options.id === id)).toHaveLength(1);
    const row = rowIn(list, 2);
    const uncovers = Object.assign(fake.animations[at]!, {
      id,
      commitStyles: vi.fn(() => {
        // It can only be asked of a row that is on the page.
        expect(row.isConnected).toBe(true);
        Object.assign(row.style, { clipPath: `inset(-24px -24px ${cut})`, opacity: '0.4' });
      }),
      finish: vi.fn(),
    });
    Element.prototype.getAnimations = () => [uncovers] as unknown as Animation[];
    try {
      await change([1, 3]);
      expect(uncovers.finish).not.toHaveBeenCalled();
      expect(uncovers.commitStyles).toHaveBeenCalledBefore(uncovers.cancel);
      expect(shells()[0]!.firstElementChild).toBe(row);
      // No more of it than before, and not over the row under it either.
      expect(row.style.clipPath).toBe(`inset(-24px -24px ${goesOnFrom})`);
      expect(row.style.opacity).toBe('0.4');
    } finally {
      delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });

  it('takes the row off the page all the same where an app hides what is `inert`', async () => {
    const { change } = show([1, 3]);
    await change([1, 2, 3]);
    const at = ran().findIndex(({ row }) => row === '2');
    const uncovers = Object.assign(fake.animations[at]!, {
      id: ran()[at]!.options.id,
      // What a browser does for an element that is not drawn.
      commitStyles: () => {
        throw new DOMException('Target element is not rendered.', 'InvalidStateError');
      },
    });
    Element.prototype.getAnimations = () => [uncovers] as unknown as Animation[];
    try {
      await change([1, 3]);
      expect(shells()).toHaveLength(1);
      for (const { finish } of fake.animations) finish();
      await settled();
      expect(shells()).toEqual([]);
    } finally {
      delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });

  it.each(['--flg-ease-spring', '--flg-ease-exit'])(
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
        { opacity: 0, translate: '0 var(--flg-motion-shift)' },
        { translate: '0 0' },
      ]);
      expect(ran()[0]!.options).toMatchObject({ duration: 300, fill: 'backwards' });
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
