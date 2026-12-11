import { act, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOW_TICK_MS, useNow } from './use-now';
import type { UseNowOptions } from './use-now';

const T = Date.parse('2026-11-14T05:00:00Z');
const FIVE_MINUTES = 5 * 60_000;

const Probe = (props: UseNowOptions) => <p>{String(useNow(props) ?? 'none')}</p>;

// React 18 warns about a layout effect in a server render, which is the test's jsdom: a real
// server has no document, and the library takes a plain effect there. Anything else still fails.
const onServer = (element: ReactElement): string => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(element);
  const others = error.mock.calls.filter(
    ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
  );
  error.mockRestore();
  expect(others).toEqual([]);
  return html;
};
// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

let visibility = 'visible';
const stubVisibility = () => {
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
};
const setVisibility = (state: 'visible' | 'hidden') => {
  visibility = state;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
};

afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState');
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useNow', () => {
  it('is undefined in the server HTML, then the clock once hydrated, with no warning', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T);
    const element = <Probe given={undefined} tick={false} />;
    const container = document.createElement('div');
    container.innerHTML = onServer(element);
    expect(container.textContent).toBe('none');
    document.body.append(container);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, element);
    });
    expect(container.textContent).toBe(String(T));
    expect(error).not.toHaveBeenCalled();
    act(() => root!.unmount());
    container.remove();
  });

  it('returns a given now and never reads the clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T + FIVE_MINUTES);
    render(<Probe given={T} tick />);
    expect(screen.getByText(String(T))).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(NOW_TICK_MS);
    });
    expect(screen.getByText(String(T))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reads the clock again every NOW_TICK_MS while tick is on', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T);
    render(<Probe given={undefined} tick />);
    expect(screen.getByText(String(T))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(NOW_TICK_MS);
    });
    expect(screen.getByText(String(T + NOW_TICK_MS))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(1);
  });

  it('sets no timer without tick and keeps the first reading', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T);
    render(<Probe given={undefined} tick={false} />);
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(NOW_TICK_MS * 3);
    });
    expect(screen.getByText(String(T))).toBeInTheDocument();
  });

  it('stops the beat when the page is hidden and reads again when it is shown', () => {
    vi.useFakeTimers();
    stubVisibility();
    vi.setSystemTime(T);
    render(<Probe given={undefined} tick />);
    setVisibility('hidden');
    expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(T + FIVE_MINUTES);
    setVisibility('visible');
    expect(screen.getByText(String(T + FIVE_MINUTES))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(1);
  });

  it('reads again when the page is shown even without tick', () => {
    vi.useFakeTimers();
    stubVisibility();
    vi.setSystemTime(T);
    render(<Probe given={undefined} tick={false} />);
    setVisibility('hidden');
    vi.setSystemTime(T + FIVE_MINUTES);
    setVisibility('visible');
    expect(screen.getByText(String(T + FIVE_MINUTES))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sets no beat when it mounts on a hidden page', () => {
    vi.useFakeTimers();
    stubVisibility();
    visibility = 'hidden';
    vi.setSystemTime(T);
    render(<Probe given={undefined} tick />);
    expect(screen.getByText(String(T))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.skipIf(Activity === undefined)(
    'cleans up in a hidden Activity and reads again on show',
    () => {
      vi.useFakeTimers();
      vi.setSystemTime(T);
      const A = Activity!;
      const view = (mode: 'visible' | 'hidden') => (
        <A mode={mode}>
          <Probe given={undefined} tick />
        </A>
      );
      const { rerender } = render(view('visible'));
      expect(vi.getTimerCount()).toBe(1);
      rerender(view('hidden'));
      expect(vi.getTimerCount()).toBe(0);
      vi.setSystemTime(T + FIVE_MINUTES);
      rerender(view('visible'));
      expect(screen.getByText(String(T + FIVE_MINUTES))).toBeInTheDocument();
      expect(vi.getTimerCount()).toBe(1);
    },
  );

  it('clears the timer on unmount and ignores a later visibilitychange', () => {
    vi.useFakeTimers();
    stubVisibility();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(<Probe given={undefined} tick />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(vi.getTimerCount()).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });
});

describe('useNow while its options change', () => {
  it('reads the clock once given becomes undefined, and stops once given is back', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T);
    const { rerender } = render(<Probe given={5} tick />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
    rerender(<Probe given={undefined} tick />);
    expect(screen.getByText(String(T))).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(1);
    rerender(<Probe given={7} tick />);
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts and stops the beat as tick turns on and off', () => {
    vi.useFakeTimers();
    vi.setSystemTime(T);
    const { rerender } = render(<Probe given={undefined} tick={false} />);
    expect(vi.getTimerCount()).toBe(0);
    rerender(<Probe given={undefined} tick />);
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(NOW_TICK_MS);
    });
    expect(screen.getByText(String(T + NOW_TICK_MS))).toBeInTheDocument();
    rerender(<Probe given={undefined} tick={false} />);
    expect(vi.getTimerCount()).toBe(0);
    expect(screen.getByText(String(T + NOW_TICK_MS))).toBeInTheDocument();
  });
});
