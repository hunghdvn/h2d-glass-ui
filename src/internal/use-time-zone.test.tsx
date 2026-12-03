import { act, render } from '@testing-library/react';
import { createElement, type ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, onTestFinished } from 'vitest';
import { useMachineTimeZone } from './use-time-zone';
import { machineTimeZone } from './zone';

/**
 * Hydrates the server HTML of `element` in the page. The root is unmounted and taken out when the
 * test ends, whether it passed or not, so no tree is left for the tests after it.
 */
async function hydrate(element: ReactElement, beforeHydrating?: () => void) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  beforeHydrating?.();
  document.body.appendChild(container);
  let root: Root | undefined;
  onTestFinished(() => {
    act(() => root?.unmount());
    container.remove();
  });
  await act(async () => {
    root = hydrateRoot(container, element);
  });
  return container;
}

describe('useMachineTimeZone', () => {
  it("is not known on the server, and is the machine's zone once the page is there", () => {
    function Probe() {
      return createElement('output', null, String(useMachineTimeZone()));
    }
    expect(renderToString(createElement(Probe))).toBe('<output>undefined</output>');
    expect(render(createElement(Probe)).container.textContent).toBe(machineTimeZone());
  });

  it('is undefined in the render that hydrates, and the zone right after', async () => {
    const seen: Array<string | undefined> = [];
    function Probe() {
      const zone = useMachineTimeZone();
      seen.push(zone);
      return createElement('output', null, String(zone));
    }
    // The server render is not the hydrating one.
    await hydrate(createElement(Probe), () => (seen.length = 0));
    expect(seen).toEqual([undefined, machineTimeZone()]);
  });
});
