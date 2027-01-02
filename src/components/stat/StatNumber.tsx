'use client';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { hasContent } from '../../internal/has-content';
import { msOf } from '../../internal/motion';
import { decimalsOf, isNumber } from '../../internal/number';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import {
  formatBetween,
  formatCountedNumber,
  formatStatValue,
  longerOf,
  roundedNumber,
} from './stat-format';
import type { CountedNumber } from './stat-format';

/** All of them plain: a Server Component hands them over. */
interface StatNumberProps {
  value: ReactNode;
  format: Intl.NumberFormatOptions | undefined;
  locale: string;
  noValue: string;
  suffix: ReactNode;
}

/** Where a count is. */
interface Place extends CountedNumber {
  /** When it was there, on the timeline of the page. Null at rest, and before the first frame. */
  time: CSSNumberish | null;
}

/** What is around a number that is seen: the suffix by how it reads, for it can be an element. */
interface Look extends Pick<StatNumberProps, 'locale' | 'format'> {
  suffix?: string | null | undefined;
}

/** Its decimals are those of 15 digits: `0.1 + 0.2` has one, and 16 more of noise. */
const atRest = (number: number): Place => ({
  number,
  decimals: decimalsOf(Number(number.toPrecision(15))),
  ends: [number, number],
  time: null,
});

/**
 * An animation that changes nothing: it says how far the count has come. What waits for the motion
 * of a page, or stops it, does so with the count as well. Null when nothing will move: 0ms (reduced
 * motion), no Web Animations, or a page that is hidden.
 */
function startCount(element: HTMLElement): Animation | null {
  if (element.ownerDocument.hidden || typeof element.animate !== 'function') return null;
  const duration = msOf(getComputedStyle(element).getPropertyValue('--flg-duration-count'));
  return duration === 0 ? null : element.animate([], { duration, fill: 'both' });
}

/**
 * The value of a Stat, with its suffix. When a number changes, it counts from the one that is seen
 * to the new one (spec phase 10 §3.7). It is all of a Stat that needs the client for that: a Server
 * Component writes the rest, and the number counts when the page is refreshed.
 */
export function StatNumber({ value, format, locale, noValue, suffix }: StatNumberProps) {
  const target = isNumber(value) ? value : null;
  const root = useRef<HTMLSpanElement>(null);
  const running = useRef<HTMLSpanElement>(null);
  const after = useRef<HTMLSpanElement>(null);
  /** Null for what is no number, and until this is on the page: nobody has seen a number before. */
  const place = useRef<Place | null>(null);
  /** How the number on the page is written, and what stands after it. */
  const look = useRef<Look>({ locale, format });
  const draw = useRef(() => {});
  /** Ends the count that is on its way, if there is one. */
  const finish = useRef(() => {});
  const [isCounting, setIsCounting] = useState(false);

  useIsoLayoutEffect(() => {
    const from = place.current;
    const end = target === null ? null : atRest(target);
    place.current = end;
    const distance = from && end ? end.number - roundedNumber(from, format) : 0;
    // In another unit or format, the one on the page would be a number that nobody has seen: a billion
    // dong as a billion dollars, or 950 million as 950 billion, when the unit is in the suffix.
    const { current: last } = look;
    const readIn = (at: Place, by: Look) =>
      formatCountedNumber(at, by.locale, formatBetween(at.ends, by.locale, by.format));
    const readsAlike =
      from &&
      after.current?.textContent === last.suffix &&
      readIn(from, { locale, format }) === readIn(from, last);
    // The translation of a browser puts elements of its own in place of the text. For a count, React
    // takes the text out, and throws when it is not there: the whole app would go with it.
    const isTranslated = !running.current && root.current?.firstChild?.nodeType !== Node.TEXT_NODE;
    const count =
      distance && Number.isFinite(distance) && readsAlike && !isTranslated
        ? startCount(root.current!)
        : null;
    setIsCounting(Boolean(count));
    if (!from || !end || !count) return;

    // An animation begins with a later frame, and a number that changes at every frame would never
    // get on: a count that takes over from another one goes on at the time of that one. The first
    // one cannot. On a page where nothing moved, the time of the timeline can be seconds old.
    let isInTime = from.time !== null;
    const before = count.timeline?.currentTime;
    if (isInTime) count.startTime = from.time;
    const decimals = Math.max(from.decimals, end.decimals);
    const ends = [longerOf(from.ends, locale, format), end.number] as const;
    place.current = { ...from, decimals, ends };
    const move = () => {
      // In WebKit the time at a commit is the one from before React began with it, and the animation
      // begins there. Most of a count would be over unseen after a commit that took long: it begins
      // when it is first looked at. One that was paused or ended by then has another start, or none.
      if (!isInTime && count.startTime === before) count.currentTime = 0;
      isInTime ||= count.startTime !== null;
      // Null when something has cancelled it: the count is over then, too.
      const progress = count.effect?.getComputedTiming().progress ?? 1;
      const eased = 1 - (1 - progress) ** 4;
      const number = from.number + (end.number - from.number) * eased;
      const time = isInTime ? (count.timeline?.currentTime ?? null) : null;
      place.current = progress === 1 ? end : { number, decimals, ends, time };
    };
    let frame = requestAnimationFrame(function step() {
      move();
      isInTime = true;
      draw.current();
      if (place.current === end) finish.current();
      else frame = requestAnimationFrame(step);
    });
    const stop = () => {
      cancelAnimationFrame(frame);
      count.cancel();
    };
    finish.current = () => {
      stop();
      place.current = end;
      setIsCounting(false);
    };
    return () => {
      if (place.current !== end) move();
      stop();
      finish.current = () => {};
    };
    // Another format or locale alone begins no count, and the one on its way goes on in it.
  }, [target]);

  // The frames are not drawn by React: it holds a state that they set for as long as it builds
  // something in the background, such as a deferred table beside the number, which would stand still.
  // It leaves alone what is written into an element that it gave no content. After each commit, the
  // count goes on in the format and the locale of that one. Before another unit it cannot: it ends.
  useIsoLayoutEffect(() => {
    const suffixNow = after.current?.textContent;
    if (suffixNow !== look.current.suffix) finish.current();
    look.current = { locale, format, suffix: suffixNow };
    let ends: Place['ends'] | undefined;
    let between = format;
    draw.current = () => {
      const { current: at } = place;
      if (!running.current || !at) return;
      // Once for a count, and once more at its end: it takes longer than to write a number.
      if (at.ends !== ends) between = formatBetween(at.ends, locale, format);
      ends = at.ends;
      running.current.textContent = formatCountedNumber(at, locale, between);
    };
    draw.current();
  });

  // What is no number is at rest from the start, and `isCounting` says so one commit later: in the span
  // of a count until then, a component would be mounted twice.
  const text = formatStatValue(value, locale, format, noValue);

  // A server and a browser may write one number in two ways, each by its own data of the languages.
  // React is not to report that, nor to build the page again for it. But then React 19 leaves what the
  // server wrote, also when that is another number, as one that the browser keeps. So it is written
  // here, as React 18 does by itself. Once: what changes that text later, such as an extension of the
  // browser, may do so. What is no number is the app's own, and a difference in it is to be known.
  useIsoLayoutEffect(() => {
    const first = root.current?.firstChild;
    if (target === null || first?.nodeType !== Node.TEXT_NODE) return;
    if (first.nodeValue !== text) first.nodeValue = String(text);
  }, []);

  return (
    <span ref={root} className="flg-stat-value" suppressHydrationWarning={target !== null}>
      {isCounting && target !== null ? (
        <>
          <span ref={running} aria-hidden="true" />
          {/* `off`: a live region says the number once, when it is there to stay. */}
          <span className="flg-visually-hidden" aria-live="off">
            {text}
          </span>
        </>
      ) : (
        text
      )}
      {hasContent(suffix) ? (
        <span ref={after} className="flg-stat-suffix">
          {' '}
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
