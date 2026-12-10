// The clock a story runs on. A date field marks today, the presets of a range are worked out from it and a
// calendar opens on its month, so a baseline shot on one day would differ from the next day's. A story that
// draws today says which day it is, whichever day the machine runs it on.
/**
 * Saturday 14 November 2026, 12:00 UTC: the 14th at every zone from UTC-11 to UTC+11, so the day a story draws
 * as today does not depend on the zone the machine is in.
 */
export const STORY_NOW = Date.UTC(2026, 10, 14, 12);

/**
 * A `beforeEach` for a story: swaps `globalThis.Date` for a `Proxy` of the real one that reads `at` when it is
 * asked for the time (`new Date()`, `Date()` and `Date.now()`) and is the real `Date` in every other way, so
 * `x instanceof Date` holds for every date, also for one made before the clock was set. A subclass would make
 * it false for those. A class that extends `Date` while the clock is on is built as itself (`newTarget`), at
 * `at` when given nothing. It returns the cleanup that puts the real `Date` back. The timers stay real: a story
 * still waits for its animations.
 *
 * ```ts
 * beforeEach: onClock(),
 * ```
 */
export function onClock(at: number = STORY_NOW): () => () => void {
  return () => swapDate(() => at);
}

/** Swaps `globalThis.Date` for the `Proxy` of `onClock`, which asks `read` for the time. */
function swapDate(read: () => number): () => void {
  const real = globalThis.Date;
  const fake = new Proxy(real, {
    construct: (target, args: unknown[], newTarget) =>
      Reflect.construct(target, args.length === 0 ? [read()] : args, newTarget),
    apply: () => new real(read()).toString(),
    get: (target, property) =>
      property === 'now' ? () => read() : Reflect.get(target, property, target),
  });
  globalThis.Date = fake;
  return () => {
    globalThis.Date = real;
  };
}

/** What `movableClock` hands a story. */
export interface MovableClock {
  /** The `beforeEach` of the story: swaps the clock, and returns the cleanup. */
  beforeEach: () => () => void;
  /** From now on the clock says `at` (milliseconds). */
  set: (at: number) => void;
}

/**
 * A clock that a story moves on, for a time that changes while the story looks at it, such as the
 * "5 minutes ago" of a Timeline that becomes "6 minutes ago" a minute later. Its `beforeEach`
 * swaps `globalThis.Date` for the same `Proxy` as `onClock`, which reads the time that `set`
 * wrote last (`start` at first). The cleanup puts the real `Date` back and the time back to
 * `start`, so the next story that shares the object starts afresh. The timers stay real; hold the
 * ones the story must step through with `holdTimeouts`.
 *
 * ```ts
 * const clock = movableClock(Date.parse('2026-11-14T12:05:00+07:00'));
 * beforeEach: [clock.beforeEach],
 * // in the play:
 * clock.set(Date.parse('2026-11-14T12:06:00+07:00'));
 * ```
 */
export function movableClock(start: number = STORY_NOW): MovableClock {
  let at = start;
  return {
    beforeEach: () => {
      const restore = swapDate(() => at);
      return () => {
        restore();
        at = start;
      };
    },
    set: (next) => {
      at = next;
    },
  };
}

/** What `holdTimeouts` hands a story. */
export interface HeldTimeouts {
  /** The `beforeEach` of the story: swaps the timers, and returns the cleanup. */
  beforeEach: () => () => void;
  /** From now on, a `setTimeout` of exactly `delay` is held instead of started. */
  arm: () => void;
  /** Runs the held calls, in the order they were made, and holds no more. */
  release: () => void;
  /** The delays of the calls being held, one per call. */
  held: () => number[];
}

interface HeldCall {
  handler: TimerHandler;
  args: unknown[];
}

/**
 * Holds the timers of one delay, for a story that must stay in a state that a timer ends, such as
 * the second of "Saved" of an InlineEdit (`holdTimeouts(SAVED_MS)`). Its `beforeEach` swaps
 * `globalThis.setTimeout` and `clearTimeout` for wrappers; the cleanup puts the real ones back,
 * drops the calls being held and disarms, so the next story that shares the object starts afresh.
 * Before `arm()` every call goes through. After it, a `setTimeout` of exactly `delay` is held: it
 * gets an id of its own, which `clearTimeout` drops, and `release()` runs the held calls in order
 * and holds no more. Any other delay still goes through, so animations and other timers are real.
 *
 * A `waitFor` or a `findBy*` of Testing Library times out with a `setTimeout` of 1000ms, which is
 * held after `arm()` when `delay` is 1000: give each one `{ timeout: 3000 }` there, or a query that
 * fails hangs instead.
 *
 * ```ts
 * const hold = holdTimeouts(SAVED_MS);
 * beforeEach: [onPlatform('other'), hold.beforeEach],
 * ```
 */
export function holdTimeouts(delay: number): HeldTimeouts {
  let armed = false;
  let nextId = -1;
  const calls = new Map<number, HeldCall>();
  return {
    beforeEach: () => {
      const realSet = globalThis.setTimeout;
      const realClear = globalThis.clearTimeout;
      const wrappedSet = (handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
        if (!armed || timeout !== delay) return realSet(handler, timeout, ...args);
        // Negative, so that it is never the id of a real timer.
        const id = nextId;
        nextId -= 1;
        calls.set(id, { handler, args });
        return id;
      };
      const wrappedClear = (id?: number) => {
        if (id !== undefined && calls.delete(id)) return;
        realClear(id);
      };
      globalThis.setTimeout = wrappedSet as typeof globalThis.setTimeout;
      globalThis.clearTimeout = wrappedClear as typeof globalThis.clearTimeout;
      return () => {
        globalThis.setTimeout = realSet;
        globalThis.clearTimeout = realClear;
        calls.clear();
        armed = false;
      };
    },
    arm: () => {
      armed = true;
    },
    release: () => {
      armed = false;
      const due = [...calls.values()];
      calls.clear();
      for (const { handler, args } of due) {
        if (typeof handler === 'function') handler(...args);
      }
    },
    held: () => [...calls.keys()].map(() => delay),
  };
}
