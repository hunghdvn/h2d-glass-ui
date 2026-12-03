import { useSyncExternalStore } from 'react';
import { noSubscription } from './no-subscription';
import { machineTimeZone } from './zone';

// The zone of the machine, read once a page: React asks a store more than once a render, and each
// read builds an `Intl.DateTimeFormat`. A zone changed on the machine while the page is open is seen
// after a reload.
let machine: string | undefined;
const readMachine = () => (machine ??= machineTimeZone());
const unknown = () => undefined;

/**
 * The time zone of the machine, or `undefined` while that is not known: on the server and in the
 * render that hydrates the HTML from it. The browser says it after that, so a text that depends on it
 * is the same on both and does not break the hydration (spec phase 7 §3.4).
 *
 * With `needed` false (a component given a zone of its own) it reads nothing and stays `undefined`,
 * so the hydration has nothing to render again for.
 */
export function useMachineTimeZone(needed = true): string | undefined {
  return useSyncExternalStore(noSubscription, needed ? readMachine : unknown, unknown);
}

/** Forgets the zone read, so the next read asks the machine again. For tests that change it. */
export function forgetMachineTimeZone(): void {
  machine = undefined;
}
