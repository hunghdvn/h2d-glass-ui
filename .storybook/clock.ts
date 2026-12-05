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
  return () => {
    const real = globalThis.Date;
    const fake = new Proxy(real, {
      construct: (target, args: unknown[], newTarget) =>
        Reflect.construct(target, args.length === 0 ? [at] : args, newTarget),
      apply: () => new real(at).toString(),
      get: (target, property) =>
        property === 'now' ? () => at : Reflect.get(target, property, target),
    });
    globalThis.Date = fake;
    return () => {
      globalThis.Date = real;
    };
  };
}
