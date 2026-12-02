import { act, render } from '@testing-library/react';
import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useMachineTimeZone } from './use-time-zone';
import { machineTimeZone } from './zone';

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
    const container = document.createElement('div');
    container.innerHTML = renderToString(createElement(Probe));
    seen.length = 0; // the server render above is not the hydrating one
    document.body.appendChild(container);
    await act(async () => {
      hydrateRoot(container, createElement(Probe));
    });
    expect(seen).toEqual([undefined, machineTimeZone()]);
    container.remove();
  });
});
