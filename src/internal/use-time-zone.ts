import { useSyncExternalStore } from 'react';
import { noSubscription } from './no-subscription';
import { machineTimeZone } from './zone';

/**
 * The time zone of the machine, or `undefined` while that is not known: on the server and in the
 * render that hydrates the HTML from it. The browser says it after that, so a text that depends on it
 * is the same on both and does not break the hydration (spec phase 7 §3.4).
 */
export function useMachineTimeZone(): string | undefined {
  return useSyncExternalStore(noSubscription, machineTimeZone, () => undefined);
}
