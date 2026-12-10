import { useState } from 'react';
import { useIsoLayoutEffect } from './use-iso-layout-effect';

/** How often a ticking clock is read again, in milliseconds. */
export const NOW_TICK_MS = 60_000;

export interface UseNowOptions {
  /** A now the caller gives (milliseconds); it is returned as is and the clock is never read. */
  given: number | undefined;
  /** Read the clock again every `NOW_TICK_MS` while the page is visible. */
  tick: boolean;
}

/**
 * The "now" of a component that groups or words time (spec §3.4, §3.8): a given `now` as is, else
 * the clock read after mounting. It is `undefined` in the server HTML and on the hydrating render,
 * so the two agree; the caller words that case without a "now". The clock is read again whenever
 * the page becomes visible, and every `NOW_TICK_MS` while `tick` is on and the page is visible.
 *
 * The timer lives in an effect keyed on whether the clock is ours and on `tick`, never in a
 * handler: React 19.2 `<Activity>` cleans effects up when it hides a tree but keeps its state, and
 * runs them again on show, which reads the clock anew. Each read arms a fresh `setTimeout` instead
 * of a `setInterval`, so a story can hold the beat by holding timeouts of `NOW_TICK_MS`.
 */
export function useNow({ given, tick }: UseNowOptions): number | undefined {
  const [read, setRead] = useState<number | undefined>(undefined);
  const ownClock = given === undefined;

  useIsoLayoutEffect(() => {
    if (!ownClock) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const disarm = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const arm = () => {
      disarm();
      if (tick && document.visibilityState === 'visible') {
        timer = setTimeout(() => {
          setRead(Date.now());
          arm();
        }, NOW_TICK_MS);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setRead(Date.now());
        arm();
      } else {
        disarm();
      }
    };
    setRead(Date.now());
    arm();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disarm();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ownClock, tick]);

  return given ?? read;
}
