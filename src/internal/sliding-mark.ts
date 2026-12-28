// How the mark of the selected tab or segment goes from the item that had it to the one that has it
// (spec phase 10 §3.4). At rest the mark is a part of the item, drawn by CSS alone. While it
// slides, a bar is still the `::after` of its item, and a background is an element of its own that
// is there for that long only.
import { scaleOfPanel } from './layout-scale';
import { ended, msOf, play } from './motion';
import { px } from './number';

export interface SlidingMark {
  /**
   * Slides the mark from the item that had it to the one that has it now. `bar`: the `::after` of
   * the item; `fill`: its background, on an element put first in the track meanwhile. Null when it
   * does not slide.
   */
  slide(from: HTMLElement, to: HTMLElement, look: 'bar' | 'fill'): Animation | null;
  /** Ends it at once and takes off what it added. */
  end(): void;
}

const SIDES = ['left', 'top', 'width', 'height'] as const;
type Side = (typeof SIDES)[number];
type Box = Record<Side, number>;

const boxWith = (side: (name: Side) => number): Box => ({
  left: side('left'),
  top: side('top'),
  width: side('width'),
  height: side('height'),
});

/** Where the browser draws an edge that does not move: on a whole pixel of the screen. */
const onScreen = (edge: number) => Math.round(edge * devicePixelRatio) / devicePixelRatio;

/**
 * Where an item is in its track, counted as an absolute position is: from inside the border,
 * scrolled along with the track, and in the pixels of the layout, which a Dialog that still opens
 * draws smaller. Its edges are those that are seen, so that the mark does not jump by a part of a
 * pixel as it sets off and as it lands; `offsetLeft` and its kin are whole numbers and leave that
 * part out. Null for an item that is not drawn.
 */
function boxOf(item: HTMLElement, track: HTMLElement): Box | null {
  const drawn = item.getBoundingClientRect();
  if (drawn.width === 0) return null;
  const around = track.getBoundingClientRect();
  const scale = scaleOfPanel(track, around.width);
  const left = onScreen(drawn.left);
  const top = onScreen(drawn.top);
  return {
    left: (left - around.left) * scale - track.clientLeft + track.scrollLeft,
    top: (top - around.top) * scale - track.clientTop + track.scrollTop,
    width: (onScreen(drawn.right) - left) * scale,
    height: (onScreen(drawn.bottom) - top) * scale,
  };
}

/** What the sliding element takes over from an item, as the property of a transition. */
const TAKEN_OVER = /^(background|border|box-shadow|opacity)/;

/**
 * Ends the transitions that the app has put on what the mark takes over. The mark would copy a
 * background that is not there yet, and that of the item would fade out and in beside the mark. The
 * colour of the text goes on.
 */
function settleLook(item: HTMLElement) {
  // This brings the styles up to date first, which starts the transitions of the last change.
  for (const one of item.getAnimations?.() ?? []) {
    if (TAKEN_OVER.test((one as Partial<CSSTransition>).transitionProperty ?? '')) one.finish();
  }
}

/** The two backgrounds that the theme gives a selected item, as they are in this track now. */
function coloursAround(track: HTMLElement): string {
  const theme = getComputedStyle(track);
  return ['--flg-control-bg', '--flg-selected-bg']
    .map((name) => theme.getPropertyValue(name))
    .join();
}

/**
 * What the mark copies: how an item looks at rest. While `data-sliding` is on the track, the item
 * has none of that itself (tabs.css), so it is read without the attribute, which is on the track
 * from here on. All of it in one go: the browser paints nothing in between.
 */
function takeLook(track: HTMLElement, item: HTMLElement) {
  track.removeAttribute('data-sliding');
  settleLook(item);
  const { backgroundColor, backgroundImage, borderRadius, boxShadow, opacity } =
    getComputedStyle(item);
  // The focus ring is a shadow too. It belongs to the item that has the focus, and stays there.
  const focused = item.matches(':focus-visible') || item.querySelector(':focus-visible') !== null;
  track.setAttribute('data-sliding', '');
  // That the item has no background any more is a change too.
  settleLook(item);
  return {
    backgroundColor,
    backgroundImage,
    borderRadius,
    boxShadow: focused ? '' : boxShadow,
    opacity,
  };
}

/**
 * Puts the element that a background slides on in the track, on its way from one item to another.
 * It looks like the one it goes to.
 */
function addFill(track: HTMLElement, from: HTMLElement, to: HTMLElement) {
  settleLook(from);
  const mark = track.ownerDocument.createElement('span');
  mark.className = 'flg-sliding-mark';
  mark.setAttribute('aria-hidden', 'true');
  const fill = mark.appendChild(track.ownerDocument.createElement('span'));
  fill.style.position = 'absolute';
  Object.assign(fill.style, takeLook(track, to));
  let copied = coloursAround(track);
  // The first, so that it is under the text of every item, focused and disabled ones too.
  track.prepend(mark);
  return {
    fill,
    /**
     * Copies the item again when the theme has changed since. A theme that fades from one to the
     * other looks like a new one in each frame, and each is copied.
     */
    refresh: () => {
      const now = coloursAround(track);
      if (now === copied) return;
      copied = now;
      Object.assign(fill.style, takeLook(track, to));
    },
    /** Puts it where its item is. It is seen as far as the items reach. */
    place: (at: Box) => {
      for (const side of SIDES) fill.style[side] = `${at[side]}px`;
      // The spring carries it past its place. Cut off there, it gives neither the row nor the page
      // more to scroll. Items that do not fit in the track reach further than the track does.
      Object.assign(mark.style, { width: '', height: '' });
      const { scrollWidth, scrollHeight } = track;
      if (scrollWidth > track.clientWidth) mark.style.width = `${scrollWidth}px`;
      if (scrollHeight > track.clientHeight) mark.style.height = `${scrollHeight}px`;
    },
    remove: () => {
      mark.remove();
      track.removeAttribute('data-sliding');
      settleLook(to);
    },
  };
}

export function createSlidingMark(track: HTMLElement): SlidingMark {
  /** The slide that runs: where it goes, where the mark is drawn now, and what takes it off. */
  let current: { to: HTMLElement; drawn: () => Box; stop: () => void } | undefined;

  const end = () => {
    current?.stop();
    current = undefined;
  };

  const slide: SlidingMark['slide'] = (from, to, look) => {
    // One that still slides goes on from where it is seen.
    const seen = current?.to === from ? current.drawn() : undefined;
    end();
    // Reduced motion: nothing is measured, and nothing is added.
    if (msOf(getComputedStyle(to).getPropertyValue('--flg-duration-normal')) === 0) return null;
    if (!track.contains(from) || !track.contains(to)) return null;
    const was = boxOf(from, track);
    const now = boxOf(to, track);
    if (!was || !now) return null;

    // What a bar leaves free of its tab, which is the same on each. A background leaves nothing.
    const bar = look === 'bar' ? getComputedStyle(to, '::after') : undefined;
    const freeWidth = bar ? now.width - px(bar.width) : 0;
    const freeHeight = bar ? now.height - px(bar.height) : 0;
    const markOn = (item: Box): Box => ({
      ...item,
      width: Math.max(0, item.width - freeWidth),
      height: Math.max(0, item.height - freeHeight),
    });
    const vertical = track.getAttribute('aria-orientation') === 'vertical';
    const sizes = bar ? [vertical ? 'height' : 'width'] : ['width', 'height'];

    let goal = markOn(now);
    const start = seen ?? markOn(was);
    // Kept as the way it still has to go, so that it ends on its item when that moves meanwhile.
    const way = boxWith((side) => start[side] - goal[side]);
    const frames = (): Keyframe[] => {
      const first: Keyframe = { translate: `${way.left}px ${way.top}px` };
      const last: Keyframe = { translate: '0 0' };
      for (const size of sizes as ('width' | 'height')[]) {
        first[size] = `${Math.max(0, goal[size] + way[size])}px`;
        last[size] = `${goal[size]}px`;
      }
      return [first, last];
    };

    const added = bar ? undefined : addFill(track, from, to);
    added?.place(goal);
    const animation = added
      ? play(added.fill, frames(), { easing: 'spring' })
      : play(to, frames(), { easing: 'spring', pseudoElement: '::after' });
    if (!animation) {
      added?.remove();
      return null;
    }

    // Looked at in each frame, because much can move an item: a longer label, a new item beside it,
    // a font that arrives, a window that is resized. And a control may be what changes the theme.
    let frame = 0;
    const follow = () => {
      const box = boxOf(to, track);
      if (!box) {
        end();
        return;
      }
      added?.refresh();
      const next = markOn(box);
      // A page that scrolls changes the last digits of a rectangle.
      if (SIDES.some((side) => Math.abs(next[side] - goal[side]) > 0.1)) {
        goal = next;
        added?.place(goal);
        (animation.effect as KeyframeEffect).setKeyframes(frames());
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);

    const running = {
      to,
      drawn: () => {
        const left = 1 - (animation.effect?.getComputedTiming().progress ?? 1);
        return boxWith((side) => goal[side] + way[side] * left);
      },
      stop: () => {
        cancelAnimationFrame(frame);
        animation.cancel();
        added?.remove();
      },
    };
    current = running;
    void ended([animation]).then(() => {
      if (current === running) end();
    });
    return animation;
  };

  return { slide, end };
}
