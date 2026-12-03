import { act, render } from '@testing-library/react';
import { createElement, type ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { forgetMachineTimeZone, useMachineTimeZone } from './use-time-zone';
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
  it('reads the zone of the machine once, not in each render', () => {
    forgetMachineTimeZone();
    const read = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    onTestFinished(() => read.mockRestore());
    function Probe({ n }: { n: number }) {
      return createElement('output', null, `${n} ${String(useMachineTimeZone())}`);
    }
    const { rerender, container } = render(createElement(Probe, { n: 1 }));
    rerender(createElement(Probe, { n: 2 }));
    rerender(createElement(Probe, { n: 3 }));
    expect(read).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe(`3 ${machineTimeZone()}`);
  });

  it('reads nothing when the zone is not needed, and the hydration renders once', async () => {
    forgetMachineTimeZone();
    const read = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    onTestFinished(() => read.mockRestore());
    const seen: Array<string | undefined> = [];
    function Probe() {
      const zone = useMachineTimeZone(false);
      seen.push(zone);
      return createElement('output', null, String(zone));
    }
    await hydrate(createElement(Probe), () => (seen.length = 0));
    expect(seen).toEqual([undefined]);
    expect(read).not.toHaveBeenCalled();
  });
});
